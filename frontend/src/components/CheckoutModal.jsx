import { useState } from 'react';
import Modal from './Modal';
import api, { errorMessage } from '../api';
import { PAYMENT_METHODS } from '../constants';
import { useAuth } from '../AuthContext';
import { downloadReceiptPdf } from '../receiptPdf';

const currency = (n) => `$${Number(n || 0).toLocaleString('es-CO')}`;
const receiptNumber = (id) => `V-${String(id).padStart(6, '0')}`;
const fmtDateTime = (d) =>
  new Date(d).toLocaleString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function CheckoutModal({ cart, onClose, onSold }) {
  const { user } = useAuth();
  const [buyerDocument, setBuyerDocument] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('EFECTIVO');
  const [lookupMsg, setLookupMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState(null);

  const total = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);

  const lookupBuyer = async () => {
    setLookupMsg('');
    if (!buyerDocument.trim()) return;
    try {
      const { data } = await api.get('/sales/lookup-buyer', { params: { document: buyerDocument.trim() } });
      if (data.client) {
        setBuyerName(`${data.client.firstName} ${data.client.lastName}`);
        setBuyerPhone(data.client.phone || '');
        setLookupMsg('Cliente encontrado, datos autocompletados.');
      } else {
        setLookupMsg('No se encontró un cliente registrado con ese documento; diligencie los datos manualmente.');
      }
    } catch (err) {
      // Sin este catch, un fallo de red dejaba la promesa sin manejar y el usuario sin
      // ninguna señal de que la búsqueda no llegó a ejecutarse.
      setLookupMsg(errorMessage(err, 'No fue posible consultar el comprador.'));
    }
  };

  const confirm = async () => {
    if (!buyerDocument.trim() || !buyerName.trim()) {
      setError('El número de identidad y nombre del comprador son obligatorios.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/sales', {
        items: cart.map((i) => ({ productId: i.id, quantity: i.quantity })),
        buyerDocument: buyerDocument.trim(),
        buyerName: buyerName.trim(),
        buyerPhone: buyerPhone.trim(),
        paymentMethod,
      });
      setReceipt(data.sale);
      onSold();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (receipt) {
    const downloadPdf = () => {
      downloadReceiptPdf({
        fileName: `${receiptNumber(receipt.id)}.pdf`,
        docTitle: 'Recibo de venta',
        receiptNumber: receiptNumber(receipt.id),
        dateLabel: fmtDateTime(receipt.createdAt),
        infoLines: [
          `Comprador: ${receipt.buyerName} — ${receipt.buyerDocument}`,
          `Vendedor: ${receipt.seller.firstName} ${receipt.seller.lastName}`,
        ],
        items: receipt.items.map((it) => ({
          label: it.product.name,
          qty: String(it.quantity),
          unitPrice: currency(it.unitPrice),
          amount: currency(it.unitPrice * it.quantity),
        })),
        totals: [
          { label: 'Subtotal', amount: currency(receipt.total) },
          { label: 'Impuestos', amount: currency(0) },
          { label: 'Total pagado', amount: currency(receipt.total), bold: true },
        ],
        footerLines: [`Método de pago: ${PAYMENT_METHODS[receipt.paymentMethod]}`],
      });
    };

    return (
      <Modal title="Recibo de venta" onClose={onClose} width="max-w-md">
        <div className="space-y-3 text-sm">
          <p className="text-center font-semibold text-emerald-600">✅ Venta finalizada</p>
          <div id="print-area" className="rounded-md border border-dashed p-4">
            <p className="mb-2 text-center font-bold text-slate-800">GymManager Pro — Recibo de venta</p>
            <p className="text-xs text-slate-400">N.º de recibo: {receiptNumber(receipt.id)}</p>
            <p className="text-xs text-slate-400">Fecha: {fmtDateTime(receipt.createdAt)}</p>
            <div className="my-2 border-t" />
            <p className="font-semibold text-slate-800">Comprador: {receipt.buyerName} — {receipt.buyerDocument}</p>
            <p className="text-slate-500">Vendedor: {receipt.seller.firstName} {receipt.seller.lastName}</p>
            <div className="my-2 border-t" />
            {receipt.items.map((it) => (
              <div key={it.id} className="flex justify-between">
                <span>{it.product.name} x{it.quantity} ({currency(it.unitPrice)} c/u)</span>
                <span>{currency(it.unitPrice * it.quantity)}</span>
              </div>
            ))}
            <div className="my-2 border-t" />
            <div className="flex justify-between"><span>Subtotal</span><span>{currency(receipt.total)}</span></div>
            <div className="flex justify-between text-slate-500"><span>Impuestos</span><span>{currency(0)}</span></div>
            <div className="flex justify-between font-bold"><span>Total pagado</span><span>{currency(receipt.total)}</span></div>
            <p className="mt-2 text-xs text-slate-400">Método de pago: {PAYMENT_METHODS[receipt.paymentMethod]}</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => window.print()} className="btn-secondary">🖨️ Imprimir</button>
            <button onClick={downloadPdf} className="btn-secondary">📄 Descargar PDF</button>
          </div>
          <button onClick={onClose} className="btn-primary w-full">Cerrar</button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Liquidar compra" onClose={onClose} width="max-w-md">
      <div className="space-y-4">
        <div className="rounded-md bg-slate-50 p-3 text-sm">
          <p className="text-slate-500">Vendedor</p>
          <p className="font-semibold text-slate-800">{user.firstName} {user.lastName}</p>
        </div>

        <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
          Número de identidad del comprador *
          <div className="flex gap-2">
            <input value={buyerDocument} onChange={(e) => setBuyerDocument(e.target.value)} onBlur={lookupBuyer} className="input" />
            <button type="button" onClick={lookupBuyer} className="btn-secondary whitespace-nowrap">Buscar</button>
          </div>
        </label>
        {lookupMsg && <p className="text-xs text-slate-500">{lookupMsg}</p>}
        <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
          Nombre *
          <input value={buyerName} onChange={(e) => setBuyerName(e.target.value)} className="input" />
        </label>
        <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
          Teléfono
          <input value={buyerPhone} onChange={(e) => setBuyerPhone(e.target.value)} className="input" />
        </label>
        <label className="flex flex-col gap-1 text-left text-sm text-slate-600">
          Método de pago
          <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="input">
            {Object.entries(PAYMENT_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>

        <div className="border-t pt-3 text-right text-lg font-bold text-slate-800">Total: {currency(total)}</div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button onClick={confirm} disabled={busy} className="btn-primary w-full">{busy ? 'Procesando…' : 'Confirmar compra'}</button>
      </div>
    </Modal>
  );
}
