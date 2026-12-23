"""REST API clustering Seoul Bike dengan Flask. Jalankan dengan: python app.py"""

import json
import math
from io import BytesIO
from pathlib import Path

import joblib
import pandas as pd
from flask import Flask, jsonify, render_template, request, send_file
from sklearn.metrics import pairwise_distances

# ---------- Inisialisasi Flask ----------
app = Flask(__name__)
app.json.sort_keys = False
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024  # file maksimal 10 MB
MAKS_BARIS = 10_000

# ---------- Load model, sekali saja saat server mulai ----------
FOLDER = Path(__file__).resolve().parent
MODEL_PATH = FOLDER / "models"

loaded_scaler = joblib.load(MODEL_PATH / "scaler.joblib")
loaded_kmeans = joblib.load(MODEL_PATH / "kmeans.joblib")
loaded_agglo = joblib.load(MODEL_PATH / "agglomerative.joblib")
loaded_dbscan = joblib.load(MODEL_PATH / "dbscan.joblib")
agglo_reference = joblib.load(MODEL_PATH / "agglo_reference.joblib")
metadata = json.loads((MODEL_PATH / "metadata.json").read_text(encoding="utf-8"))
features = metadata["features"]

DATASET = json.loads((FOLDER / "data" / "seoul_bike.json").read_text(encoding="utf-8"))
MODEL_TERSEDIA = ("kmeans", "agglo", "dbscan")
print("Semua model berhasil di-load.")


# ---------- Menentukan cluster data baru ----------
def scaling(data):
    """Menyamakan skala data baru memakai scaler dari training."""
    return loaded_scaler.transform(pd.DataFrame(data, columns=features, dtype=float))


def prediksi_kmeans(new_scaled):
    """K-Means punya predict() resmi. Hasil: cluster, jarak ke pusatnya, jarak ke pusat berikutnya."""
    cluster = loaded_kmeans.predict(new_scaled)
    jarak = loaded_kmeans.transform(new_scaled)
    jarak.sort(axis=1)
    return [[int(c), float(j[0]), float(j[1])] for c, j in zip(cluster, jarak)]


def prediksi_agglo(new_scaled):
    """Agglomerative tidak punya predict(). Data baru mengikuti data latih terdekat (nearest neighbor)."""
    hasil = []
    for i in range(0, len(new_scaled), 500):  # per 500 baris supaya hemat memori
        distances = pairwise_distances(new_scaled[i:i + 500], agglo_reference["X_scaled"])
        nearest_index = distances.argmin(axis=1)
        hasil += [[int(agglo_reference["labels"][n]), float(d[n])] for n, d in zip(nearest_index, distances)]
    return hasil


def prediksi_dbscan(new_scaled):
    """DBSCAN tidak punya predict(). Data baru mengikuti core sample terdekat jika jaraknya <= eps, selain itu noise (-1)."""
    hasil = []
    for i in range(0, len(new_scaled), 500):
        distances = pairwise_distances(new_scaled[i:i + 500], loaded_dbscan.components_)
        nearest_index = distances.argmin(axis=1)
        for n, d in zip(nearest_index, distances):
            core_index = loaded_dbscan.core_sample_indices_[n]
            cluster = loaded_dbscan.labels_[core_index] if d[n] <= loaded_dbscan.eps else -1
            hasil.append([int(cluster), float(d[n])])
    return hasil


PREDIKSI = {"kmeans": prediksi_kmeans, "agglo": prediksi_agglo, "dbscan": prediksi_dbscan}


def alasan_ditolak(bike_count, temperature, humidity):
    """Memeriksa satu baris data. Hasil kosong berarti datanya valid."""
    if not all(math.isfinite(v) for v in (bike_count, temperature, humidity)):
        return "Nilai kosong atau bukan angka"
    if bike_count < 0:
        return "Jumlah sewa negatif"
    if humidity < 0 or humidity > 100:
        return "Kelembapan di luar 0 sampai 100%"
    if humidity == 0:
        return "Kelembapan 0%"
    return ""


# ---------- Halaman dan dataset ----------
@app.route("/", methods=["GET"])
def halaman_utama():
    """Mengirim halaman web 3D."""
    return render_template("index.html")


@app.route("/api/status", methods=["GET"])
def api_status():
    """Memeriksa apakah REST API berjalan."""
    return jsonify({"status": "REST API berjalan", "models": MODEL_TERSEDIA, "metadata": metadata})


@app.route("/api/dataset", methods=["GET"])
def api_dataset():
    """Mengirim dataset untuk halaman web."""
    return jsonify(DATASET)


# ---------- Single prediction ----------
@app.route("/predict", methods=["POST"])
def predict():
    """Menentukan cluster satu data baru. Model "semua" menjalankan ketiganya sekaligus."""
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "JSON tidak valid"}), 400
    try:
        selected_model = data["model"]
        nilai = [float(data["bike_count"]), float(data["temperature"]), float(data["humidity"])]
    except (KeyError, ValueError, TypeError, OverflowError):
        return jsonify({"error": "Input tidak valid"}), 400
    if alasan_ditolak(*nilai):
        return jsonify({"error": alasan_ditolak(*nilai)}), 400

    new_scaled = scaling([nilai])
    if selected_model == "semua":
        return jsonify({"model": "semua", "results": {m: PREDIKSI[m](new_scaled)[0] for m in MODEL_TERSEDIA}})
    if selected_model not in MODEL_TERSEDIA:
        return jsonify({"error": "Model tidak tersedia"}), 400
    hasil = PREDIKSI[selected_model](new_scaled)[0]
    return jsonify({"model": selected_model, "cluster": hasil[0], "distance": round(hasil[1], 4)})


