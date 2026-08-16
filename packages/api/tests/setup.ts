// Memuat .env sebelum berkas uji apa pun dijalankan.
//
// Tanpa ini, uji integrasi akan melewati dirinya sendiri meski basis datanya
// sebenarnya tersedia — dan uji yang diam-diam tidak jalan lebih berbahaya
// daripada uji yang gagal.
import '../src/env.js';

process.env.JWT_SECRET ??= 'kunci-uji-yang-cukup-panjang-sekali';
