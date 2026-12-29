import { useNavigate } from "react-router";

export function Empty() {
  const navigate = useNavigate();
  return (
    <div className="empty panel">
      <span className="empty-icon">🌱</span>
      <h2>Usaha besar dimulai dari sini.</h2>
      <p>
        Tambahkan produk pertama Anda untuk mulai berjualan.
      </p>
      <div className="actions">
        <button className="primary" onClick={() => navigate("/produk")}>
          Tambah produk
        </button>
      </div>
    </div>
  );
}
