import { useEffect, useState } from 'react';
import Modal from './Modal';
import api, { errorMessage } from '../api';
import { PAYMENT_METHODS } from '../constants';

const currency = (n) => `$${Number(n || 0).toLocaleString('es-CO')}`;
const fmtDateTime = (d) =>
  new Date(d).toLocaleString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function SalesHistoryModal({ onClose }) {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/sales')
      .then(({ data }) => setSales(data.sales))
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const totalVentas = sales.reduce((sum, s) => sum + s.total, 0);

  return (
    <Modal title="Historial de ventas" onClose={onClose} width="max-w-4xl">
      {loading && <p className="text-sm text-slate-500">Cargando…</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!loading && !error && (
        <>
          <div className="mb-3 flex items-center justify-between text-sm text-slate-600">
            <span>{sales.length} venta(s) registrada(s)</span>
            <span className="font-semibold text-slate-800">Total: {currency(totalVentas)}</span>
          </div>
          <div className="max-h-[60vh] overflow-auto rounded-md border">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-slate-100 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Fecha</th>
                  <th className="px-3 py-2">Comprador</th>
                  <th className="px-3 py-2">Productos</th>
                  <th className="px-3 py-2">Vendedor</th>
                  <th className="px-3 py-2">Pago</th>
                  <th className="px-3 py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {sales.map((s) => (
                  <tr key={s.id}>
                    <td className="whitespace-nowrap px-3 py-2 text-slate-500">{fmtDateTime(s.createdAt)}</td>
                    <td className="px-3 py-2">
                      <p className="font-medium text-slate-800">{s.buyerName}</p>
                      <p className="text-xs text-slate-500">{s.buyerDocument}</p>
                    </td>
                    <td className="px-3 py-2 text-slate-600">
                      {s.items.map((it) => `${it.product.name} x${it.quantity}`).join(', ')}
                    </td>
                    <td className="px-3 py-2 text-slate-600">{s.seller.firstName} {s.seller.lastName}</td>
                    <td className="px-3 py-2 text-slate-600">{PAYMENT_METHODS[s.paymentMethod] || s.paymentMethod}</td>
                    <td className="px-3 py-2 text-right font-semibold text-slate-800">{currency(s.total)}</td>
                  </tr>
                ))}
                {sales.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-slate-400">No hay ventas registradas todavía.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Modal>
  );
}
