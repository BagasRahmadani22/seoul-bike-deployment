"""Menguji model yang tersimpan tanpa training ulang. Jalankan dengan: python test_model.py"""

from app import PREDIKSI, scaling

ARTI = {
    "kmeans": {0: "Lembap, permintaan rendah", 1: "Dingin, permintaan rendah", 2: "Hangat, permintaan tinggi"},
    "agglo": {0: "Lembap, permintaan rendah", 1: "Hangat, permintaan tinggi", 2: "Dingin dan kering, permintaan rendah"},
    "dbscan": {0: "Kondisi umum", 1: "Permintaan sangat tinggi", -1: "Noise"},
}
# data uji: (jumlah sewa, suhu, kelembapan) dan cluster yang diharapkan
DATA_UJI = [
    ((500, 20, 55), {"kmeans": 0, "agglo": 0, "dbscan": 0}),
    ((3200, 25, 45), {"kmeans": 2, "agglo": 1, "dbscan": 1}),
    ((260, -5, 36), {"kmeans": 1, "agglo": 2, "dbscan": 0}),
    ((3500, -10, 95), {"kmeans": 2, "agglo": 1, "dbscan": -1}),
]

cocok = 0
for data, harapan in DATA_UJI:
    print(f"\nSewa {data[0]}, suhu {data[1]}°C, kelembapan {data[2]}%")
    for model, fungsi in PREDIKSI.items():
        cluster = fungsi(scaling([data]))[0][0]
        benar = cluster == harapan[model]
        cocok += benar
        print(f"  {model:7} cluster {cluster:2}  {ARTI[model][cluster]:38} {'COCOK' if benar else 'BERBEDA'}")
print(f"\n{cocok} dari {len(DATA_UJI) * 3} pengujian cocok")
