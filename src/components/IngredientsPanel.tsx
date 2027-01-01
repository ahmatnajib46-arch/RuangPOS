import { useState } from "react";
import { Link } from "react-router";
import { Plus, Trash2 } from "lucide-react";
import { useData } from "../hooks/useData";
import { db } from "../lib/db";
import { rupiah } from "../lib/logic";
import { portionCost, validIngredient, type Ingredient } from "../lib/ingredients";
import { productChanges } from "../lib/product";
import { stockStatus } from "../lib/stock";
import { Modal } from "./Modal";
import { MoneyInput } from "./MoneyInput";

export function IngredientsPanel() {
  const { ingredients, products } = useData();
  const [edit, setEdit] = useState<Ingredient | null>(null);
  const [originalStock, setOriginalStock] = useState(0);
  const [error, setError] = useState("");
  const open = (ingredient: Ingredient) => { setError(""); setOriginalStock(ingredient.stock); setEdit(ingredient); };
  // MoneyInput, bukan type="number": "1.000" gram harus terbaca 1000, bukan 1.
  const number = (key: "buyPrice" | "buyQty" | "stock" | "minStock", label: string, signed = false) =>
    edit && <label>{label}<MoneyInput required signed={signed} value={Number.isNaN(edit[key]) ? "" : edit[key]} onChange={v => setEdit({ ...edit, [key]: v === "" ? NaN : Number(v) })} /></label>;
  return <section className="panel stock-report" aria-labelledby="ingredients-title">
    <div className="section-heading">
      <h2 id="ingredients-title">Hitung HPP · Bahan baku <span className="subtle">({ingredients.length})</span></h2>
      <button onClick={() => open({ id: crypto.randomUUID(), name: "", unit: "gram", buyPrice: NaN, buyQty: NaN, stock: NaN, minStock: 0 })}><Plus size={17} /> Tambah bahan</button>
    </div>
    <p className="notice">Stok berkurang otomatis sesuai resep. Stok minus berarti pemakaian melebihi catatan; hitung ulang lalu perbarui.</p>
    <div className="table-wrap"><table><thead><tr><th>Bahan</th><th>Harga beli</th><th>Stok</th><th>Minimum</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{ingredients.map(i => <tr key={i.id}>
      <td><strong>{i.name}</strong></td>
      <td>{rupiah(i.buyPrice)} / {i.buyQty} {i.unit}</td>
      <td>{i.stock} {i.unit}</td>
      <td>{i.minStock}</td>
      <td><span className={`status stock-status-${stockStatus(i)}`}>{stockStatus(i)}</span></td>
      <td><button aria-label={"Edit bahan " + i.name} onClick={() => open(i)}>Edit</button>{" "}<button aria-label={"Hapus bahan " + i.name} onClick={() => {
        const used = products.filter(p => p.recipe?.some(r => r.ingredientId === i.id));
        if (used.length) alert(`Bahan masih dipakai di resep: ${used.map(p => p.name).join(", ")}.`);
        else if (confirm(`Hapus bahan ${i.name}?`)) void db.ingredients.delete(i.id);
      }}><Trash2 size={15} /></button></td>
    </tr>)}</tbody></table></div>
    {!ingredients.length && <p className="no-data">Belum ada bahan. Tambahkan bahan untuk menghitung HPP.</p>}
    {!!ingredients.length && !!products.length && <>
      <h3>HPP per menu</h3>
      <p className="notice">Takaran tiap menu diisi di <Link to="/produk">Produk</Link>, lewat tombol Edit.</p>
      <div className="table-wrap"><table><thead><tr><th>Menu</th><th>Harga jual</th><th>HPP</th><th>Untung per porsi</th></tr></thead><tbody>{products.map(p => {
        const cost = portionCost(p.recipe, ingredients);
        return <tr key={p.id}><td>{p.name}</td><td>{rupiah(p.price)}</td><td>{cost === undefined ? "Belum ada resep" : rupiah(cost)}</td>
          <td>{cost === undefined ? "—" : rupiah(p.price - cost) + (p.price ? ` (${Math.round(((p.price - cost) / p.price) * 100)}%)` : "")}</td></tr>;
      })}</tbody></table></div>
    </>}
    {edit && <Modal title={ingredients.some(i => i.id === edit.id) ? "Edit bahan" : "Tambah bahan"} close={() => setEdit(null)}>
      <form className="form-grid" onSubmit={async e => {
        e.preventDefault();
        const ingredient = { ...edit, name: edit.name.trim(), unit: edit.unit.trim() };
        if (!validIngredient(ingredient)) { setError("Isi nama, satuan, dan angka bulat yang benar."); return; }
        if (ingredients.some(i => i.id === edit.id)) await db.ingredients.update(edit.id, productChanges(originalStock, ingredient));
        else await db.ingredients.add(ingredient);
        setEdit(null);
      }}>
        <label>Nama bahan<input required maxLength={60} value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} /></label>
        <label>Satuan terkecil (gram, ml, pcs)<input required maxLength={20} value={edit.unit} onChange={e => setEdit({ ...edit, unit: e.target.value })} /></label>
        {number("buyPrice", "Harga beli (Rp)")}
        {number("buyQty", `Isi per pembelian (${edit.unit || "satuan"})`)}
        {number("stock", `Stok saat ini (${edit.unit || "satuan"})`, true)}
        {number("minStock", `Stok minimum (${edit.unit || "satuan"})`)}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary">Simpan bahan</button>
      </form>
    </Modal>}
  </section>;
}
