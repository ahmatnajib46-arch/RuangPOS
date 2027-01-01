import { Plus } from "lucide-react";
import { rupiah, type Product } from "../lib/logic";
import { ProductImage } from "./ProductImage";
import { isLowStock } from "../lib/stock";
export function ProductCard({
  product: p,
  add,
}: {
  product: Product;
  add: (product: Product) => void;
}) {
  return (
    <article className="product-card" onClick={() => { if (p.stock !== 0) add(p); }}>
      <div className="product-visual">
        <ProductImage photo={p.photo} emoji={p.emoji} name={p.name} />
        {p.stock === 0 && <span className="sold-out">Habis</span>}
        {p.stock !== null && p.stock > 0 && <span className={"stock-badge" + (isLowStock(p) ? " low" : "")}>Sisa {p.stock}</span>}
      </div>
      <div className="product-details">
        <h3>{p.name}</h3>
        {p.description && <p>{p.description}</p>}
        <div className="product-price">
          <strong>{rupiah(p.price)}</strong>
          <button
            className="add-product"
            aria-label={`Tambah ${p.name} ke keranjang`}
            onClick={e => { e.stopPropagation(); add(p); }}
            disabled={p.stock === 0}
          >
            <Plus size={20} />
          </button>
        </div>
      </div>
    </article>
  );
}
