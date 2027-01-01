# Memasang "Pantau dari HP"

Alurnya satu arah: **tablet kasir → server (Supabase) → HP pemilik**. Kasir tetap jalan tanpa internet; penjualan dikirim otomatis saat online.

Server sudah dibuat: proyek Supabase `ruangpos-cafe-selasar` (paket gratis, Singapura), lengkap dengan tabel dan aturan aksesnya. Yang tersisa di bawah ini harus Anda kerjakan sendiri.

## 1. Matikan pendaftaran umum
Buka https://supabase.com/dashboard/project/ravaejxwjfymxpaksfic → **Authentication** → **Sign In / Providers** → matikan **Allow new users to sign up** → **Save**.

## 2. Buat dua akun
**Authentication** → **Users** → **Add user** → **Create new user**, centang **Auto Confirm User**. Buat dua kali:

1. Akun pemilik (email Anda).
2. Akun tablet (email lain, misalnya alamat khusus kafe).

Pakai kata sandi panjang dan berbeda. Jangan tulis di repo atau chat.

## 3. Daftarkan ke daftar akses
**SQL Editor** → tempel, ganti kedua email, lalu **Run**:

```sql
insert into public.akses (user_id, role)
select id, case when email = 'EMAIL_PEMILIK' then 'owner' else 'tablet' end
from auth.users
where email in ('EMAIL_PEMILIK', 'EMAIL_TABLET')
on conflict (user_id) do update set role = excluded.role;

select u.email, a.role from public.akses a join auth.users u on u.id = a.user_id;
```

Hasilnya harus dua baris: satu `owner`, satu `tablet`. Email ditulis huruf kecil semua. Akun yang tidak ada di daftar ini tidak bisa membaca atau menulis apa pun.

Mencabut akses (misalnya tablet hilang): `delete from public.akses where role = 'tablet';` lalu ganti kata sandi akun tersebut.

## 4. Isi variabel dan deploy
Contohnya ada di berkas `.env.example`:

| Nama | Isi |
|---|---|
| `VITE_SUPABASE_URL` | `https://ravaejxwjfymxpaksfic.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | kunci `sb_publishable_...` (lihat `.env.example`) |

**Jangan pernah** memakai kunci `secret` atau `service_role`.

Situs berjalan di Cloudflare Pages, proyek `ruangpos-cafe-selasar`: https://ruangpos-cafe-selasar.pages.dev. Aplikasi dibangun di laptop lalu diunggah, jadi dua variabel di atas dibaca dari `.env.local` saat build:

```sh
npx wrangler login   # sekali saja
npm run build
npx wrangler pages deploy dist --project-name ruangpos-cafe-selasar --branch main
```

`git push` tidak mengubah situs. (Netlify ditinggalkan karena paket gratisnya menempelkan lencana yang menutupi tombol Simpan. Vercel paket Hobby tidak boleh dipakai untuk usaha.)

Coba di komputer sendiri: `cp .env.example .env.local`, lalu `npm ci && npm run dev`.

**Penting:** data tablet tersimpan per alamat situs. Kalau tablet sudah berisi data di alamat lama, ekspor cadangan dulu, lalu impor di alamat baru.

## 5. Sambungkan tablet
1. Kalau pernah mencatat transaksi uji coba, lakukan **Pengaturan → Hapus semua data** dulu. Data yang sudah terkirim ke server tidak bisa dihapus dari tablet.
2. **Pengaturan → Pantau dari HP** → masuk dengan akun **tablet**.

## 6. Buka di HP
Buka `https://ALAMAT-SITUS-ANDA/pantau` → masuk dengan akun **pemilik** → simpan ke layar utama sebagai penanda.

## 7. Cek bahwa semuanya jalan
**Sebelum transaksi coba:** isi menu dulu, lalu **Pengaturan → Backup sekarang**. Cadangan ini berisi menu tanpa transaksi coba.

1. Tablet: buka shift, buat satu transaksi. HP: tekan **Muat ulang**, omzet bertambah (paling lama sekitar 30 detik).
2. Matikan internet tablet, buat transaksi lagi: kasir tetap jalan. Nyalakan lagi: transaksi muncul di HP.
3. Batalkan satu transaksi dengan alasan: muncul di "Transaksi dibatalkan".
4. Tutup shift dengan uang fisik yang sengaja beda: selisih muncul di "Kas per shift".

Transaksi uji ini tersimpan di tablet **dan** di server. Bersihkan keduanya sebelum mulai jualan (**hanya sebelum ada data asli**):

1. Tablet: **Pengaturan → Hapus semua data**. Menu dan PIN ikut terhapus.
2. Buat PIN baru, lalu **Pengaturan → Impor cadangan JSON** dan pilih cadangan tadi. Menu kembali tanpa transaksi coba.
3. Server: jalankan di SQL Editor:
   `truncate public.sales, public.shifts, public.products, public.sync_status;`

## Perlu diketahui
- Yang dikirim: transaksi (nomor meja, catatan, alasan batal) dan shift (termasuk nama kasir). PIN, QRIS, rekening, dan nama pelanggan **tidak** dikirim.
- Kiriman hanya berjalan selama aplikasi kasir terbuka di tablet.
- Di server, transaksi hanya bisa berubah menjadi batal dan shift yang sudah ditutup tidak berubah. Memulihkan cadangan lama atau menghapus data tablet tidak menghapus riwayat.
- Server bukan pengganti cadangan. Tetap ekspor cadangan JSON secara berkala.
- Proyek Supabase gratis bisa dijeda otomatis kalau lama tidak dipakai (sekitar seminggu). Buka dashboard lalu **Restore**; tablet akan mengirim susulan sendiri.
