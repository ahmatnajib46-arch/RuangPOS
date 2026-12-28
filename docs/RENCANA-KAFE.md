# Rencana RuangPOS untuk Cafe Selasar

## Keputusan
- Kasir: **satu tablet Android**. HP atau laptop hanya untuk memantau (boleh wajib online).
- Kasir harus jalan online maupun offline (internet putus atau mati listrik).
- Bayar langsung di kasir, pesanan diberi nomor meja. Satu lembar pesanan untuk bar dan dapur.
- Kasir boleh membatalkan transaksi asal mengisi alasan.
- Pajak disiapkan saja, **jangan diaktifkan**. Pajak kafe umumnya PBJT daerah (maks. 10%), bukan PPN; cek ke Bapenda.

## Tahap 1 (selesai)
Keranjang tersimpan walau aplikasi tertutup, nomor meja, catatan per menu, cetak pesanan bar/dapur, alasan wajib saat batal.

## Tahap 2 (berikutnya): pantau dari HP
- Server: Supabase. Data mengalir **satu arah**, tablet ke server. Penjualan tetap disimpan lokal dulu, dikirim saat online, aman bila dikirim ulang.
- Yang dikirim: transaksi (termasuk batal dan alasannya), shift, produk.
- Halaman pantau dengan login pemilik: omzet hari ini, menu terlaris, transaksi batal, selisih kas.
- Wajib: Row Level Security di semua tabel; data penjualan tidak boleh bisa dibaca tanpa login. Kunci rahasia tidak boleh masuk repo.
- Jangan kirim PIN atau gambar QRIS.

## Tahap 3
Tarif pajak bisa diatur, dan penyempurnaan dari pengalaman kasir.

## Belum diketahui
Merek dan sambungan printer struk. Cetak di tablet Android belum diuji.

## Aturan kerja
Balas dalam bahasa Indonesia yang sederhana. Pertahankan kredit pembuat asli dan lisensi AGPL-3.0.
Sebelum selesai: `npm run lint && npm run typecheck && npm test && npm run build`.
