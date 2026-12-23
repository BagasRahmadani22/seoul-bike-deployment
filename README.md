# Seoul Bike Clustering Deployment

Tugas Besar Ilmu Data Lanjut. Model K-Means, Agglomerative, dan DBSCAN dijalankan lewat Flask REST API.

## Isi folder

- `colab/`: notebook training dan dataset CSV (Tahap 1).
- `backend/`: Flask REST API, model joblib, dan halaman web 3D (Tahap 2 dan 3).
- `frontend-php/`: single prediction, batch prediction, dan download Excel (Tahap 4 dan 5).
- `data_uji.xlsx`: contoh file untuk batch prediction.

## Endpoint

| Endpoint | Method | Fungsi |
|---|---|---|
| `/` | GET | Halaman web 3D |
| `/api/status` | GET | Memeriksa apakah REST API berjalan |
| `/api/dataset` | GET | Mengirim dataset untuk halaman web |
| `/predict` | POST | Menentukan cluster satu data |
| `/predict_batch` | POST | Menentukan cluster banyak data dari Excel atau CSV |
| `/download_results` | POST | Mengubah hasil menjadi file Excel |

Contoh isi `/predict`: `{"model": "kmeans", "bike_count": 500, "temperature": 20, "humidity": 55}`

## Menjalankan backend (Mac)

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python train_models.py
python test_model.py
python app.py
```

Buka http://127.0.0.1:8000

## Menjalankan frontend PHP

Backend harus tetap berjalan. Salin folder `frontend-php` ke `htdocs` milik XAMPP dengan nama `clustering`, nyalakan Apache, lalu buka http://localhost/clustering/

Dataset: Seoul Bike Sharing Demand, UCI Machine Learning Repository.
