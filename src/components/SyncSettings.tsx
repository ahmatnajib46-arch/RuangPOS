import { useEffect, useState } from "react";
import { login, logout, readSession, syncConfig, syncNow, syncState } from "../lib/sync";
import { LoginForm } from "./LoginForm";

const SLOT = "ruangpos-sync-tablet";
export function SyncSettings() {
  const [, setTick] = useState(0);
  const refresh = () => setTick(n => n + 1);
  useEffect(() => {
    const timer = setInterval(refresh, 5000);
    return () => clearInterval(timer);
  }, []);
  if (!syncConfig()) return null;
  const session = readSession(SLOT);
  const { lastSync, error } = syncState();
  return (
    <section className="panel">
      <h2>Pantau dari HP</h2>
      {session ? <>
        <p className="notice">
          Tersambung sebagai {session.email}. Terakhir terkirim: {lastSync ? new Date(lastSync).toLocaleString("id-ID") : "belum pernah"}.
        </p>
        {error && <p className="notice" role="alert">Belum terkirim (dicoba lagi otomatis): {error}</p>}
        <div className="backup-actions">
          <button onClick={() => void syncNow().then(refresh)}>Kirim sekarang</button>
          <button onClick={() => { logout(SLOT); refresh(); }}>Putuskan akun</button>
        </div>
        <p className="notice">Pemilik memantau dari HP di <strong>{location.origin}/pantau</strong> dengan akun pemilik.</p>
      </> : <>
        {error && <p className="error" role="alert">{error}</p>}
        <p className="notice">Masuk dengan akun tablet agar penjualan terkirim ke server. Kasir tetap jalan tanpa internet.</p>
        <LoginForm onLogin={async (email, password) => { await login(SLOT, email, password); await syncNow(); refresh(); }} />
      </>}
    </section>
  );
}
