import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { addCartLine } from "./options";
import { db, attemptUnlock, closeShift, getBackup, openShift, replaceData, resetAllData, saveSale, setupPin, voidSale } from "./db";
import { validateBackup, type Line, type Product, type Sale } from "./logic";

const product = (id: string, stock: number | null): Omit<Product, "photo"> => ({
  id, name: `Produk ${id}`, category: "kopi", price: 10000, stock, emoji: "☕", active: true,
});
const line = (productId: string, qty: number, priceDelta = 0): Line => ({
  productId, name: `Produk ${productId}`, emoji: "☕", price: 10000 + priceDelta, qty,
  ...(priceDelta ? { selectedOptions: [{ group: "Ukuran", name: "Large", priceDelta }] } : {}),
});
const sale = (id: string, shiftId: string | undefined, items: Line[]): Sale => {
  const total = items.reduce((n, i) => n + i.price * i.qty, 0);
  return { id, date: new Date().toISOString(), items, subtotal: total, discount: 0, tax: 0, total, method: "Tunai", cash: total, voided: false, shiftId };
};
const stock = async (id: string) => (await db.products.get(id))?.stock;

beforeEach(async () => {
  await resetAllData();
  await db.products.bulkAdd([product("a", 5), product("b", 1), product("c", null)]);
});

describe("saveSale and voidSale", () => {
  it("deducts stock and restores it only once on double void", async () => {
    const shift = await openShift(0, "Ani");
    await saveSale(sale("s1", shift.id, [line("a", 2, 5000), line("c", 3)]));
    expect(await stock("a")).toBe(3);
    expect(await stock("c")).toBeNull();
    expect((await db.sales.get("s1"))?.items.map(i => i.stockDeducted)).toEqual([true, false]);

    await Promise.all([voidSale("s1", "salah input"), voidSale("s1", "salah input")]);
    await voidSale("s1", "salah input");
    expect(await stock("a")).toBe(5);
    expect(await stock("c")).toBeNull();
    expect((await db.sales.get("s1"))?.voided).toBe(true);
  });

  it("rolls the whole sale back on insufficient stock", async () => {
    const shift = await openShift(0, "Ani");
    await expect(saveSale(sale("s1", shift.id, [line("a", 2), line("b", 2)]))).rejects.toThrow("tidak cukup");
    expect(await stock("a")).toBe(5);
    expect(await stock("b")).toBe(1);
    expect(await db.sales.count()).toBe(0);
  });

  it("rejects a sale without an open shift", async () => {
    await expect(saveSale(sale("s1", undefined, [line("a", 1)]))).rejects.toThrow("Buka shift");
    const shift = await openShift(0, "Ani");
    await closeShift(shift.id, 0, "");
    await expect(saveSale(sale("s2", shift.id, [line("a", 1)]))).rejects.toThrow("Buka shift");
    expect(await stock("a")).toBe(5);
    expect(await db.sales.count()).toBe(0);
  });

  it("rejects a stale line price and leaves stock untouched", async () => {
    const shift = await openShift(0, "Ani");
    const stale = { ...line("b", 1), price: 9000 };
    await expect(saveSale(sale("s1", shift.id, [line("a", 1), stale]))).rejects.toThrow("Harga");
    expect(await stock("a")).toBe(5);
    expect(await db.sales.count()).toBe(0);
  });
});

describe("closeShift", () => {
  it("stores the summary and rejects a second close", async () => {
    const shift = await openShift(50000, "Ani");
    await saveSale(sale("s1", shift.id, [line("a", 2)]));
    await saveSale(sale("s2", shift.id, [line("a", 1)]));
    await voidSale("s2", "salah input");
    await closeShift(shift.id, 69000, " selisih ");

    const closed = await db.shifts.get(shift.id);
    expect(closed).toMatchObject({
      status: "closed",
      note: "selisih",
      summary: { count: 1, revenue: 20000, expectedCash: 70000, countedCash: 69000, difference: -1000, saleIds: ["s1"] },
    });
    await expect(closeShift(shift.id, 1, "")).rejects.toThrow("sudah ditutup");
    expect(await db.shifts.get(shift.id)).toEqual(closed);
  });

  it("never stores closedAt earlier than openedAt", async () => {
    const openedAt = new Date(Date.now() + 86_400_000).toISOString();
    await db.shifts.add({ id: "future", openedAt, openingCash: 0, status: "open" });
    await closeShift("future", 0, "");
    expect(Date.parse((await db.shifts.get("future"))!.closedAt!)).toBeGreaterThanOrEqual(Date.parse(openedAt));
  });
});

describe("replaceData and getBackup", () => {
  it("replaces data but keeps the device PIN and lastBackupAt", async () => {
    await setupPin("123456");
    const lastBackupAt = "2026-01-02T03:04:05.000Z";
    await db.settings.update("store", { lastBackupAt });
    const before = (await db.settings.get("store"))!;

    const backup = await getBackup();
    expect(backup.settings).not.toHaveProperty("pin");
    expect(backup.settings).not.toHaveProperty("pinLock");
    expect(backup.settings).not.toHaveProperty("lastBackupAt");

    // a foreign file must not be able to overwrite device metadata
    await replaceData({
      ...backup,
      products: [product("z", 7)],
      settings: { ...backup.settings, name: "Toko Lain", pin: { salt: "x", hash: "y" }, lastBackupAt: "1999-01-01" } as typeof backup.settings,
    });

    expect((await db.products.toArray()).map(p => p.id)).toEqual(["z"]);
    expect(await db.settings.get("store")).toMatchObject({ name: "Toko Lain", pin: before.pin, pinLock: before.pinLock, lastBackupAt });
    await expect(attemptUnlock("123456")).resolves.toBeUndefined();
  });
});

describe("catatan pesanan", () => {
  it("requires a void reason and keeps table, note and reason through a backup", async () => {
    const shift = await openShift(0, "Ani");
    await saveSale({ ...sale("s1", shift.id, [{ ...line("a", 1), note: "tanpa es" }]), tableNumber: "7" });
    await expect(voidSale("s1", "   ")).rejects.toThrow("Alasan");
    expect(await stock("a")).toBe(4);
    await voidSale("s1", " salah pesan ");
    const backup = validateBackup(await getBackup());
    expect(backup.sales[0]).toMatchObject({ tableNumber: "7", voidReason: "salah pesan", items: [{ note: "tanpa es" }] });
    expect(() => validateBackup({ ...backup, sales: [{ ...backup.sales[0], tableNumber: 7 }] })).toThrow("Transaksi");
  });
});

it("deducts ingredients by recipe, records the cost, and restores them on void", async () => {
  await db.ingredients.add({ id: "kopi", name: "Kopi", unit: "gram", buyPrice: 120000, buyQty: 1000, stock: 500, minStock: 0 });
  await db.products.update("c", { recipe: [{ ingredientId: "kopi", qty: 18 }] });
  const shift = await openShift(0, "Ani");
  await saveSale(sale("s1", shift.id, [line("c", 2)]));
  expect((await db.ingredients.get("kopi"))?.stock).toBe(464);
  expect((await db.sales.get("s1"))?.items[0].cost).toBe(2160);
  await voidSale("s1", "salah input");
  expect((await db.ingredients.get("kopi"))?.stock).toBe(500);
});

it("keeps different notes on separate cart rows and never doubles identical rows", () => {
  const noted = { ...line("a", 1), note: "tanpa es" };
  expect(addCartLine([noted], line("a", 1), null)).toHaveLength(2);
  expect(addCartLine([noted, noted], noted, null).map(i => i.qty)).toEqual([2, 1]);
});
