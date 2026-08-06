import { useEffect, useMemo, useState } from 'react';
import Modal from './Modal';
import api, { errorMessage } from '../api';
import { DURATIONS, PAYMENT_METHODS } from '../constants';
import { downloadReceiptPdf } from '../receiptPdf';

function dateToIso(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function todayIso() {
  return dateToIso(new Date());
}

// "YYYY-MM-DD" se interpreta como fecha local (no UTC) para que la vigencia calculada
// coincida con el día seleccionado en el calendario, sin desfases por huso horario.
function parseIsoLocal(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function addDaysIso(iso, days) {
  const d = parseIsoLocal(iso);
  d.setDate(d.getDate() + days);
  return d;
}

// Debe calcular exactamente lo mismo que addMonths en backend/src/utils.js, o la
// vigencia mostrada al liquidar ("Vence: …") no coincidiría con la guardada. setMonth
// desborda cuando el día no existe en el mes destino (31 de enero + 1 mes -> 3 de
// marzo), así que se recorta al último día de ese mes.
function addMonthsIso(iso, months) {
  const d = parseIsoLocal(iso);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const lastDayOfTargetMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDayOfTargetMonth));
  return d;
}

const fmt = (d) => new Date(d).toLocaleDateString('es-CO', { day: '2-digit', month: 'long', year: 'numeric' });
const currency = (n) => `$${Number(n || 0).toLocaleString('es-CO')}`;
const receiptNumber = (id) => `I-${String(id).padStart(6, '0')}`;

