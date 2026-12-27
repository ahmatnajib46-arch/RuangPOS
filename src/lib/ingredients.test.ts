import { expect, it } from "vitest";
import { ingredientUsage, portionCost, profit, validIngredient, validRecipe, type Ingredient } from "./ingredients";
import { validateBackup, type Line, type Product, type Sale } from "./logic";
import { isLowStock, stockStatus } from "./stock";
import { defaults } from "./db";

const kopi: Ingredient = { id: "k", name: "Kopi", unit: "gram", buyPrice: 120000, buyQty: 1000, stock: 500, minStock: 100 };
const susu: Ingredient = { id: "s", name: "Susu", unit: "ml", buyPrice: 20000, buyQty: 950, stock: -20, minStock: 0 };
const recipe = [{ ingredientId: "k", qty: 18 }, { ingredientId: "s", qty: 100 }];
const line: Line = { productId: "p", name: "Kopi susu", emoji: "", price: 18000, qty: 2, recipe, cost: 4265 };
const sale: Sale = { id: "1", date: "2026-12-27T05:00:00Z", items: [line], subtotal: 36000, discount: 1000, tax: 3850, total: 38850, method: "Tunai", cash: 40000, voided: false };
const product: Product = { id: "p", name: "Kopi susu", category: "", price: 18000, stock: null, emoji: "", active: true, recipe };

it("rounds cost once per portion and leaves missing recipes uncosted", () => {
  expect(portionCost(recipe, [kopi, susu])).toBe(4265);
  expect(portionCost(recipe, [kopi])).toBeUndefined();
  expect(portionCost([], [kopi])).toBeUndefined();
  expect(portionCost(undefined, [kopi])).toBeUndefined();
});
it("sums ingredient usage across lines", () => {
  expect([...ingredientUsage([line, { ...line, qty: 1 }, { ...line, recipe: undefined }])]).toEqual([["k", 54], ["s", 300]]);
});
it("excludes tax from gross profit and counts items without a cost", () => {
  expect(profit([sale])).toEqual({ cost: 8530, grossProfit: 26470, uncosted: 0 });
  expect(profit([{ ...sale, items: [{ ...line, cost: undefined }] }])).toEqual({ cost: 0, grossProfit: 35000, uncosted: 2 });
});
it("treats negative ingredient stock as out of stock", () => {
  expect(stockStatus(susu)).toBe("Habis");
  expect(isLowStock({ ...kopi, stock: 100 })).toBe(true);
  expect(isLowStock(kopi)).toBe(false);
});
it("validates ingredients and recipes", () => {
  expect(validIngredient(susu)).toBe(true);
  for (const bad of [{ buyQty: 0 }, { buyPrice: -1 }, { stock: NaN }, { stock: 0.5 }, { minStock: -1 }, { name: " " }, { unit: "" }])
    expect(validIngredient({ ...kopi, ...bad })).toBe(false);
  for (const bad of [[{ ingredientId: "k", qty: 0 }], [recipe[0], recipe[0]], {}]) expect(validRecipe(bad)).toBe(false);
});
it("round-trips ingredients, recipes and costs and still accepts older backups", () => {
  const backup = { version: 1, products: [product], categories: [], sales: [sale], ingredients: [kopi, susu], settings: defaults };
  expect(validateBackup(JSON.parse(JSON.stringify(backup)))).toEqual(backup);
  const { ingredients: _ingredients, ...legacy } = backup; void _ingredients;
  expect(validateBackup(legacy)).toEqual(legacy);
  expect(() => validateBackup({ ...backup, ingredients: [{ ...kopi, buyQty: 0 }] })).toThrow("Bahan");
  expect(() => validateBackup({ ...backup, ingredients: [kopi, kopi] })).toThrow("duplikat");
  expect(() => validateBackup({ ...backup, products: [{ ...product, recipe: [{ ingredientId: "k", qty: -1 }] }] })).toThrow("Produk");
  expect(() => validateBackup({ ...backup, sales: [{ ...sale, items: [{ ...line, cost: -1 }] }] })).toThrow("Transaksi");
});
