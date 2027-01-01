import { Link } from "react-router";
import { useData } from "../hooks/useData";
import { isLowStock, stockStatus } from "../lib/stock";

export function LowStockWarning() {
  const { products, ingredients } = useData();
  const low = products.filter(isLowStock);
  const lowIngredients = ingredients.filter(isLowStock);
  if (!low.length && !lowIngredients.length) return null;
  return <section className="panel stock-warning" aria-labelledby="low-stock-title">
    <div className="section-heading"><h2 id="low-stock-title">Stok perlu perhatian <span className="pill">{low.length + lowIngredients.length}</span></h2><div className="actions">{!!low.length && <Link to="/produk">Kelola stok</Link>}{!!lowIngredients.length && <Link to="/pengaturan">Kelola bahan</Link>}</div></div>
    <ul>{low.map(p => <li key={p.id}><strong>{p.name}</strong><span>{stockStatus(p)} · Sisa {p.stock} · Minimum {p.minStock ?? 0}</span></li>)}{lowIngredients.map(i => <li key={i.id}><strong>{i.name} (bahan)</strong><span>{stockStatus(i)} · Sisa {i.stock} {i.unit} · Minimum {i.minStock}</span></li>)}</ul>
  </section>;
}
