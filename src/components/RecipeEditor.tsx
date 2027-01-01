import { rupiah } from "../lib/logic";
import { MoneyInput } from "./MoneyInput";
import { portionCost, type Ingredient, type RecipeItem } from "../lib/ingredients";

export function RecipeEditor({ recipe, ingredients, change }: { recipe: RecipeItem[]; ingredients: Ingredient[]; change: (recipe: RecipeItem[]) => void }) {
  const update = (index: number, patch: Partial<RecipeItem>) => change(recipe.map((r, i) => i === index ? { ...r, ...patch } : r));
  const unused = ingredients.find(i => !recipe.some(r => r.ingredientId === i.id));
  const cost = portionCost(recipe, ingredients);
  return <section className="option-editor">
    <h3>Resep per porsi</h3>
    <p className="notice">{ingredients.length ? "Berlaku sama untuk semua varian. Perubahan tidak mengubah transaksi lama." : "Tambahkan bahan di Pengaturan, bagian Hitung HPP, terlebih dahulu."}</p>
    {recipe.map((r, index) => <div className="option-row" key={index}>
      <label>Bahan<select required value={r.ingredientId} onChange={e => update(index, { ingredientId: e.target.value })}>
        {!ingredients.some(i => i.id === r.ingredientId) && <option value={r.ingredientId}>Bahan terhapus</option>}
        {ingredients.map(i => <option key={i.id} value={i.id} disabled={i.id !== r.ingredientId && recipe.some(x => x.ingredientId === i.id)}>{i.name}</option>)}
      </select></label>
      <label>Takaran ({ingredients.find(i => i.id === r.ingredientId)?.unit ?? "satuan"})<MoneyInput required value={r.qty || ""} onChange={v => update(index, { qty: Number(v) })} /></label>
      <div className="actions"><button type="button" aria-label={`Hapus bahan ${index + 1} dari resep`} onClick={() => change(recipe.filter((_, i) => i !== index))}>Hapus</button></div>
    </div>)}
    <button type="button" disabled={!unused} onClick={() => unused && change([...recipe, { ingredientId: unused.id, qty: 0 }])}>Tambah bahan ke resep</button>
    <p>HPP per porsi: <b>{cost === undefined ? "—" : rupiah(cost)}</b></p>
  </section>;
}
