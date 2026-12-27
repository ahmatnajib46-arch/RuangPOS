export function productChanges<T extends { id: string; stock: number | null }>(originalStock: number | null, product: T) {
  const { id: _id, stock, ...fields } = product;
  void _id;
  return stock === originalStock ? fields : { ...fields, stock };
}
