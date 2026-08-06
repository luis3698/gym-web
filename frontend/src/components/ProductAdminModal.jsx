import { useState } from 'react';
import Modal from './Modal';
import ImageUploader from './ImageUploader';
import ConfirmModal from './ConfirmModal';
import api, { errorMessage } from '../api';

const emptyForm = { name: '', price: '', stock: '', category: '', image: null };

export default function ProductAdminModal({ products, onClose, onChanged }) {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);

  const addProduct = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/products', form);
      onChanged([...products, data.product]);
      setForm(emptyForm);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const updateProduct = async (id, patch) => {
    setError('');
    try {
      const { data } = await api.put(`/products/${id}`, patch);
      onChanged(products.map((p) => (p.id === id ? data.product : p)));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const removeProduct = async (id) => {
    setError('');
    await api.delete(`/products/${id}`);
    onChanged(products.filter((p) => p.id !== id));
  };

  return (
    <Modal title="Administrar catálogo de productos" onClose={onClose} width="max-w-2xl">
      <div className="space-y-4">
        <div className="max-h-80 space-y-2 overflow-y-auto">
          {products.map((p) => (
            <div key={p.id} className="flex items-center gap-2 rounded-md border p-2">
              <ImageUploader
                compact
                label="imagen"
                value={p.image}
                onChange={(v) => updateProduct(p.id, { image: v })}
              />
              <input
                defaultValue={p.name}
                onBlur={(e) => e.target.value !== p.name && updateProduct(p.id, { name: e.target.value })}
                className="input flex-1"
              />
              <input
                type="number"
                defaultValue={p.price}
                onBlur={(e) => Number(e.target.value) !== p.price && updateProduct(p.id, { price: e.target.value })}
                className="input w-28"
              />
              <input
                type="number"
                defaultValue={p.stock}
                onBlur={(e) => Number(e.target.value) !== p.stock && updateProduct(p.id, { stock: e.target.value })}
                className="input w-20"
                title="Stock"
              />
              <button type="button" onClick={() => setPendingDelete(p)} className="text-sm text-red-500 hover:underline">Eliminar</button>
            </div>
          ))}
        </div>

        <form onSubmit={addProduct} className="space-y-3 border-t pt-4">
          <ImageUploader label="imagen" defaultAspect={1} value={form.image} onChange={(v) => setForm((f) => ({ ...f, image: v }))} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <input required placeholder="Nombre" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="input col-span-2 sm:col-span-1" />
            <input required type="number" placeholder="Precio" value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} className="input" />
            <input type="number" placeholder="Stock" value={form.stock} onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))} className="input" />
            <input placeholder="Categoría" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className="input" />
          </div>
          <button disabled={busy} className="btn-primary w-full">{busy ? 'Agregando…' : '+ Agregar producto'}</button>
        </form>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>

      {pendingDelete && (
        <ConfirmModal
          title="Eliminar producto"
          message={`"${pendingDelete.name}" dejará de estar disponible en el catálogo. Las ventas ya registradas con este producto se conservan.`}
          confirmLabel="Eliminar del catálogo"
          onClose={() => setPendingDelete(null)}
          onConfirm={() => removeProduct(pendingDelete.id)}
        />
      )}
    </Modal>
  );
}
