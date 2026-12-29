import { taxRate, totals, type BankAccount, type Line, type Sale, type Settings } from "./logic";

export function checkoutDetails(
  customerName: string,
  method: string,
  settings: Settings,
  accountId: string,
) {
  const name = customerName.trim();
  if (name.length > 60)
    throw new Error("Nama pembeli maksimal 60 karakter.");
  if (!["Tunai", "QRIS", "Transfer"].includes(method))
    throw new Error("Metode pembayaran tidak valid.");
  if (method === "QRIS" && !settings.qris)
    throw new Error("Unggah QRIS di Pengaturan terlebih dahulu.");
  let bankAccount: BankAccount | undefined;
  if (method === "Transfer") {
    const account = settings.bankAccounts.find((a) => a.id === accountId);
    if (!account)
      throw new Error("Pilih rekening transfer yang tersedia di Pengaturan.");
    bankAccount = { ...account };
  }
  // Cadangan menolak nama kosong, jadi kolomnya dihilangkan.
  return { ...(name ? { customerName: name } : {}), ...(bankAccount ? { bankAccount } : {}) };
}

export function buildSale({ cart, discount, method, cash, customerName, tableNumber, accountId, settings, shiftId }: {
  cart: Line[]; discount: number; method: string; cash: number; customerName: string;
  tableNumber: string; accountId: string; settings: Settings; shiftId: string;
}): Sale {
  const details = checkoutDetails(customerName, method, settings, accountId);
  const sum = totals(cart, discount, taxRate(settings));
  if (method === "Tunai" && (!Number.isSafeInteger(cash) || cash < 0))
    throw new Error("Uang diterima harus berupa Rupiah bulat.");
  if (method === "Tunai" && cash < sum.total) throw new Error("Uang diterima belum cukup.");
  return {
    ...details,
    shiftId,
    taxEnabled: settings.taxEnabled,
    ...(settings.taxEnabled ? { taxRate: taxRate(settings) } : {}),
    id: crypto.randomUUID(),
    date: new Date().toISOString(),
    items: cart.map(i => ({ ...i, note: i.note?.trim() || undefined })),
    tableNumber: tableNumber.trim() || undefined,
    ...sum,
    method,
    cash: method === "Tunai" ? cash : sum.total,
    voided: false,
  };
}
