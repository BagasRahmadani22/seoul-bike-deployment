<?php
require "config.php";

$hasil = null;
$error = "";
$model = $_POST["model"] ?? "kmeans";

if ($_SERVER["REQUEST_METHOD"] === "POST") {
    $file = $_FILES["file"] ?? null;
    if (!$file || $file["error"] !== UPLOAD_ERR_OK) {
        $error = "File belum dipilih atau gagal diunggah.";
    } else {
        // File dikirim langsung ke Flask, lalu dibaca Python dengan Pandas
        [$kode, $jawaban] = kirim_api("/predict_batch", [
            "model" => $model,
            "file" => new CURLFile($file["tmp_name"], $file["type"], $file["name"]),
        ], false);
        $hasil = json_decode($jawaban, true);
        if ($kode !== 200) {
            $error = pesan_error($kode, $hasil);
            $hasil = null;
        }
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Seoul Bike Clustering: Batch</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
<div class="container">
    <h1>Seoul Bike Clustering</h1>
    <p>Menentukan kelompok untuk banyak data sekaligus</p>
    <nav><a href="index.php">Single Prediction</a><a class="active" href="batch.php">Batch Prediction</a></nav>

    <form method="POST" enctype="multipart/form-data">
        <label for="model">Algoritma</label>
        <select name="model" id="model">
            <?php foreach (MODELS as $kunci => $nama): ?>
                <option value="<?= $kunci ?>" <?= $model === $kunci ? "selected" : "" ?>><?= $nama ?></option>
            <?php endforeach; ?>
        </select>
        <label for="file">File Excel atau CSV</label>
        <input type="file" name="file" id="file" accept=".xlsx,.csv" required>
        <small>Kolom wajib: Rented Bike Count, Temperature, dan Humidity.</small>
        <button type="submit">Predict All Data</button>
    </form>

    <?php if ($hasil): ?>
        <div class="result">
            <h2>Hasil <?= aman(MODELS[$hasil["model"]]) ?></h2>
            <p><?= (int) $hasil["total_dianalisis"] ?> dari <?= (int) $hasil["total_data"] ?> baris dianalisis.</p>
        </div>
        <div class="table-wrap">
            <table>
                <tr><th>No</th><th>Jumlah sewa</th><th>Suhu (°C)</th><th>Kelembapan (%)</th><th>Cluster</th><th>Keterangan</th></tr>
                <?php foreach (array_slice($hasil["results"], 0, 200) as $i => $baris): $c = $baris["Cluster"]; ?>
                    <tr>
                        <td><?= $i + 1 ?></td>
                        <td><?= aman($baris["Rented Bike Count"]) ?></td>
                        <td><?= aman($baris["Temperature(°C)"]) ?></td>
                        <td><?= aman($baris["Humidity(%)"]) ?></td>
                        <td><?= $c === null ? "-" : ($c === -1 ? "Noise" : aman($c)) ?></td>
                        <td><?= aman($c === null ? $baris["Status"] : ARTI[$hasil["model"]][$c]) ?></td>
                    </tr>
                <?php endforeach; ?>
            </table>
        </div>
        <form action="download.php" method="POST">
            <input type="hidden" name="results" value="<?= aman(json_encode($hasil["results"])) ?>">
            <button type="submit">Download Excel</button>
        </form>
    <?php elseif ($error): ?>
        <div class="error"><?= aman($error) ?></div>
    <?php endif; ?>
</div>
</body>
</html>
