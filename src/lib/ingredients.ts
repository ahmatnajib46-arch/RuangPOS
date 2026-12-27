import type { Line, Sale } from "./logic";

export interface Ingredient {
  id: string;
  name: string;
  unit: string;
  buyPrice: number;
  buyQty: number;
  stock: number;
  minStock: number;
}
export interface RecipeItem {
  ingredientId: string;
  qty: number;
}
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object";
const text = (value: unknown, max: number) => typeof value === "string" && value.trim().length > 0 && value.length <= max;
const whole = (value: unknown, min: number) => Number.isSafeInteger(value) && (value as number) >= min;
export function validIngredient(value: unknown): value is Ingredient {
  // Stock may be negative: recipes are estimates, so sales never stop for ingredients.
  return record(value) && typeof value.id === "string" && text(value.name, 60) && text(value.unit, 20) &&
    whole(value.buyPrice, 0) && whole(value.buyQty, 1) && Number.isSafeInteger(value.stock) && whole(value.minStock, 0);
}
export function validRecipe(value: unknown): value is RecipeItem[] {
  return Array.isArray(value) &&
    value.every(r => record(r) && typeof r.ingredientId === "string" && r.ingredientId.length > 0 && whole(r.qty, 1)) &&
    new Set(value.map(r => r.ingredientId)).size === value.length;
}
export function portionCost(recipe: RecipeItem[] | undefined, ingredients: Ingredient[]) {
  if (!recipe?.length) return undefined;
  let cost = 0;
  for (const r of recipe) {
    const ingredient = ingredients.find(i => i.id === r.ingredientId);
    if (!ingredient) return undefined;
    cost += (ingredient.buyPrice * r.qty) / ingredient.buyQty;
  }
  return Math.round(cost);
}
export function ingredientUsage(items: Line[]) {
  const usage = new Map<string, number>();
  for (const item of items)
    for (const r of item.recipe ?? [])
      usage.set(r.ingredientId, (usage.get(r.ingredientId) ?? 0) + r.qty * item.qty);
  return usage;
}
export function profit(sales: Sale[]) {
  const items = sales.flatMap(s => s.items);
  const cost = items.reduce((n, i) => n + (i.cost ?? 0) * i.qty, 0);
  return {
    cost,
    grossProfit: sales.reduce((n, s) => n + s.subtotal - s.discount, 0) - cost,
    uncosted: items.reduce((n, i) => n + (i.cost === undefined ? i.qty : 0), 0),
  };
}
