import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useData } from "../hooks/useData";
import { db } from "../lib/db";
import { rupiah } from "../lib/logic";
import { validIngredient, type Ingredient } from "../lib/ingredients";
import { productChanges } from "../lib/product";
import { stockStatus } from "../lib/stock";
import { Modal } from "./Modal";

export function IngredientsPanel() {
  const { ingredients, products } = useData();
  const [edit, setEdit] = useState<Ingredient | null>(null);
  const [originalStock, setOriginalStock] = useState(0);
  const [error, setError] = useState("");
  const open = (ingredient: Ingredient) => { setError(""); setOriginalStock(ingredient.stock); setEdit(ingredient); };
  const number = (key: "buyPrice" | "buyQty" | "stock" | "minStock", label: string, min?: number) =>
    edit && <label>{label}<input required type="number" min={min} step="1" value={Number.isNaN(edit[key]) ? "" : edit[key]} onChange={e => setEdit({ ...edit, [key]: e.target.valueAsNumber })} /></label>;
  return <section className="panel stock-report" aria-labelledby="ingredients-title">
    <div className="section-heading">
      <h2 id="ingredients-title">Bahan baku <span className="subtle">({ingredients.length})</span></h2>
      <button onClick={() => open({ id: crypto.randomUUID(), name: "", unit: "gram", buyPrice: 0, buyQty: 1, stock: 0, minStock: 0 })}><Plus size={17} /> Tambah bahan</button>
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
        {number("buyPrice", "Harga beli (Rp)", 0)}
        {number("buyQty", `Isi per pembelian (${edit.unit || "satuan"})`, 1)}
        {number("stock", `Stok saat ini (${edit.unit || "satuan"})`)}
        {number("minStock", `Stok minimum (${edit.unit || "satuan"})`, 0)}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary">Simpan bahan</button>
      </form>
    </Modal>}
  </section>;
}
