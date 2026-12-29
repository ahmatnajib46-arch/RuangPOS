// Titik di sini pemisah ribuan: "18.000" = 18000 (input type="number" membacanya 18).
export function moneyDigits(raw: string, signed = false) {
  const digits = raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  if (!signed || !raw.includes("-")) return digits;
  return digits && digits !== "0" ? `-${digits}` : "-";
}

export const groupThousands = (value: string) => value.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
