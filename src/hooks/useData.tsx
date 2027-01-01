import { createContext, useContext, type ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, defaults } from "../lib/db";

// Dari database urutannya acak (kuncinya UUID), jadi diurutkan menurut nama.
const byName = <T extends { name: string }>(list: T[]) => list.sort((a, b) => a.name.localeCompare(b.name, "id-ID"));
async function loadData() {
  return db.transaction("r", db.tables, async () => ({
    products: byName(await db.products.toArray()),
    categories: byName(await db.categories.toArray()),
    // Dibalik di memori: reverse() milik Dexie membaca baris demi baris.
    sales: (await db.sales.orderBy("date").toArray()).reverse(),
    shifts: (await db.shifts.orderBy("openedAt").toArray()).reverse(),
    ingredients: byName(await db.ingredients.toArray()),
    settings: (await db.settings.get("store")) ?? defaults,
  }));
}
const DataContext = createContext<Awaited<ReturnType<typeof loadData>> | null>(
  null,
);
export function DataProvider({ children }: { children: ReactNode }) {
  const data = useLiveQuery(loadData);
  if (!data)
    return (
      <div
        className="loading-screen"
        role="status"
        aria-label="Memuat data usaha"
      >
        <div className="skeleton" />
        <div className="skeleton" />
        <p>Menyiapkan ruang usaha Anda…</p>
      </div>
    );
  return <DataContext.Provider value={data}>{children}</DataContext.Provider>;
}
export function useData() {
  const data = useContext(DataContext);
  if (!data) throw new Error("Data usaha belum tersedia.");
  return data;
}
