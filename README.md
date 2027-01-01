# RuangPOS untuk Cafe Selasar

Kasir berbasis web untuk satu tablet Android. Jalan tanpa internet; data disimpan di tablet. Penjualan disalin satu arah ke Supabase supaya pemilik bisa memantau dari HP lewat `/pantau`.

Dikembangkan dari [RuangPOS karya iffatazriel](https://github.com/iffatazriel/RuangPOS) dengan lisensi [AGPL-3.0](LICENSE). Versi yang diubah ini memakai lisensi yang sama.

- Situs: https://ruangpos-cafe-selasar.pages.dev
- Rencana dan keputusan: [docs/RENCANA-KAFE.md](docs/RENCANA-KAFE.md)
- Server, akun, dan pemasangan: [docs/PASANG-SERVER.md](docs/PASANG-SERVER.md)

## Menjalankan di laptop

Perlu Node.js 22.

```sh
npm ci
npm run dev
```

Buka `http://localhost:5173`. Tanpa variabel `VITE_SUPABASE_*` (lihat `.env.example`), kasir berjalan tanpa server.

Sebelum selesai mengubah kode:

```sh
npm run lint && npm run typecheck && npm test && npm run build
```

## Perlu diketahui

- Tunai, QRIS, dan Transfer hanya **dicatat**. Aplikasi tidak memeriksa apakah uang sudah masuk.
- PIN mengunci layar, bukan mengenkripsi data.
- Server bukan cadangan. Ekspor cadangan JSON secara berkala dan simpan di luar tablet. Cadangan berisi data pembeli, rekening, dan QRIS.
- Data tersimpan per alamat situs. Sebelum pindah alamat, ekspor cadangan lalu impor di alamat baru.
- HPP: bahan baku diisi di Pengaturan, takaran tiap menu di Produk → Edit. HPP = harga beli ÷ isi × takaran, sama untuk semua varian. Stok bahan boleh minus supaya kasir tidak terhenti. Bahan dan HPP tidak dikirim ke server.
- Satu shift terbuka pada satu waktu. Kas seharusnya = modal awal + penjualan tunai yang tidak dibatalkan.
