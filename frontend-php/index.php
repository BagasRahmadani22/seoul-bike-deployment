<?php
require "config.php";

$hasil = null;
$error = "";
$model = $_POST["model"] ?? "kmeans";

if ($_SERVER["REQUEST_METHOD"] === "POST") {
    // Nama data di sini sama dengan yang diterima endpoint /predict
    [$kode, $jawaban] = kirim_api("/predict", [
        "model" => $model,
        "bike_count" => $_POST["bike_count"] ?? "",
        "temperature" => $_POST["temperature"] ?? "",
        "humidity" => $_POST["humidity"] ?? "",
    ]);
    $hasil = json_decode($jawaban, true);
    if ($kode !== 200) {
        $error = pesan_error($kode, $hasil);
        $hasil = null;
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Seoul Bike Clustering</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
<div class="container">
    <h1>Seoul Bike Clustering</h1>
    <p>Menentukan kelompok kondisi penyewaan sepeda</p>
    <nav><a class="active" href="index.php">Single Prediction</a><a href="batch.php">Batch Prediction</a></nav>

    <form method="POST">
        <label for="model">Algoritma</label>
        <select name="model" id="model">
            <?php foreach (MODELS as $kunci => $nama): ?>
                <option value="<?= $kunci ?>" <?= $model === $kunci ? "selected" : "" ?>><?= $nama ?></option>
            <?php endforeach; ?>
        </select>
        <label for="bike_count">Jumlah sewa per jam</label>
        <input type="number" name="bike_count" id="bike_count" min="0" step="1" required value="<?= aman($_POST["bike_count"] ?? "500") ?>">
        <label for="temperature">Suhu (°C)</label>
        <input type="number" name="temperature" id="temperature" step="0.1" required value="<?= aman($_POST["temperature"] ?? "20") ?>">
        <label for="humidity">Kelembapan (%)</label>
        <input type="number" name="humidity" id="humidity" min="1" max="100" step="1" required value="<?= aman($_POST["humidity"] ?? "55") ?>">
        <button type="submit">Predict Cluster</button>
    </form>

    <?php if ($hasil): ?>
        <div class="result">
            <h2><?= aman(MODELS[$hasil["model"]]) ?>: <?= $hasil["cluster"] === -1 ? "Noise" : "Cluster " . aman($hasil["cluster"]) ?></h2>
            <p><?= aman(ARTI[$hasil["model"]][$hasil["cluster"]]) ?></p>
        </div>
    <?php elseif ($error): ?>
        <div class="error"><?= aman($error) ?></div>
    <?php endif; ?>
</div>
</body>
</html>
