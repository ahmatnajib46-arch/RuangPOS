import "fake-indexeddb/auto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db, openShift, closeShift, saveSale, voidSale, resetAllData, replaceData, getBackup, seed } from "./db";
import { login, syncNow, syncState } from "./sync";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
});
let calls: { url: string; method?: string; body: string }[] = [];
let offline = false;
vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
  if (offline) throw new TypeError("Failed to fetch");
  calls.push({ url, method: init.method, body: String(init.body) });
  return new Response(url.includes("/auth/")
    ? JSON.stringify({ access_token: "a", refresh_token: "r", expires_in: 3600, user: { id: "u", email: "t@x" } })
    : "");
});
const rows = (table: string) => calls.filter(c => c.url.includes(`/rest/v1/${table}?`)).flatMap(c => JSON.parse(c.body));
let server = 0;

async function sale(shiftId: string, id: string) {
  await saveSale({ id, date: new Date().toISOString(), items: [{ productId: "p", name: "Kopi", emoji: "☕", price: 100, qty: 1 }], subtotal: 100, discount: 0, tax: 0, total: 100, method: "Transfer", cash: 100, voided: false, shiftId, tableNumber: "3",
    customerName: "Rahasia", bankAccount: { id: "b", bankName: "BankRahasia", accountNumber: "999", accountHolder: "Rahasia" } });
}

describe("sync", () => {
  afterAll(() => vi.unstubAllEnvs());
  beforeEach(async () => {
    vi.stubEnv("VITE_SUPABASE_URL", `https://s${++server}.test`);
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
    store.clear(); offline = false;
    await resetAllData();
    await db.products.add({ id: "p", name: "Kopi", category: "c", price: 100, stock: 5, emoji: "☕", active: true });
    await db.settings.put({ id: "store", name: "Kafe", address: "", phone: "", footer: "", taxEnabled: false, bankAccounts: [], pin: { salt: "s", hash: "PINRAHASIA" } as never });
    await login("ruangpos-sync-tablet", "t@x", "pw");
    calls = [];
  });

  it("does nothing when not configured", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "");
    await syncNow();
    expect(calls).toEqual([]);
  });

  it("keeps sales while offline, uploads once, and re-uploads a void with its reason", async () => {
    const shift = await openShift(0, "Ani");
    offline = true;
    await sale(shift.id, "s1");
    await syncNow();
    expect(syncState().error).toBe("Failed to fetch");
    offline = false;
    await syncNow();
    expect(rows("sales")).toHaveLength(1);
    expect(rows("sales")[0]).toMatchObject({ id: "s1", table_number: "3", voided: false });
    expect(JSON.stringify(calls)).not.toMatch(/Rahasia|999|PINRAHASIA/i);
    expect(syncState().lastSync).toBeTruthy();

    calls = [];
    await syncNow();
    expect(rows("sales")).toEqual([]);
    expect(rows("sync_status")).toEqual([{ id: 1 }]);

    await voidSale("s1", "salah pesan");
    await closeShift(shift.id, 0, "");
    await syncNow();
    expect(rows("sales")[0]).toMatchObject({ voided: true, void_reason: "salah pesan" });
    expect(rows("shifts")[0]).toMatchObject({ status: "closed", difference: 0 });
  });

  it("never deletes on the server after reset or restore", async () => {
    const shift = await openShift(0, "Ani");
    await sale(shift.id, "s1");
    await syncNow();
    const backup = await getBackup();
    await resetAllData();
    await syncNow();
    await replaceData(backup);
    await syncNow();
    expect(calls.every(c => c.method === "POST")).toBe(true);
  });

  it("does not upload sample data", async () => {
    await seed();
    await syncNow();
    expect(rows("sales")).toEqual([]);
    expect(rows("shifts")).toEqual([]);
  });
});