# ---------- Batch prediction ----------
def baca_file(file):
    """Membaca Excel atau CSV, lalu menyeragamkan nama ketiga kolom fitur."""
    nama = (file.filename or "").lower()
    if nama.endswith(".xlsx"):
        df = pd.read_excel(file, dtype=object)
    elif nama.endswith(".csv"):
        isi = file.read()
        try:
            isi = isi.decode("utf-8-sig")
        except UnicodeDecodeError:
            isi = isi.decode("windows-1252")
        df = pd.read_csv(BytesIO(isi.encode("utf-8")), sep=None, engine="python", dtype=object)
    else:
        raise ValueError("File harus berformat Excel (.xlsx) atau CSV")

    awalan = {"rentedbikecount": features[0], "temperature": features[1], "humidity": features[2], "functioningday": "Functioning Day"}
    nama_baru = {}
    for kolom in df.columns:
        polos = "".join(h for h in str(kolom).lower() if "a" <= h <= "z")
        for awal, tujuan in awalan.items():
            if polos.startswith(awal) and tujuan not in nama_baru.values():
                nama_baru[kolom] = tujuan
                break
    df = df.rename(columns=nama_baru)
    kurang = [f for f in features if f not in df.columns]
    if kurang:
        raise ValueError("Kolom wajib belum lengkap: " + ", ".join(kurang))
    if df.empty:
        raise ValueError("File tidak berisi data")
    if len(df) > MAKS_BARIS:
        raise ValueError(f"File berisi {len(df)} baris, batasnya {MAKS_BARIS} baris")
    return df


def ke_angka(kolom):
    """Mengubah teks menjadi angka, termasuk desimal dengan koma. Yang bukan angka menjadi kosong."""
    teks = kolom.astype("string").str.strip().str.replace(r"^(-?\d+),(\d+)$", r"\1.\2", regex=True)
    return pd.to_numeric(teks, errors="coerce").astype("float64")


@app.route("/predict_batch", methods=["POST"])
def predict_batch():
    """Menentukan cluster banyak data, dari file Excel/CSV atau dari JSON."""
    # Cara 1: JSON dari halaman web, berisi baris yang sudah diperiksa
    if request.is_json:
        data = request.get_json(silent=True)
        baris = data.get("data") if isinstance(data, dict) else None
        try:
            valid = 0 < len(baris) <= MAKS_BARIS and not any(alasan_ditolak(*map(float, b)) for b in baris)
        except (TypeError, ValueError):
            valid = False
        if not valid:
            return jsonify({"error": "Input tidak valid"}), 400
        new_scaled = scaling(baris)
        return jsonify({"model": "semua", "total_data": len(baris), "results": {m: PREDIKSI[m](new_scaled) for m in MODEL_TERSEDIA}})

    # Cara 2: upload file
    file = request.files.get("file")
    selected_model = request.form.get("model")
    if file is None or not file.filename:
        return jsonify({"error": "File belum dipilih"}), 400
    if selected_model not in MODEL_TERSEDIA + ("baca",):
        return jsonify({"error": "Model tidak tersedia"}), 400
    try:
        df = baca_file(file)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except Exception:
        return jsonify({"error": "File tidak bisa dibaca"}), 400

    # Halaman web memakai "baca" untuk mengubah Excel menjadi teks sebelum ditampilkan
    if selected_model == "baca":
        teks = df.astype("string").fillna("")
        return jsonify({"columns": [str(k) for k in teks.columns], "rows": teks.values.tolist()})

    angka = pd.DataFrame({f: ke_angka(df[f]) for f in features})
    status = [alasan_ditolak(*b) for b in angka.values.tolist()]
    if "Functioning Day" in df.columns:
        buka = df["Functioning Day"].astype("string").str.strip().str.lower().eq("yes").fillna(False)
        status = [s or ("" if b else "Layanan tutup") for s, b in zip(status, buka)]
    dipakai = [i for i, s in enumerate(status) if not s]
    if not dipakai:
        return jsonify({"error": "Tidak ada baris yang bisa dianalisis"}), 400

    prediksi = dict(zip(dipakai, PREDIKSI[selected_model](scaling(angka.iloc[dipakai].values))))
    results = []
    for i, nilai in enumerate(angka.values.tolist()):
        baris = {f: (v if math.isfinite(v) else None) for f, v in zip(features, nilai)}
        baris["Cluster"] = prediksi[i][0] if i in prediksi else None
        baris["Status"] = "Dilewati: " + status[i] if status[i] else "Dianalisis"
        results.append(baris)
    return jsonify({"model": selected_model, "total_data": len(df), "total_dianalisis": len(dipakai), "results": results})


# ---------- Download hasil ----------
@app.route("/download_results", methods=["POST"])
def download_results():
    """Mengubah hasil clustering (JSON) menjadi file Excel."""
    data = request.get_json(silent=True)
    results = data.get("results") if isinstance(data, dict) else None
    if not isinstance(results, list) or not results or len(results) > MAKS_BARIS or not all(isinstance(b, dict) for b in results):
        return jsonify({"error": "Data hasil tidak valid"}), 400
    output = BytesIO()
    with pd.ExcelWriter(output, engine="openpyxl") as penulis:
        pd.DataFrame(results).to_excel(penulis, index=False, sheet_name="Hasil")
        for baris in penulis.sheets["Hasil"].iter_rows():
            for sel in baris:
                if sel.data_type == "f":  # teks berawalan "=" tetap teks, bukan rumus
                    sel.data_type = "s"
    output.seek(0)
    return send_file(output, as_attachment=True, download_name="hasil_clustering.xlsx",
                     mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")


if __name__ == "__main__":
    # Port 8000 dipakai karena port 5000 sering sudah dipakai AirPlay di Mac
    app.run(host="127.0.0.1", port=8000)
