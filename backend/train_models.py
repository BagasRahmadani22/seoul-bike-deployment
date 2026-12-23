"""Melatih scaler dan ketiga model, lalu menyimpannya dengan joblib ke folder models/.

Data, preprocessing, dan parameternya sama dengan eksperimen di notebook.
Jalankan sekali di setiap komputer atau server: python train_models.py
"""

import json
import sys
from pathlib import Path

import joblib
import pandas as pd
import sklearn
from sklearn.cluster import DBSCAN, AgglomerativeClustering, KMeans
from sklearn.preprocessing import StandardScaler

FOLDER = Path(__file__).resolve().parent
MODEL_PATH = FOLDER / "models"
FILE_DATA = FOLDER / "data" / "SeoulBikeData.csv"
FEATURES = ["Rented Bike Count", "Temperature(°C)", "Humidity(%)"]

# 1. Membaca data dan preprocessing
df = pd.read_csv(FILE_DATA)
bersih = df[(df["Functioning Day"] == "Yes") & (df["Humidity(%)"] > 0)]
X = bersih[FEATURES].astype(float)
print(f"Data awal {len(df)} baris, setelah dibersihkan {len(X)} baris")

# 2. Menyamakan skala
scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)

# 3. Melatih ketiga model
kmeans = KMeans(n_clusters=3, random_state=42, n_init=10).fit(X_scaled)
agglo = AgglomerativeClustering(n_clusters=3, linkage="ward").fit(X_scaled)
dbscan = DBSCAN(eps=0.38, min_samples=10).fit(X_scaled)

# 4. Menyimpan model
MODEL_PATH.mkdir(exist_ok=True)
joblib.dump(scaler, MODEL_PATH / "scaler.joblib")
joblib.dump(kmeans, MODEL_PATH / "kmeans.joblib")
joblib.dump(agglo, MODEL_PATH / "agglomerative.joblib")
joblib.dump(dbscan, MODEL_PATH / "dbscan.joblib")
# Agglomerative tidak punya predict(), jadi data latih dan labelnya ikut disimpan
joblib.dump({"X_scaled": X_scaled, "labels": agglo.labels_}, MODEL_PATH / "agglo_reference.joblib")

metadata = {
    "features": FEATURES,
    "jumlah_data": len(X),
    "parameter": {
        "kmeans": {"n_clusters": 3, "random_state": 42, "n_init": 10},
        "agglo": {"n_clusters": 3, "linkage": "ward"},
        "dbscan": {"eps": 0.38, "min_samples": 10},
    },
    "python": sys.version.split()[0],
    "scikit_learn": sklearn.__version__,
}
(MODEL_PATH / "metadata.json").write_text(json.dumps(metadata, indent=2, ensure_ascii=False), encoding="utf-8")

for nama, model in (("K-Means", kmeans), ("Agglomerative", agglo), ("DBSCAN", dbscan)):
    print(nama, pd.Series(model.labels_).value_counts().sort_index().to_dict())
print("Semua model tersimpan di folder models/")
