import { useEffect, useState } from "react";

export function usePersisted<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try { return (JSON.parse(localStorage.getItem(key) ?? "null") as T | null) ?? initial; }
    catch { return initial; }
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch { /* Storage may be unavailable; the draft then lives in memory only. */ }
  }, [key, value]);
  // Aplikasi terpasang dan tab Chrome berbagi keranjang; tanpa ini pesanan bisa tersimpan dua kali.
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key !== key || e.newValue === null) return;
      try { setValue(JSON.parse(e.newValue) as T); } catch { /* abaikan isian rusak */ }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [key]);
  return [value, setValue] as [T, typeof setValue];
}
