<?php
require "config.php";

// Hasil dari batch.php dikirim ke Flask, lalu Flask membuat file Excel-nya
[$kode, $jawaban] = kirim_api("/download_results", ["results" => json_decode($_POST["results"] ?? "", true)]);

if ($kode !== 200) {
    http_response_code(400);
    exit(aman(pesan_error($kode, json_decode($jawaban, true))));
}
header("Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
header('Content-Disposition: attachment; filename="hasil_clustering.xlsx"');
echo $jawaban;