export default function MembershipModal({ client, onClose, onPaid }) {
  const [tariffs, setTariffs] = useState(null);
  const [duration, setDuration] = useState('DAY_1');
  const [months, setMonths] = useState(1);
  const [startDate, setStartDate] = useState(todayIso());
  const [selectedServices, setSelectedServices] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('EFECTIVO');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState(null);

  // También las inscripciones VENCIDAS deben poder cancelarse. Mientras exista el
  // registro de Membership, la integridad referencial impide eliminar al cliente desde
  // "Registro de usuarios"; si solo se ofrecía cancelar la vigente, un cliente cuya
  // inscripción ya había vencido quedaba imposible de borrar desde la interfaz.
  const [existingMembership, setExistingMembership] = useState(client.currentMembership || null);
  const isExpiredMembership = client.membershipStatus === 'expired';
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  const [tariffsError, setTariffsError] = useState('');

  useEffect(() => {
    let cancelled = false;
    api
      .get('/tariffs')
      .then(({ data }) => !cancelled && setTariffs(data))
      .catch((err) => !cancelled && setTariffsError(errorMessage(err, 'No fue posible cargar las tarifas.')));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (client.currentMembership && client.membershipStatus === 'active') {
      // La renovación arranca donde termina la inscripción vigente. Se convierte con
      // dateToIso (fecha local) y no con toISOString(), que pasa por UTC y adelantaba o
      // atrasaba un día la fecha según el huso horario del equipo.
      setStartDate(dateToIso(new Date(client.currentMembership.endDate)));
    }
  }, [client]);

  const cancelMembership = async () => {
    setCancelling(true);
    setCancelError('');
    try {
      await api.delete(`/memberships/${existingMembership.id}`);
      setExistingMembership(null);
      setConfirmingCancel(false);
      setStartDate(todayIso());
      onPaid();
    } catch (err) {
      setCancelError(errorMessage(err));
    } finally {
      setCancelling(false);
    }
  };

  const basePrice = useMemo(() => {
    if (!tariffs) return 0;
    const t = tariffs.inscriptionTariffs.find((x) => x.duration === duration);
    let price = t ? t.price : 0;
    if (duration === 'MONTH' && months > 1) price += tariffs.extraMonthPrice * (months - 1);
    return price;
  }, [tariffs, duration, months]);

  const servicesTotal = useMemo(() => {
    if (!tariffs) return 0;
    return tariffs.services.filter((s) => selectedServices.includes(s.id)).reduce((sum, s) => sum + s.price, 0);
  }, [tariffs, selectedServices]);

  const total = basePrice + servicesTotal;

  const endDate = useMemo(() => {
    if (duration === 'DAY_1') return addDaysIso(startDate, 1);
    if (duration === 'DAY_7') return addDaysIso(startDate, 7);
    if (duration === 'DAY_15') return addDaysIso(startDate, 15);
    return addMonthsIso(startDate, Math.max(1, Number(months) || 1));
  }, [startDate, duration, months]);

  const toggleService = (id) => {
    setSelectedServices((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  };

  const pay = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/memberships', {
        clientId: client.id,
        durationType: duration,
        months: duration === 'MONTH' ? Number(months) : undefined,
        startDate,
        serviceIds: selectedServices,
        paymentMethod,
      });
      setReceipt(data.membership);
      onPaid();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (receipt) {
    // El recibo refleja lo que el servidor cobró y guardó, no el cálculo previo de la
    // pantalla: si una tarifa cambió entre abrir el modal y pagar, el comprobante y el
    // registro deben coincidir. Se cae a los valores locales solo si la respuesta no
    // trajera el desglose.
    const receiptServices = receipt.services?.map((ms) => ({
      id: ms.id,
      name: ms.service?.name ?? '',
      price: ms.price,
    }));
    const selectedServiceObjs =
      receiptServices ?? tariffs?.services.filter((s) => selectedServices.includes(s.id)) ?? [];
    const receiptBasePrice = receipt.basePrice ?? basePrice;
    const receiptTotal = receipt.total ?? total;
    const receiptMonths = receipt.months ?? months;
    const receiptDuration = receipt.durationType ?? duration;
    const receiptPaymentMethod = receipt.paymentMethod ?? paymentMethod;

    const downloadPdf = () => {
      downloadReceiptPdf({
        fileName: `${receiptNumber(receipt.id)}.pdf`,
        docTitle: 'Recibo de inscripción',
        receiptNumber: receiptNumber(receipt.id),
        dateLabel: fmt(receipt.createdAt || new Date()),
        infoLines: [
          `Cliente: ${client.firstName} ${client.lastName} — ${client.documentId}`,
          `Vigencia: ${fmt(receipt.startDate)} — ${fmt(receipt.endDate)}`,
        ],
        items: [
          {
            label: `Inscripción (${DURATIONS[receiptDuration]}${receiptDuration === 'MONTH' ? ` x ${receiptMonths}` : ''})`,
            qty: '1',
            unitPrice: currency(receiptBasePrice),
            amount: currency(receiptBasePrice),
          },
          ...selectedServiceObjs.map((s) => ({ label: s.name, qty: '1', unitPrice: currency(s.price), amount: currency(s.price) })),
        ],
        totals: [{ label: 'Total pagado', amount: currency(receiptTotal), bold: true }],
        footerLines: [
          `Método de pago: ${PAYMENT_METHODS[receiptPaymentMethod]}`,
          `Atendido por: ${receipt.soldBy?.firstName} ${receipt.soldBy?.lastName}`,
        ],
      });
    };

    return (
      <Modal title="Recibo de inscripción" onClose={onClose} width="max-w-md">
        <div className="space-y-3 text-sm">
          <p className="text-center font-semibold text-emerald-600">✅ Inscripción realizada con éxito</p>
          <div id="print-area" className="rounded-md border border-dashed p-4">
            <p className="mb-2 text-center font-bold text-slate-800">GymManager Pro — Recibo de inscripción</p>
            <p className="text-xs text-slate-400">N.º de recibo: {receiptNumber(receipt.id)}</p>
            <p className="font-semibold text-slate-800">{client.firstName} {client.lastName} — {client.documentId}</p>
            <p className="text-slate-500">Duración: {DURATIONS[receiptDuration]}{receiptDuration === 'MONTH' ? ` x ${receiptMonths}` : ''}</p>
            <p className="text-slate-500">Vigencia: {fmt(receipt.startDate)} — {fmt(receipt.endDate)}</p>
            <div className="my-2 border-t" />
            <div className="flex justify-between"><span>Inscripción</span><span>{currency(receiptBasePrice)}</span></div>
            {selectedServiceObjs.map((s) => (
              <div key={s.id} className="flex justify-between text-slate-500"><span>{s.name}</span><span>{currency(s.price)}</span></div>
            ))}
            <div className="my-2 border-t" />
            <div className="flex justify-between font-bold"><span>Total</span><span>{currency(receiptTotal)}</span></div>
            <p className="mt-2 text-xs text-slate-400">Método de pago: {PAYMENT_METHODS[receiptPaymentMethod]}</p>
            <p className="text-xs text-slate-400">Atendido por: {receipt.soldBy?.firstName} {receipt.soldBy?.lastName}</p>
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
    <Modal title={`Inscripción — ${client.firstName} ${client.lastName}`} onClose={onClose} width="max-w-2xl">
      {existingMembership && (
        <div
          className={`mb-5 rounded-lg border p-4 text-sm ${
            isExpiredMembership ? 'border-red-200 bg-red-50' : 'border-blue-200 bg-blue-50'
          }`}
        >
          <p className={`font-semibold ${isExpiredMembership ? 'text-red-800' : 'text-blue-800'}`}>
            {isExpiredMembership ? 'Inscripción vencida' : 'Inscripción vigente'}
          </p>
          <p className={isExpiredMembership ? 'text-red-700' : 'text-blue-700'}>
            {DURATIONS[existingMembership.durationType]}
            {existingMembership.durationType === 'MONTH' && existingMembership.months > 1 ? ` x ${existingMembership.months}` : ''}
            {isExpiredMembership ? ' — venció ' : ' — vence '}
            {fmt(existingMembership.endDate)}
          </p>
          <p className={`mt-1 text-xs ${isExpiredMembership ? 'text-red-600' : 'text-blue-600'}`}>
            Si necesita eliminar el registro de este usuario, primero debe cancelar esta inscripción: mientras exista,
            el sistema no permite borrar el registro.
          </p>

          {!confirmingCancel ? (
            <button
              type="button"
              onClick={() => setConfirmingCancel(true)}
              className="mt-3 rounded-md border border-red-300 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
            >
              ❌ Cancelar inscripción
            </button>
          ) : (
            <div className="mt-3 space-y-2 rounded-md bg-white p-3">
              <p className="text-slate-700">
                ¿Está seguro de que desea cancelar esta inscripción? Esta acción no se puede deshacer.
              </p>
              {cancelError && <p className="text-red-600">{cancelError}</p>}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmingCancel(false)}
                  className="btn-secondary text-xs"
                >
                  No, mantener
                </button>
                <button
                  type="button"
                  onClick={cancelMembership}
                  disabled={cancelling}
                  className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {cancelling ? 'Cancelando…' : 'Sí, cancelar inscripción'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {tariffsError ? (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{tariffsError}</p>
      ) : !tariffs ? (
        <p className="text-sm text-slate-500">Cargando tarifas…</p>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-sm font-semibold text-slate-700">Tipo de inscripción</p>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(DURATIONS).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setDuration(k)}
                    className={`rounded-md border px-3 py-2 text-sm ${duration === k ? 'border-indigo-600 bg-indigo-50 font-semibold text-indigo-700' : 'border-slate-300 text-slate-600'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {duration === 'MONTH' && (
                <label className="mt-2 flex items-center gap-2 text-sm text-slate-600">
                  Número de meses
                  <input
                    type="number"
                    min="1"
                    value={months}
                    onChange={(e) => setMonths(Math.max(1, Number(e.target.value) || 1))}
                    className="input w-20"
                  />
                </label>
              )}
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold text-slate-700">Fecha de inicio</p>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="input"
              />
              <p className="mt-1 text-xs text-slate-500">Vence: {fmt(endDate)}</p>
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold text-slate-700">Método de pago</p>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="input">
                {Object.entries(PAYMENT_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold text-slate-700">Servicios complementarios</p>
              <div className="space-y-1">
                {tariffs.services.map((s) => (
                  <label key={s.id} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                    <span className="flex items-center gap-2">
                      <input type="checkbox" checked={selectedServices.includes(s.id)} onChange={() => toggleService(s.id)} />
                      {s.name}
                    </span>
                    <span className="text-slate-500">{currency(s.price)}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-lg border bg-slate-50 p-4 text-sm">
            <p className="mb-3 font-semibold text-slate-700">Resumen de pago</p>
            <div className="flex justify-between py-1"><span>Inscripción ({DURATIONS[duration]})</span><span>{currency(basePrice)}</span></div>
            {tariffs.services.filter((s) => selectedServices.includes(s.id)).map((s) => (
              <div key={s.id} className="flex justify-between py-1 text-slate-500"><span>{s.name}</span><span>{currency(s.price)}</span></div>
            ))}
            <div className="my-2 border-t" />
            <div className="flex justify-between text-base font-bold"><span>Total a pagar</span><span>{currency(total)}</span></div>
            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
            <button onClick={pay} disabled={busy} className="btn-primary mt-4 w-full">
              {busy ? 'Procesando…' : 'Pagar servicios'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
