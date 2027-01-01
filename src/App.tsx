import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { Routes, Route, Navigate, useLocation, useNavigate } from "react-router";
import { DataProvider, useData } from "./hooks/useData";
import { useInactivityLock } from "./hooks/useInactivityLock";
import { Beranda } from "./pages/Beranda";
import { Navigation } from "./components/Navigation";
import { Topbar } from "./components/Topbar";
import { Dashboard } from "./pages/Dashboard";
import { Kasir } from "./pages/Kasir";
import { Produk } from "./pages/Produk";
import { Transaksi } from "./pages/Transaksi";
import { Pengaturan } from "./pages/Pengaturan";
import { storageInfo } from "./lib/storage";
import { usePersisted } from "./hooks/usePersisted";
import type { Line } from "./lib/logic";
import { startSync, syncConfig } from "./lib/sync";
import { Pantau } from "./pages/Pantau";

export default function App() {
  const { pathname } = useLocation();
  // /pantau dibuka di HP pemilik: tanpa PIN kasir dan tanpa data lokal.
  if (pathname === "/pantau" && syncConfig()) return <Pantau />;
  return <Till />;
}
function Till() {
  useEffect(() => startSync(), []);
  return <DataProvider><GuardedApp /></DataProvider>;
}
function GuardedApp() {
  const { settings } = useData();
  const [unlocked, setUnlocked] = useState(false);
  const hasPin = !!settings.pin;
  const draft = {
    cart: usePersisted<Line[]>("ruangpos-cart", []),
    discount: usePersisted("ruangpos-discount", 0),
    customerName: usePersisted("ruangpos-customer", ""),
    tableNumber: usePersisted("ruangpos-table", ""),
  };
  const [, setCart] = draft.cart;
  const [, setDiscount] = draft.discount;
  const [, setCustomerName] = draft.customerName;
  const [, setTableNumber] = draft.tableNumber;
  useEffect(() => {
    if (hasPin) return;
    setCart([]); setDiscount(0); setCustomerName(""); setTableNumber("");
  }, [hasPin, setCart, setDiscount, setCustomerName, setTableNumber]);
  // Diskon, nama, dan meja pesanan yang dikosongkan tidak boleh ikut ke pelanggan berikutnya.
  const emptyCart = !draft.cart[0].length;
  useEffect(() => { if (emptyCart) { setDiscount(0); setCustomerName(""); setTableNumber(""); } }, [emptyCart, setDiscount, setCustomerName, setTableNumber]);
  useEffect(() => { if (unlocked && hasPin) void storageInfo(true); }, [unlocked, hasPin]);
  const navigate = useNavigate();
  const location = useLocation();
  const lock = useCallback(() => { setUnlocked(false); navigate("/", { replace: true }); }, [navigate]);
  useInactivityLock(unlocked, lock);
  useLayoutEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: "instant" }); }, [location.pathname, unlocked]);
  if (!unlocked || !settings.pin) return <Beranda unlock={() => { setUnlocked(true); navigate("/", { replace: true }); }} />;
  return (
    <div className="app">
      <div className="shell">
        <Topbar lock={lock} />
        <main>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/kasir" element={<Kasir draft={draft} />} />
            <Route path="/produk" element={<Produk />} />
            <Route path="/transaksi" element={<Transaksi />} />
            <Route path="/pengaturan" element={<Pengaturan />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <footer className="app-footer">
          <span>© 2026 RuangPOS</span>
          <span>Melangkah. Singgah. Kembali.</span>
          {!syncConfig() && <span>Data Anda tetap di perangkat ini.</span>}
        </footer>
      </div>
      <Navigation mobile />
    </div>
  );
}
