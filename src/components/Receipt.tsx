import { Printer } from "lucide-react";
import { rupiah, taxLabel, type Sale, type Settings } from "../lib/logic";
import { Modal } from "./Modal";
import { optionText } from "../lib/options";
import { useState } from "react";
import { receiptText, whatsAppReceiptURL } from "../lib/receipt";
import { receiptPNG, shareReceiptPNG } from "../lib/receiptImage";
import { ReceiptPaper } from "./ReceiptPaper";

export function Receipt({
  sale: s,
  settings,
  close,
}: {
  sale: Sale;
  settings: Settings;
  close: () => void;
}) {
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [kitchen, setKitchen] = useState(false);
  return (
    <Modal title="Detail transaksi" close={close}>
      <div className="receipt-tools">
        {s.method === "Tunai" && !s.voided && <p className="change-due">Kembalian <b>{rupiah(Math.max(0, s.cash - s.total))}</b></p>}
        <div className="receipt-actions">
          <button className="primary pay" onClick={close}>Selesai</button>
          <button className="pay" onClick={() => window.print()}>
            <Printer size={17} /> {kitchen ? "Cetak pesanan" : "Cetak struk"}
          </button>
        </div>
      </div>
      <div className="payment-method receipt-tools">
        <button className={kitchen ? "" : "selected"} onClick={() => setKitchen(false)}>Struk pembeli</button>
        <button className={kitchen ? "selected" : ""} onClick={() => setKitchen(true)}>Pesanan bar & dapur</button>
      </div>
      <ReceiptPaper paper={settings.receiptPaper}>
        {kitchen ? <>
          <h2>PESANAN BAR & DAPUR</h2>
          <h2>{s.tableNumber ? `MEJA ${s.tableNumber}` : "BAWA PULANG"}</h2>
          <p>
            {new Date(s.date).toLocaleString("id-ID")}
            <br />#{s.id.slice(0, 8).toUpperCase()} · {s.customerName ?? "—"} {s.voided && "— DIBATALKAN"}
          </p>
          <hr />
          {s.items.map((i, index) => (
            <p key={index}>
              <b>{i.qty}× {i.name}</b>
              {!!i.selectedOptions?.length && <small className="line-options">{i.selectedOptions.map(o => `${o.group}: ${o.name}`).join(", ")}</small>}
              {i.note && <small className="line-options">Catatan: {i.note}</small>}
            </p>
          ))}
        </> : <>
        <h2>{settings.name}</h2>
        <p>
          {settings.address}
          <br />
          {settings.phone}
        </p>
        <p>
          {new Date(s.date).toLocaleString("id-ID")}
          <br />#{s.id.slice(0, 8).toUpperCase()} {s.voided && "— DIBATALKAN"}
        </p>
        <hr />
        <p>Pembeli: {s.customerName ?? "—"}{s.tableNumber && <><br />Meja: {s.tableNumber}</>}</p>
        {s.voidReason && <p>Alasan batal: {s.voidReason}</p>}
        {s.items.map((i, index) => (
          <p className="receipt-row" key={index}>
            <span>
              {i.qty}× {i.name}
              {!!i.selectedOptions?.length && <small className="line-options">{optionText(i)}</small>}
              {i.note && <small className="line-options">Catatan: {i.note}</small>}
            </span>
            <b>{rupiah(i.price * i.qty)}</b>
          </p>
        ))}
        <hr />
        {[
          ["Subtotal", s.subtotal],
          ["Diskon", s.discount],
          [taxLabel(s), s.tax],
          ["TOTAL", s.total],
          ["Dibayar · " + s.method, s.cash],
          ["Kembalian", Math.max(0, s.cash - s.total)],
        ].filter(([label, value]) => value !== 0 || !String(label).startsWith("P")).map(([label, value]) => (
          <p className="receipt-row" key={label}>
            <span>{label}</span>
            <b>{rupiah(Number(value))}</b>
          </p>
        ))}
        <hr />
        {s.bankAccount && <p>Transfer: {s.bankAccount.bankName}<br />{s.bankAccount.accountNumber}<br />a.n. {s.bankAccount.accountHolder}</p>}
        <p>{settings.footer}</p>
        <small>RuangPOS · Kasir lokal untuk usaha Anda</small>
        </>}
      </ReceiptPaper>
      <div className="receipt-tools form-grid">
        <label>Nomor WhatsApp (opsional)<input type="tel" inputMode="tel" value={phone} onChange={e => { setPhone(e.target.value); setError(""); }} placeholder="081234567890" autoComplete="tel" /></label>
        <small className="notice">Tanpa nomor, pilih penerima di WhatsApp. Struk hanya dibagikan saat Anda menekan Kirim WA.</small>
        <div className="actions">
          <button onClick={() => {
            setError("");
            try { window.open(whatsAppReceiptURL(phone, receiptText(s, settings)), "_blank", "noopener,noreferrer"); }
            catch (error) { setError((error as Error).message); }
          }}>Kirim WA</button>
          <button disabled={saving} onClick={async () => {
            setSaving(true); setError("");
            try {
              const blob = await receiptPNG(receiptText(s, settings));
              await shareReceiptPNG(blob, `struk-${s.id.replace(/[^a-z0-9-]/gi, "").slice(0, 12) || "ruangpos"}.png`);
            } catch (error) { setError((error as Error).message); }
            finally { setSaving(false); }
          }}>{saving ? "Menyiapkan gambar..." : "Simpan gambar"}</button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </Modal>
  );
}
