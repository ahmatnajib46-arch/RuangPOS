// Kirim data satu arah: tablet -> Supabase. Dexie tetap sumber utama; kirim ulang aman (upsert per id).
import Dexie, { type EntityTable } from "dexie";
import { db } from "./db";
import type { Sale } from "./logic";
import type { Shift } from "./shifts";

export function syncConfig() {
  const url = String(import.meta.env.VITE_SUPABASE_URL ?? "").replace(/\/+$/, "");
  const key = String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "");
  return url && key ? { url, key } : null;
}

export interface Session { access: string; refresh: string; expires: number; userId: string; email: string }
// Akun tablet dan akun pemantau disimpan terpisah.
export type Slot = "ruangpos-sync-tablet" | "ruangpos-sync-pantau";
export function readSession(slot: Slot): Session | null {
  try { return JSON.parse(localStorage.getItem(slot) ?? "null"); } catch { return null; }
}
export function logout(slot: Slot) {
  localStorage.removeItem(slot);
  if (slot === "ruangpos-sync-tablet") localStorage.removeItem(STATE);
}

// Pesan yang bisa ditindaklanjuti orang awam.
function explain(status: number, body: string) {
  if (body.includes("invalid_credentials")) return "Email atau kata sandi salah.";
  if (body.includes("email_not_confirmed")) return "Akun belum dikonfirmasi. Di Supabase, centang Auto Confirm User saat membuat akun.";
  if (body.includes("email_provider_disabled")) return "Login email sedang dimatikan di Supabase.";
  if (status === 403 || body.includes("42501")) return "Akun ini tidak diizinkan mengirim data. Di kasir pakai akun tablet.";
  if (status >= 500) return "Server sedang tidak aktif. Buka dashboard Supabase lalu tekan Restore.";
  return `Server menolak (${status}): ${body.slice(0, 200)}`;
}

