<?php
// Alamat REST API Flask. Ganti jika Flask berjalan di alamat lain.
const API_URL = "http://127.0.0.1:8000";

const MODELS = ["kmeans" => "K-Means", "agglo" => "Agglomerative", "dbscan" => "DBSCAN"];

const ARTI = [
    "kmeans" => [0 => "Lembap, permintaan rendah", 1 => "Dingin, permintaan rendah", 2 => "Hangat, permintaan tinggi"],
    "agglo"  => [0 => "Lembap, permintaan rendah", 1 => "Hangat, permintaan tinggi", 2 => "Dingin dan kering, permintaan rendah"],
    "dbscan" => [0 => "Kondisi penyewaan umum", 1 => "Permintaan sangat tinggi", -1 => "Noise, kondisi tidak umum"],
];

// Mengirim data ke REST API dengan cURL. Hasilnya: [kode HTTP, isi jawaban]
function kirim_api(string $endpoint, $data, bool $json = true): array
{
    $curl = curl_init(API_URL . $endpoint);
    curl_setopt_array($curl, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => $json ? json_encode($data) : $data,
        CURLOPT_HTTPHEADER => $json ? ["Content-Type: application/json"] : [],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 60,
    ]);
    $jawaban = curl_exec($curl);
    $kode = curl_getinfo($curl, CURLINFO_HTTP_CODE);
    return [$kode, $jawaban === false ? "" : $jawaban];
}

function aman($teks): string
{
    return htmlspecialchars((string) $teks, ENT_QUOTES, "UTF-8");
}

function pesan_error(int $kode, $hasil): string
{
    return $kode === 0 ? "REST API tidak bisa dihubungi. Pastikan Flask sudah berjalan." : ($hasil["error"] ?? "Terjadi kesalahan pada REST API.");
}
