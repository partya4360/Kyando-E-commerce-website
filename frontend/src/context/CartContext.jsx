import { createContext, useMemo, useState } from 'react';

export const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('kyandoCart') || '[]');
    } catch {
      return [];
    }
  });

  const save = (nextItems) => {
    setItems(nextItems);
    localStorage.setItem('kyandoCart', JSON.stringify(nextItems));
  };

  const value = useMemo(() => ({
    items,
    add(product) {
      const existing = items.find((item) => item.productId === product._id);
      save(existing
        ? items.map((item) => item.productId === product._id ? { ...item, qty: item.qty + 1 } : item)
        : [...items, {
          productId: product._id,
          name: product.name,
          price: Number(product.price),
          imageUrl: product.imageUrl,
          qty: 1
        }]);
    },
    setQuantity(productId, qty) {
      save(qty > 0
        ? items.map((item) => item.productId === productId ? { ...item, qty } : item)
        : items.filter((item) => item.productId !== productId));
    },
    remove(productId) {
      save(items.filter((item) => item.productId !== productId));
    },
    clear() {
      save([]);
    }
  }), [items]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
