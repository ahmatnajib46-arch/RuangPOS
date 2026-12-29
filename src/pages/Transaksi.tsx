import { useState } from "react";
import { useData } from "../hooks/useData";
import { voidSale } from "../lib/db";
import { day, rupiah, type Sale } from "../lib/logic";
import { Title } from "../components/Title";
import { Receipt } from "../components/Receipt";
import { ShiftControls } from "../components/ShiftControls";
import { ShiftHistory } from "../components/ShiftHistory";
import { optionText } from "../lib/options";

export function Transaksi() {
  const { sales, settings, shifts } = useData();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState(day());
  const [detail, setDetail] = useState<Sale | null>(null);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(100);
  const filtered = sales.filter(
    (s) =>
      (!from || day(new Date(s.date)) >= from) &&
      (!to || day(new Date(s.date)) <= to) &&
      (s.customerName ?? "").toLocaleLowerCase("id-ID").includes(query.trim().toLocaleLowerCase("id-ID")),
  );
  function askVoid(s: Sale) {
    const closed = shifts.some(shift => shift.id === s.shiftId && shift.status === "closed");
    const warning = closed ? "\nShift transaksi ini sudah ditutup. Kalau uang dikembalikan dari laci, tulis di catatan saat tutup shift." : "";
    const reason = prompt("Batalkan transaksi? Stok akan dikembalikan." + warning + "\nAlasan pembatalan (wajib):");
    if (reason === null) return;
    if (!reason.trim()) return alert("Transaksi tidak dibatalkan: alasan wajib diisi.");
    void voidSale(s.id, reason.slice(0, 200));
  }
  return (
    <>
      <Title eyebrow="CATATAN SETIAP LANGKAH USAHA" title="Riwayat transaksi">
        <span className="pill">{filtered.length} transaksi</span>
      </Title>
      <ShiftControls allowOpen={false} />
      <div className="panel">
        <div className="section-heading">
          <h2>Semua transaksi</h2>
          <div className="actions">
            <input aria-label="Cari nama pembeli" placeholder="Cari nama pembeli..." value={query} onChange={e => setQuery(e.target.value)} />
            <input
              aria-label="Dari tanggal"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
            <span>—</span>
            <input
              aria-label="Sampai tanggal"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID / Waktu</th>
                <th>Pesanan</th>
                <th>Pembeli</th>
                <th>Pembayaran</th>
                <th>Total</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, limit).map((s) => (
                <tr key={s.id}>
                  <td>
                    <strong>#{s.id.slice(0, 8).toUpperCase()}</strong>
                    <small>{new Date(s.date).toLocaleString("id-ID")}</small>
                  </td>
                  <td>
                    {s.items.map((i) => `${i.qty}× ${i.name}${i.selectedOptions?.length ? ` (${optionText(i)})` : ""}`).join(", ")}
                  </td>
                  <td>{s.customerName ?? "—"}{s.tableNumber && <small>Meja {s.tableNumber}</small>}</td>
                  <td>{s.method}</td>
                  <td>{rupiah(s.total)}</td>
                  <td>
                    <span className={"status " + (s.voided ? "muted" : "")}>
                      {s.voided ? "Dibatalkan" : "Selesai"}
                    </span>
                    {s.voidReason && <small>{s.voidReason}</small>}
                  </td>
                  <td>
                    <div className="actions">
                      <button onClick={() => setDetail(s)}>Detail</button>
                      {!s.voided && (
                        <button
                          className="danger-text"
                          onClick={() => askVoid(s)}
                        >
                          Batalkan
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length > limit && (
            <button onClick={() => setLimit(limit + 100)}>Tampilkan lebih banyak ({filtered.length - limit} lagi)</button>
          )}
          {!filtered.length && (
            <p className="no-data">Belum ada transaksi pada rentang ini.</p>
          )}
        </div>
      </div>
      <ShiftHistory />
      {detail && (
        <Receipt
          sale={detail}
          settings={settings}
          close={() => setDetail(null)}
        />
      )}
    </>
  );
}
