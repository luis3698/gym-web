import { useEffect, useState } from 'react';
import api, { errorMessage } from '../api';
import ContributionGraph from '../components/ContributionGraph';

const currency = (n) => `$${Number(n || 0).toLocaleString('es-CO')}`;
const fmtDate = (d) => new Date(d).toLocaleDateString('es-CO', { day: '2-digit', month: 'long', year: 'numeric' });

const membershipLabel = {
  active: { text: 'Vigente', cls: 'bg-blue-100 text-blue-700' },
  expired: { text: 'Vencida', cls: 'bg-red-100 text-red-700' },
  none: { text: 'Sin inscripción', cls: 'bg-slate-100 text-slate-500' },
};

export default function ClientHome() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    api
      .get('/client-home/me')
      .then(({ data }) => !cancelled && setData(data))
      .catch((err) => !cancelled && setError(errorMessage(err, 'No fue posible cargar tu panel.')));
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>;
  }
  if (!data) return <p className="text-sm text-slate-500">Cargando…</p>;

  const { profile, membership, purchasesCount, attendance } = data;
  const status = membershipLabel[membership.status];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <div className="h-16 w-16 overflow-hidden rounded-full bg-indigo-100">
          {profile.photo ? (
            <img src={profile.photo} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xl font-semibold text-indigo-600">
              {profile.firstName?.[0]}
            </div>
          )}
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Hola, {profile.firstName} 👋</h1>
          <p className="text-sm text-slate-500">Bienvenido a tu panel en GymManager Pro</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card">
          <p className="text-xs text-slate-500">Estado de inscripción</p>
          <span className={`mt-1 inline-block rounded-full px-2 py-1 text-sm font-medium ${status.cls}`}>{status.text}</span>
          {membership.status === 'active' && <p className="mt-1 text-xs text-slate-500">{membership.daysLeft} día(s) restante(s)</p>}
        </div>
        <div className="card">
          <p className="text-xs text-slate-500">🔥 Racha actual</p>
          <p className="text-xl font-bold text-orange-500">{attendance.streak.current} día(s)</p>
          {attendance.streak.longest > attendance.streak.current && (
            <p className="text-xs text-slate-400">Récord: {attendance.streak.longest} días</p>
          )}
        </div>
        <div className="card">
          <p className="text-xs text-slate-500">Compras realizadas</p>
          <p className="text-xl font-bold text-slate-800">{purchasesCount}</p>
        </div>
        <div className="card">
          <p className="text-xs text-slate-500">Documento</p>
          <p className="text-lg font-semibold text-slate-800">{profile.documentId}</p>
        </div>
      </div>

      {membership.current && (
        <div className="card">
          <h2 className="mb-2 text-sm font-semibold text-slate-700">Tu mensualidad</h2>
          <p className="text-sm text-slate-600">
            Vigencia: {fmtDate(membership.current.startDate)} — {fmtDate(membership.current.endDate)}
          </p>
          <p className="text-sm text-slate-600">Valor pagado: {currency(membership.current.total)}</p>
        </div>
      )}

      <div className="card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-700">Tu asistencia (últimos meses)</h2>
          <span className="text-xs text-slate-400">Se registra al validar tu ingreso con FaceID</span>
        </div>
        <ContributionGraph dates={attendance.dates} />
      </div>

      <div className="card">
        <h2 className="mb-2 text-sm font-semibold text-slate-700">Tus datos</h2>
        <div className="grid grid-cols-2 gap-2 text-sm text-slate-600 sm:grid-cols-3">
          <p><span className="text-slate-400">Correo:</span> {profile.email || '—'}</p>
          <p><span className="text-slate-400">Contacto:</span> {profile.phone || '—'}</p>
          <p><span className="text-slate-400">Sexo:</span> {profile.sex || '—'}</p>
          <p><span className="text-slate-400">Edad:</span> {profile.age || '—'}</p>
          <p><span className="text-slate-400">FaceID:</span> {profile.hasFaceId ? 'Registrado' : 'No registrado'}</p>
        </div>
      </div>
    </div>
  );
}
