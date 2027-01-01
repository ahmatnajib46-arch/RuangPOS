// Halaman pemilik (HP): hanya membaca dari server, tidak memakai data lokal.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { api, login, logout, readSession } from "../lib/sync";
import { day, rupiah, stats, type Line } from "../lib/logic";
import { LoginForm } from "../components/LoginForm";
import { Title } from "../components/Title";

const SLOT = "ruangpos-sync-pantau";
interface SaleRow { id: string; date: string; total: number; voided: boolean; items: Line[]; void_reason: string | null; voided_at: string | null; table_number: string | null; shift_id: string | null }
interface ShiftRow { id: string; opened_at: string; closed_at: string | null; status: string; cashier_name: string | null; note: string | null; expected_cash: number | null; counted_cash: number | null; difference: number | null }
const time = (value: string) => new Date(value).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" });

async function load() {
  if (!(await api<unknown[]>(SLOT, "akses?select=role")).length) throw new Error("Akun ini belum diizinkan. Tambahkan ke daftar akses.");
  const since = new Date(day() + "T00:00:00").toISOString();
  const sales: SaleRow[] = [];
  // Server membatasi 1000 baris per permintaan.
  for (let page: SaleRow[] | null = null; !page || page.length === 1000; sales.push(...page))
    page = await api<SaleRow[]>(SLOT, `sales?select=id,date,total,voided,items&date=gte.${since}&order=id&limit=1000&offset=${sales.length}`);
  const [voided, shifts, status] = await Promise.all([
    api<SaleRow[]>(SLOT, "sales?select=id,date,total,void_reason,voided_at,table_number,shift_id&voided=is.true&order=voided_at.desc&limit=20"),
    api<ShiftRow[]>(SLOT, "shifts?select=*&order=opened_at.desc&limit=14"),
    api<{ last_sync: string }[]>(SLOT, "sync_status?select=last_sync"),
  ]);
  return { today: stats(sales, day()), voided, shifts, lastSync: status[0]?.last_sync };
}

export function Pantau() {
  const [signedIn, setSignedIn] = useState(!!readSession(SLOT));
  const [data, setData] = useState<Awaited<ReturnType<typeof load>>>();
  const [error, setError] = useState("");
  const refresh = useCallback(() => load().then(d => { setData(d); setError(""); }, (e: Error) => { setError(e.message); setSignedIn(!!readSession(SLOT)); }), []);
  useEffect(() => {
    if (!signedIn) return;
    void refresh();
    const timer = setInterval(() => void refresh(), 60_000);
    return () => clearInterval(timer);
  }, [signedIn, refresh]);
  const stale = data && (!data.lastSync || Date.now() - Date.parse(data.lastSync) > 10 * 60_000);
  return (
    <main className="pantau">
      <div className="pantau-brand"><img src="/monogram.png" alt="" /> Selasar Talang</div>
      <Title title="Penjualan kafe">
        <div className="actions">
          {/* Selama halaman ini terbuka di tablet, kiriman berhenti; jalan pulang harus selalu ada. */}
          <Link to="/">Kembali ke kasir</Link>
          {signedIn && <>
            <button onClick={() => void refresh()}>Muat ulang</button>
            <button onClick={() => { logout(SLOT); setSignedIn(false); setData(undefined); setError(""); }}>Keluar</button>
          </>}
        </div>
      </Title>
      {!signedIn && <section className="panel">
        <h2>Masuk sebagai pemilik</h2>
        <LoginForm onLogin={async (email, password) => { await login(SLOT, email, password); setSignedIn(true); }} />
      </section>}
      {error && <p className="error" role="alert">Gagal memuat: {error}{data && " — angka di bawah adalah muatan sebelumnya."}</p>}
      {signedIn && !data && !error && <p role="status">Memuat…</p>}
      {data && <>
        <p className={stale ? "error" : "notice"} role="status">
          Data terakhir dari tablet: {data.lastSync ? time(data.lastSync) : "belum pernah"}.
          {stale && " Sudah lama tidak ada kiriman: angka bisa belum lengkap. Periksa internet tablet dan pastikan aplikasi kasir terbuka."}
        </p>
        <section className="panel">
          <h2>Omzet hari ini</h2>
          <p className="pantau-total">{rupiah(data.today.revenue)}</p>
          <p className="notice">{data.today.count} transaksi · rata-rata {rupiah(data.today.average)}</p>
        </section>
        <section className="panel">
          <h2>Menu terlaris hari ini</h2>
          {data.today.top.length ? <ol>{data.today.top.map(p => <li key={p.id}>{p.name} — {p.qty} item</li>)}</ol> : <p className="notice">Belum ada penjualan hari ini.</p>}
        </section>
        <section className="panel">
          <h2>Transaksi dibatalkan</h2>
          {data.voided.length ? <ul>{data.voided.map(s => <li key={s.id}>
            <strong>{rupiah(s.total)}</strong>{s.table_number && ` · meja ${s.table_number}`} · dibatalkan {s.voided_at ? time(s.voided_at) : "—"}
            <br />Alasan: {s.void_reason ?? "tidak diisi"}
          </li>)}</ul> : <p className="notice">Tidak ada pembatalan.</p>}
        </section>
        <section className="panel">
          <h2>Kas per shift</h2>
          {data.shifts.length ? <ul>{data.shifts.map(s => <li key={s.id}>
            {time(s.opened_at)}{s.cashier_name && ` · ${s.cashier_name}`}
            <br />{s.status === "open" || s.difference === null ? "Masih terbuka" : <>
              Seharusnya {rupiah(s.expected_cash ?? 0)}, dihitung {rupiah(s.counted_cash ?? 0)}, <strong>selisih {rupiah(s.difference)}</strong>
            </>}
            {s.note && <><br />Catatan: {s.note}</>}
            {data.voided.some(v => v.shift_id === s.id && s.closed_at && v.voided_at && Date.parse(v.voided_at) > Date.parse(s.closed_at))
              && <><br /><strong className="error">Ada transaksi dibatalkan setelah shift ini ditutup.</strong></>}
          </li>)}</ul> : <p className="notice">Belum ada shift.</p>}
        </section>
      </>}
    </main>
  );
}
