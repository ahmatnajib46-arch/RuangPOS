import Dexie, { type EntityTable } from "dexie";
import { photoDataURL, photoBlob } from "./photos";
import {
  stockAfterVoid,
  migrateSettings,
  withoutBackupMetadata,
  type Product,
  type Category,
  type Sale,
  type Settings,
  type Backup,
} from "./logic";
import { createPin, verifyPin, cooldownSeconds, nextPinAttempt, emptyAttempts } from "./pin";
import { summarizeShift, wholeRupiah, type Shift } from "./shifts";
import { ingredientUsage, portionCost, type Ingredient } from "./ingredients";
export const defaults: Settings = {
  name: "Selasar Talang",
  address: "Kandri, Gunungpati, Semarang",
  phone: "",
  footer: "Melangkah. Singgah. Kembali.",
  taxEnabled: false,
  bankAccounts: [],
  receiptPaper: "58",
};
const db = new Dexie("ruangpos") as Dexie & {
  products: EntityTable<Product, "id">;
  categories: EntityTable<Category, "id">;
  sales: EntityTable<Sale, "id">;
  settings: EntityTable<Settings & { id: string }, "id">;
  shifts: EntityTable<Shift, "id">;
  ingredients: EntityTable<Ingredient, "id">;
};
db.version(1).stores({
  products: "id, category, active",
  categories: "id",
  sales: "id, date",
  settings: "id",
});
db.version(2).stores({
  products: "id, category, active",
  categories: "id",
  sales: "id, date",
  settings: "id",
});
db.version(3)
  .stores({
    products: "id, category, active",
    categories: "id",
    sales: "id, date",
    settings: "id",
  })
  .upgrade(tx => tx.table("settings").toCollection().modify(settings => {
    const migrated = migrateSettings(settings);
    delete settings.tax;
    delete settings.taxPercent;
    Object.assign(settings, migrated);
  }));
