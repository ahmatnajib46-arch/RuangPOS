# Rencana RuangPOS untuk Cafe Selasar

## Keputusan
- Kasir: **satu tablet Android**. HP atau laptop hanya untuk memantau (boleh wajib online).
- Kasir harus jalan online maupun offline (internet putus atau mati listrik).
- Bayar langsung di kasir, pesanan diberi nomor meja. Satu lembar pesanan untuk bar dan dapur.
- Kasir boleh membatalkan transaksi asal mengisi alasan.
- Pajak disiapkan saja, **jangan diaktifkan**. Pajak kafe umumnya PBJT daerah (maks. 10%), bukan PPN; cek ke Bapenda.

## Tahap 1 (selesai)
Keranjang tersimpan walau aplikasi tertutup, nomor meja, catatan per menu, cetak pesanan bar/dapur, alasan wajib saat batal.

## Tahap 2 (terpasang): pantau dari HP
- Supabase `ruangpos-cafe-selasar`, data satu arah tablet ke server. Skema dan aturan akses: `supabase/migrations/`. Cara pasang: `docs/PASANG-SERVER.md`.
- Halaman `/pantau` (login pemilik): omzet hari ini, menu terlaris, transaksi batal, selisih kas, waktu kiriman terakhir.
- Akses dibatasi daftar `akses`; tidak ada yang bisa menghapus lewat API. PIN, QRIS, rekening, foto, dan nama pelanggan tidak dikirim.
- Tanpa variabel `VITE_SUPABASE_*`, kasir berjalan seperti sebelumnya.
- Belum diuji: akun tablet asli dan tablet fisik.

## Audit 29 Desember 2026 (branch `audit-kasir`, sudah di-deploy)
- Diperbaiki: isian rupiah bertitik, tombol Simpan, menu default "Semua", metode bayar kembali Tunai, nama pembeli opsional, salah akun saat login, pesan error, tanda batal setelah shift tutup.
- Sudah dijalankan di server: `supabase/migrations/20261229000000_batal_saja.sql`.
- Audit kedua: menu Rp0, data contoh dihapus, "Lupa PIN" mencadangkan dulu, cari riwayat lewat meja/no. struk.
- Kalau transaksi sudah puluhan ribu: muat riwayat di tablet perlu diringankan lagi (40.000 transaksi = 0,6 detik di laptop yang diperlambat 4x).
- Sebelum jualan sungguhan: kosongkan data uji di server (lihat `PASANG-SERVER.md`) dan keluarkan akun tablet dari laptop.
- Risiko tersisa: "Lupa PIN" menghapus semua data tablet, jadi simpan cadangan di luar tablet. Pembatalan shift lama tidak mengoreksi kas otomatis.
- Data bahan, resep, dan HPP tidak ikut dikirim ke server.

## Tahap 3
- Selesai (sudah di-deploy): tarif pajak dipilih 1–10% di Pengaturan, sakelar tetap mati. Struk lama tetap PPN 11%.
- Selesai (sudah di-deploy): tampilan mengikuti Design System Selasar (hijau, emas, krem, logo), kasir muat dalam satu layar tablet, kembalian tampil besar di struk.
- 1 Januari 2027: situs pindah ke Cloudflare Pages (https://ruangpos-cafe-selasar.pages.dev). Lencana "Powered by Netlify" menutupi tombol Simpan dan ikut di cetak struk. Situs Netlify sudah dinonaktifkan (tidak dihapus).
- Selesai (sudah di-deploy): bahan baku, resep, HPP, dan laba kotor (dari branch `claude/great-euler-dvpggx`); menu di kasir urut abjad.
- Belum: penyempurnaan dari pengalaman kasir.

## Belum diketahui
Merek dan sambungan printer struk. Cetak di tablet Android belum diuji.

## Aturan kerja
Balas dalam bahasa Indonesia yang sederhana. Pertahankan kredit pembuat asli dan lisensi AGPL-3.0.
Sebelum selesai: `npm run lint && npm run typecheck && npm test && npm run build`.