async function request(path: string, init: RequestInit = {}, token?: string) {
  const config = syncConfig();
  if (!config) throw new Error("Server belum diatur.");
  const response = await fetch(config.url + path, {
    ...init,
    signal: AbortSignal.timeout(20_000),
    headers: {
      apikey: config.key,
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  }).catch(() => { throw new Error("Tidak bisa menghubungi server. Cek internet."); });
  const text = await response.text();
  if (!response.ok) throw Object.assign(new Error(explain(response.status, text)), { status: response.status });
  return text ? JSON.parse(text) : null;
}

async function authenticate(slot: Slot, grant: "password" | "refresh_token", body: object) {
  const data = await request(`/auth/v1/token?grant_type=${grant}`, { method: "POST", body: JSON.stringify(body) });
  const session: Session = { access: data.access_token, refresh: data.refresh_token, expires: Date.now() + data.expires_in * 1000, userId: data.user.id, email: data.user.email };
  localStorage.setItem(slot, JSON.stringify(session));
  return session;
}
export async function login(slot: Slot, email: string, password: string) {
  await authenticate(slot, "password", { email, password });
  const wanted = slot === "ruangpos-sync-tablet" ? "tablet" : "owner";
  const rows = await api<{ role: string }[]>(slot, "akses?select=role").catch((error: Error) => { logout(slot); throw error; });
  const role = rows[0]?.role;
  if (role === wanted) return;
  logout(slot);
  throw new Error(!role ? "Akun ini belum masuk daftar akses (PASANG-SERVER langkah 3)."
    : role === "owner" ? "Ini akun pemilik. Di kasir pakai akun tablet; akun pemilik dipakai di halaman Pantau."
    : "Ini akun tablet. Halaman Pantau memakai akun pemilik.");
}

async function freshSession(slot: Slot) {
  const session = readSession(slot);
  if (!session) throw new Error("Belum masuk ke server.");
  if (session.expires - Date.now() > 60_000) return session;
  return authenticate(slot, "refresh_token", { refresh_token: session.refresh }).catch((error: Error & { status?: number }) => {
    // Token yang ditolak tidak akan pulih sendiri. Tab lain mungkin sudah memperbaruinya.
    if (![400, 401, 403].includes(error.status ?? 0) || readSession(slot)?.refresh !== session.refresh) throw error;
    localStorage.removeItem(slot);
    throw new Error("Sesi berakhir. Masuk lagi dengan email dan kata sandi.");
  });
}
export async function api<T>(slot: Slot, path: string, init?: RequestInit): Promise<T> {
  const session = await freshSession(slot);
  return request(`/rest/v1/${path}`, init, session.access);
}

// Catatan apa yang sudah terkirim. Database terpisah: hapus data / pulihkan cadangan tidak menyentuhnya,
// dan tidak ada satu pun kode yang menghapus data di server.
const local = new Dexie("ruangpos-sync") as Dexie & { sent: EntityTable<{ key: string; token: string }, "key"> };
local.version(1).stores({ sent: "key" });

// Daftar kolom ditulis satu per satu supaya PIN, QRIS, rekening, foto, dan nama pelanggan tidak ikut terkirim.
export const saleRow = (s: Sale) => ({
  id: s.id,
  date: s.date,
  items: s.items.map(({ productId, name, emoji, price, qty, selectedOptions, note }) => ({ productId, name, emoji, price, qty, selectedOptions, note })),
  subtotal: s.subtotal,
  discount: s.discount,
  tax: s.tax,
  total: s.total,
  method: s.method,
  cash: s.cash,
  voided: s.voided,
  void_reason: s.voidReason ?? null,
  voided_at: s.voidedAt ?? null,
  table_number: s.tableNumber ?? null,
  shift_id: s.shiftId ?? null,
});
export const shiftRow = (s: Shift) => ({
  id: s.id,
  opened_at: s.openedAt,
  closed_at: s.closedAt ?? null,
  status: s.status,
  cashier_name: s.cashierName || null,
  note: s.note || null,
  opening_cash: s.openingCash,
  revenue: s.summary?.revenue ?? null,
  sale_count: s.summary?.count ?? null,
  expected_cash: s.summary?.expectedCash ?? null,
  counted_cash: s.summary?.countedCash ?? null,
  difference: s.summary?.difference ?? null,
});

async function upsert(table: string, rows: unknown[]) {
  await api("ruangpos-sync-tablet", `${table}?on_conflict=id`, {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(rows),
  });
}

async function upload() {
  const url = syncConfig()!.url;
  // shortcut: membaca seluruh data tiap putaran; pakai antrean kalau transaksi sudah puluhan ribu.
  const [sales, shifts, products, categories, sent] = await Promise.all([
    db.sales.toArray(), db.shifts.toArray(), db.products.toArray(), db.categories.toArray(), local.sent.toArray(),
  ]);
  const done = new Map(sent.map(s => [s.key, s.token]));
  const names = new Map(categories.map(c => [c.id, c.name]));
  const tables = [
    ["shifts", shifts.filter(s => !s.sample).map(s => ({ row: shiftRow(s), token: s.status }))],
    ["sales", sales.filter(s => !s.sample).map(s => ({ row: saleRow(s), token: String(s.voided) }))],
    ["products", products.map(p => {
      const row = { id: p.id, name: p.name, category: names.get(p.category) ?? null, price: p.price, stock: p.stock, min_stock: p.minStock ?? null, active: p.active };
      return { row, token: JSON.stringify(row) };
    })],
  ] as const;
  for (const [table, all] of tables) {
    const pending = all.map(x => ({ ...x, key: `${url}|${table}:${x.row.id}` })).filter(x => done.get(x.key) !== x.token);
    for (let i = 0; i < pending.length; i += 500) {
      const batch = pending.slice(i, i + 500);
      await upsert(table, batch.map(x => x.row));
      await local.sent.bulkPut(batch.map(({ key, token }) => ({ key, token })));
    }
  }
  // Selalu dikirim, jadi pemilik tahu tablet masih tersambung walau belum ada penjualan. Jam diisi server.
  await upsert("sync_status", [{ id: 1 }]);
}

export interface SyncState { lastSync?: string; error?: string }
const STATE = "ruangpos-sync-state";
export function syncState(): SyncState {
  try { return JSON.parse(localStorage.getItem(STATE) ?? "{}"); } catch { return {}; }
}

let running: Promise<void> | null = null;
/** Tidak pernah melempar: gagal kirim tidak boleh mengganggu kasir. */
export function syncNow() {
  if (!syncConfig() || !readSession("ruangpos-sync-tablet")) return Promise.resolve();
  running ??= upload()
    .then((): SyncState => ({ lastSync: new Date().toISOString() }))
    .catch((e: Error): SyncState => ({ ...syncState(), error: e.message }))
    .then(state => localStorage.setItem(STATE, JSON.stringify(state)))
    .finally(() => { running = null; });
  return running;
}
export function startSync() {
  if (!syncConfig()) return () => {};
  const run = () => void syncNow();
  run();
  const timer = setInterval(run, 30_000);
  window.addEventListener("online", run);
  return () => { clearInterval(timer); window.removeEventListener("online", run); };
}
