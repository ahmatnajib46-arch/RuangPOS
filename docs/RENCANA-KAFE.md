# Rencana RuangPOS untuk Cafe Selasar

## Keputusan
- Kasir: **satu tablet Android**. HP atau laptop hanya untuk memantau (boleh wajib online).
- Kasir harus jalan online maupun offline (internet putus atau mati listrik).
- Bayar langsung di kasir, pesanan diberi nomor meja. Satu lembar pesanan untuk bar dan dapur.
- Kasir boleh membatalkan transaksi asal mengisi alasan.
- Pajak disiapkan saja, **jangan diaktifkan**. Pajak kafe umumnya PBJT daerah (maks. 10%), bukan PPN; cek ke Bapenda.

## Tahap 1 (selesai)
Keranjang tersimpan walau aplikasi tertutup, nomor meja, catatan per menu, cetak pesanan bar/dapur, alasan wajib saat batal.

## Tahap 2 (kode selesai, menunggu dipasang): pantau dari HP
- Supabase `ruangpos-cafe-selasar`, data satu arah tablet ke server. Skema dan aturan akses: `supabase/migrations/`. Cara pasang: `docs/PASANG-SERVER.md`.
- Halaman `/pantau` (login pemilik): omzet hari ini, menu terlaris, transaksi batal, selisih kas, waktu kiriman terakhir.
- Akses dibatasi daftar `akses`; tidak ada yang bisa menghapus lewat API. PIN, QRIS, rekening, foto, dan nama pelanggan tidak dikirim.
- Tanpa variabel `VITE_SUPABASE_*`, kasir berjalan seperti sebelumnya.
- Belum diuji: akun asli, deploy, dan tablet fisik.
- Branch `claude/great-euler-dvpggx` (bahan baku/HPP) belum digabung; data bahan dan resep belum ikut dikirim.

## Tahap 3
Tarif pajak bisa diatur, dan penyempurnaan dari pengalaman kasir.

## Belum diketahui
Merek dan sambungan printer struk. Cetak di tablet Android belum diuji.

## Aturan kerja
Balas dalam bahasa Indonesia yang sederhana. Pertahankan kredit pembuat asli dan lisensi AGPL-3.0.
Sebelum selesai: `npm run lint && npm run typecheck && npm test && npm run build`.