export { db };
db.version(4).stores({
  products: "id, category, active",
  categories: "id",
  sales: "id, date",
  settings: "id",
});
db.version(5).stores({
  products: "id, category, active",
  categories: "id",
  sales: "id, date, shiftId",
  settings: "id",
  shifts: "id, status, openedAt",
}).upgrade(tx => tx.table("products").toCollection().modify(product => {
  product.optionGroups ??= [];
}));
db.version(6).stores({
  products: "id, category, active",
  categories: "id",
  sales: "id, date, shiftId",
  settings: "id",
  shifts: "id, status, openedAt",
}).upgrade(tx => tx.table("products").toCollection().modify(product => {
  product.minStock ??= 0;
}));
db.version(7).stores({ ingredients: "id" });
export async function openShift(openingCash: number, cashierName: string) {
  wholeRupiah(openingCash);
  if (cashierName.trim().length > 60) throw new Error("Nama kasir maksimal 60 karakter.");
  return db.transaction("rw", db.shifts, async () => {
    if (await db.shifts.where("status").equals("open").count()) throw new Error("Masih ada shift terbuka.");
    const shift: Shift = { id: crypto.randomUUID(), openedAt: new Date().toISOString(), openingCash, cashierName: cashierName.trim(), status: "open" };
    await db.shifts.add(shift);
    return shift;
  });
}
export async function closeShift(id: string, countedCash: number, note: string) {
  wholeRupiah(countedCash);
  if (note.trim().length > 500) throw new Error("Catatan maksimal 500 karakter.");
  await db.transaction("rw", db.shifts, db.sales, async () => {
    const shift = await db.shifts.get(id);
    if (!shift || shift.status !== "open") throw new Error("Shift sudah ditutup atau tidak ditemukan.");
    const sales = await db.sales.where("shiftId").equals(id).toArray();
    await db.shifts.update(id, { status: "closed", closedAt: new Date(Math.max(Date.now(), Date.parse(shift.openedAt))).toISOString(), note: note.trim(), summary: summarizeShift(shift, sales, countedCash) });
  });
}
export async function setupPin(pin: string) {
  const credential = await createPin(pin);
  await db.transaction("rw", db.settings, async () => {
    const settings = (await db.settings.get("store")) ?? defaults;
    if (settings.pin) throw new Error("PIN sudah dibuat. Silakan masuk.");
    await db.settings.put({ ...settings, id: "store", pin: credential, pinLock: { ...emptyAttempts } });
  });
}
export async function attemptUnlock(pin: string) {
  const result = await db.transaction("rw", db.settings, async () => {
    const settings = await db.settings.get("store");
    if (!settings?.pin) return "PIN belum dibuat.";
    const state = settings.pinLock ?? emptyAttempts;
    if (cooldownSeconds(state)) return `Terlalu banyak percobaan. Tunggu ${cooldownSeconds(state)} detik.`;
    const correct = await Dexie.waitFor(verifyPin(pin, settings.pin));
    const attempts = nextPinAttempt(state, correct);
    await db.settings.update("store", { pinLock: attempts });
    return correct ? "" : cooldownSeconds(attempts) ? "Lima kali PIN salah. Tunggu 30 detik." : "PIN salah. Silakan coba lagi.";
  });
  if (result) throw new Error(result);
}
export async function changePin(current: string, next: string) {
  const credential = await createPin(next);
  await attemptUnlock(current);
  await db.settings.update("store", { pin: credential, pinLock: { ...emptyAttempts } });
}
export async function resetAllData() {
  await db.transaction("rw", db.tables, () => Promise.all(db.tables.map(t => t.clear())));
}
export async function getBackup(): Promise<Backup> {
  const snapshot = await db.transaction("r", db.tables, async () => ({
    version: 1,
    products: await db.products.toArray(),
    categories: await db.categories.toArray(),
    sales: await db.sales.toArray(),
    shifts: await db.shifts.toArray(),
    ingredients: await db.ingredients.toArray(),
    settings: (await db.settings.get("store")) ?? defaults,
  }));
  return {
    ...snapshot,
    version: 1,
    settings: {
      ...withoutBackupMetadata(snapshot.settings),
      qris: snapshot.settings.qris
        ? await photoDataURL(snapshot.settings.qris)
        : undefined,
    },
    products: await Promise.all(
      snapshot.products.map(async ({ photo, ...p }) => ({
        ...p,
        ...(photo ? { photo: await photoDataURL(photo) } : {}),
      })),
    ),
  };
}
export async function replaceData(b: Backup) {
  await db.transaction("rw", db.tables, async () => {
    const current = await db.settings.get("store");
    await Promise.all(db.tables.map((t) => t.clear()));
    await db.products.bulkPut(
      b.products.map(({ photo, ...p }) => ({
        ...p,
        ...(photo ? { photo: photoBlob(photo) } : {}),
      })),
    );
    await db.categories.bulkPut(b.categories);
    await db.sales.bulkPut(b.sales);
    await db.shifts.bulkPut(b.shifts ?? []);
    await db.ingredients.bulkPut(b.ingredients ?? []);
    const { qris, ...settings } = withoutBackupMetadata(b.settings);
    await db.settings.put({
      ...migrateSettings(settings),
      ...(qris ? { qris: photoBlob(qris) } : {}),
      id: "store",
      pin: current?.pin,
      pinLock: current?.pinLock,
      lastBackupAt: current?.lastBackupAt,
    });
  });
}
async function changeIngredients(items: Sale["items"], direction: 1 | -1) {
  for (const [id, qty] of ingredientUsage(items))
    await db.ingredients.where("id").equals(id).modify(i => { i.stock += direction * qty; });
}
export async function saveSale(sale: Sale) {
  await db.transaction("rw", db.products, db.sales, db.shifts, db.ingredients, async () => {
    const shift = sale.shiftId ? await db.shifts.get(sale.shiftId) : undefined;
    if (!shift || shift.status !== "open") throw new Error("Buka shift sebelum menyimpan transaksi.");
    const ingredients = await db.ingredients.toArray();
    const items: Sale["items"] = [];
    for (const i of sale.items) {
      const p = await db.products.get(i.productId);
      if (!p || !p.active) throw new Error(`${i.name} sudah tidak tersedia. Hapus dari keranjang.`);
      // shortcut: option price changes are not detected, compare against optionGroups if that matters
      const price = p.price + (i.selectedOptions ?? []).reduce((n, o) => n + o.priceDelta, 0);
      if (i.price !== price) throw new Error(`Harga ${p.name} berubah. Hapus dari keranjang lalu tambahkan lagi.`);
      if (p.stock !== null) {
        if (p.stock < i.qty) throw new Error(`Stok ${p.name} tidak cukup.`);
        await db.products.update(p.id, { stock: p.stock - i.qty });
      }
      items.push({ ...i, stockDeducted: p.stock !== null, ...(p.recipe?.length ? { recipe: p.recipe, cost: portionCost(p.recipe, ingredients) } : {}) });
    }
    await changeIngredients(items, -1);
    await db.sales.add({ ...sale, items });
  });
}
export async function voidSale(id: string, reason: string) {
  const voidReason = reason.trim();
  if (!voidReason || voidReason.length > 200) throw new Error("Alasan pembatalan wajib diisi (maksimal 200 karakter).");
  await db.transaction("rw", db.products, db.sales, db.ingredients, async () => {
    const s = await db.sales.get(id);
    if (!s || s.voided) return;
    for (const i of s.items) {
      const p = await db.products.get(i.productId);
      if (p && i.stockDeducted && p.stock !== null)
        await db.products.update(p.id, { stock: stockAfterVoid(p.stock, i) });
    }
    await changeIngredients(s.items, 1);
    await db.sales.update(id, { voided: true, voidReason, voidedAt: new Date().toISOString() });
  });
}
