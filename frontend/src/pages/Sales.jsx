import { useEffect, useState } from 'react';
import api, { errorMessage } from '../api';
import { useAuth } from '../AuthContext';
import CheckoutModal from '../components/CheckoutModal';
import ProductAdminModal from '../components/ProductAdminModal';
import SalesHistoryModal from '../components/SalesHistoryModal';

const currency = (n) => `$${Number(n || 0).toLocaleString('es-CO')}`;

export default function Sales() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [showCheckout, setShowCheckout] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async () => {
    setError('');
    try {
      const { data } = await api.get('/products');
      setProducts(data.products);
      // El carrito guarda el stock del momento en que se agregó cada producto. Tras
      // recargar el catálogo (p. ej. después de una venta) hay que sincronizarlo, o los
      // topes de cantidad quedarían calculados sobre un stock que ya no existe.
      setCart((list) =>
        list
          .map((item) => {
            const fresh = data.products.find((p) => p.id === item.id);
            if (!fresh) return null;
            return { ...item, price: fresh.price, stock: fresh.stock, quantity: Math.min(item.quantity, fresh.stock) };
          })
          .filter((item) => item && item.quantity > 0)
      );
    } catch (err) {
      setError(errorMessage(err, 'No fue posible cargar el catálogo de productos.'));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const addToCart = (product) => {
    setCart((list) => {
      const existing = list.find((i) => i.id === product.id);
      const currentQty = existing ? existing.quantity : 0;
      // Antes esto no hacía nada en silencio y parecía que el botón estaba roto.
      if (currentQty + 1 > product.stock) {
        setNotice(`Solo quedan ${product.stock} unidad(es) de "${product.name}" en stock.`);
        return list;
      }
      setNotice('');
      if (existing) {
        return list.map((i) => (i.id === product.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...list, { id: product.id, name: product.name, price: product.price, stock: product.stock, quantity: 1 }];
    });
  };

  const changeQty = (id, delta) => {
    setNotice('');
    setCart((list) =>
      list
        .map((i) => (i.id === id ? { ...i, quantity: Math.min(i.stock, Math.max(1, i.quantity + delta)) } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const removeFromCart = (id) => setCart((list) => list.filter((i) => i.id !== id));

  const total = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-800">Venta de productos</h1>
        <div className="flex gap-2">
          <button onClick={() => setShowHistory(true)} className="btn-secondary">Historial de ventas</button>
          {user.role === 'ADMIN' && (
            <button onClick={() => setShowAdmin(true)} className="btn-secondary">Administrar catálogo</button>
          )}
        </div>
      </div>

      {error && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {notice && <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">{notice}</p>}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-2">
          {products.map((p) => (
            <button
              key={p.id}
              onClick={() => addToCart(p)}
              disabled={p.stock <= 0}
              className="card flex flex-col items-center gap-1 text-center transition hover:shadow-md disabled:opacity-40"
            >
              {p.image ? (
                <img src={p.image} alt="" className="h-16 w-16 rounded-md object-cover" />
              ) : (
                <div className="text-3xl">🛍️</div>
              )}
              <p className="text-sm font-semibold text-slate-800">{p.name}</p>
              <p className="text-xs text-slate-500">{p.category}</p>
              <p className="text-sm font-bold text-indigo-600">{currency(p.price)}</p>
              <p className="text-xs text-slate-400">{p.stock > 0 ? `Stock: ${p.stock}` : 'Agotado'}</p>
            </button>
          ))}
          {products.length === 0 && <p className="col-span-full text-sm text-slate-500">No hay productos en el catálogo.</p>}
        </div>

        <div className="card flex flex-col">
          <h2 className="mb-3 text-sm font-semibold text-slate-700">Carrito</h2>
          <div className="flex-1 space-y-2 overflow-y-auto">
            {cart.map((i) => (
              <div key={i.id} className="flex items-center justify-between gap-2 text-sm">
                <div className="flex-1">
                  <p className="font-medium text-slate-800">{i.name}</p>
                  <p className="text-xs text-slate-500">{currency(i.price)} c/u</p>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => changeQty(i.id, -1)} className="h-6 w-6 rounded bg-slate-100 text-slate-600 hover:bg-slate-200">-</button>
                  <span className="w-6 text-center">{i.quantity}</span>
                  <button onClick={() => changeQty(i.id, 1)} className="h-6 w-6 rounded bg-slate-100 text-slate-600 hover:bg-slate-200">+</button>
                </div>
                <button onClick={() => removeFromCart(i.id)} className="text-xs text-red-500 hover:underline">✕</button>
              </div>
            ))}
            {cart.length === 0 && <p className="text-sm text-slate-400">El carrito está vacío.</p>}
          </div>
          <div className="mt-3 border-t pt-3">
            <div className="flex justify-between text-base font-bold text-slate-800">
              <span>Total</span>
              <span>{currency(total)}</span>
            </div>
            <button
              onClick={() => setShowCheckout(true)}
              disabled={cart.length === 0}
              className="btn-primary mt-3 w-full disabled:opacity-40"
            >
              Liquidar compra
            </button>
          </div>
        </div>
      </div>

      {showCheckout && (
        <CheckoutModal
          cart={cart}
          onClose={() => setShowCheckout(false)}
          onSold={() => {
            setCart([]);
            load();
          }}
        />
      )}
      {showAdmin && (
        <ProductAdminModal
          products={products}
          // Al cerrar se recarga el catálogo para resincronizar el carrito: los precios y
          // topes de stock que guarda cada línea quedaban con los valores previos a la
          // edición, y se habría cobrado el precio antiguo.
          onClose={() => {
            setShowAdmin(false);
            load();
          }}
          onChanged={setProducts}
        />
      )}
      {showHistory && <SalesHistoryModal onClose={() => setShowHistory(false)} />}
    </div>
  );
}
