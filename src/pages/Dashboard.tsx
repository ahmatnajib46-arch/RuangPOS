import { useState } from "react";
import { useData } from "../hooks/useData";
import { ReceiptText, Wallet, ShoppingCart, Boxes } from "lucide-react";
import { ReportExport } from "../components/ReportExport";
import { day, rupiah, stats, series } from "../lib/logic";
import { profit } from "../lib/ingredients";
import { Title } from "../components/Title";
import { Empty } from "../components/EmptyState";
import { StatCard } from "../components/StatCard";
import { BarChart } from "../components/BarChart";
import { TopProducts } from "../components/TopProducts";
import { LowStockWarning } from "../components/LowStockWarning";
import { BackupReminder } from "../components/BackupReminder";

export function Dashboard() {
  const [picked, setDate] = useState(""); // kosong = hari ini
  const date = picked || day();
  const [period, setPeriod] = useState(7);
  const { sales, products, settings, ingredients } = useData();
  const [exportOpen, setExportOpen] = useState(false);
  const s = stats(sales, date);
  const chart = series(sales, date, period);
  const gain = profit(sales.filter(x => !x.voided && day(new Date(x.date)) === date));
  const cards = [
    ["Pendapatan", rupiah(s.revenue), Wallet],
    ["Transaksi", String(s.count), ReceiptText],
    ["Rata-rata per transaksi", rupiah(s.average), ShoppingCart],
    ["Item terjual", String(s.quantity), Boxes],
  ] as const;
  return (
    <>
      <Title title="Ringkasan">
        <div className="actions">
        <button onClick={() => setExportOpen(true)}>Export</button>
        <input
          aria-label="Tanggal ringkasan"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        </div>
      </Title>
      <BackupReminder />
      <div className="stats">
        {cards.map(([label, value, Icon], i) => (
          <StatCard
            key={label}
            label={label}
            value={value}
            Icon={Icon}
            index={i}
          />
        ))}
      </div>
      {!!ingredients.length && <section className="panel gross-profit" aria-labelledby="profit-title">
        <h2 id="profit-title">Laba kotor</h2>
        <p className="receipt-row"><span>Penjualan setelah diskon, tanpa pajak</span><b>{rupiah(gain.grossProfit + gain.cost)}</b></p>
        <p className="receipt-row"><span>HPP</span><b>{rupiah(gain.cost)}</b></p>
        <p className="receipt-row"><span>Laba kotor</span><b>{rupiah(gain.grossProfit)}</b></p>
        {gain.uncosted > 0 && <p className="notice">{gain.uncosted} item tanpa HPP; laba sebenarnya lebih kecil. Lengkapi resep di halaman Produk.</p>}
      </section>}
      {products.length === 0 && sales.length === 0 ? (
        <Empty />
      ) : (
        <div className="dashboard-grid">
          <TopProducts products={s.top} />
          <BarChart chart={chart} period={period} setPeriod={setPeriod} />
        </div>
      )}
      <LowStockWarning />
      {exportOpen && <ReportExport date={date} sales={sales} storeName={settings.name} close={() => setExportOpen(false)} />}
    </>
  );
}
