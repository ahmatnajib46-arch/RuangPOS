import { useState } from "react";

export function LoginForm({ onLogin }: { onLogin: (email: string, password: string) => Promise<void> }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="form-grid"
      onSubmit={async e => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        setBusy(true);
        setError("");
        try {
          await onLogin(String(data.get("email")), String(data.get("password")));
        } catch (error) {
          setError("Gagal masuk: " + (error as Error).message);
        }
        setBusy(false);
      }}
    >
      <label>Email<input name="email" type="email" autoComplete="username" required /></label>
      <label>Kata sandi<input name="password" type="password" autoComplete="current-password" required /></label>
      {error && <p className="notice" role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? "Memeriksa…" : "Masuk"}</button>
    </form>
  );
}
