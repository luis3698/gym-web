import { useEffect, useState } from 'react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import api, { errorMessage } from '../api';
import { useAuth } from '../AuthContext';

const currency = (n) => `$${Number(n || 0).toLocaleString('es-CO')}`;

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    api
      .get('/dashboard')
      .then(({ data }) => !cancelled && setData(data))
      .catch((err) => !cancelled && setError(errorMessage(err, 'No fue posible cargar el panel.')));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Hola, {user.firstName} 👋</h1>
        <p className="text-sm text-slate-500">Resumen general del gimnasio</p>
      </div>

      {error && (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Usuarios activos" value={data?.kpis.activeUsers ?? '—'} icon="👥" />
        <Kpi label="Inscripciones vigentes" value={data?.kpis.activeMemberships ?? '—'} icon="✅" />
        <Kpi label="Por vencer (7 días)" value={data?.kpis.expiringSoon ?? '—'} icon="⏳" />
        <Kpi label="Ventas del día" value={data ? currency(data.kpis.todaySales) : '—'} icon="💰" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-4 text-sm font-semibold text-slate-700">Usuarios registrados por mes</h2>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={data?.usersChart || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
              <Tooltip />
              <Line type="monotone" dataKey="count" name="Usuarios" stroke="#6366f1" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-700">Ingresos por mes</h2>
            {data && <span className="text-sm font-bold text-indigo-600">Mes actual: {currency(data.currentMonthIncome)}</span>}
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data?.incomeChart || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `$${v / 1000}k`} />
              <Tooltip formatter={(v) => currency(v)} />
              <Bar dataKey="income" name="Ingresos" fill="#22c55e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function Kpi({ label, value, icon }) {
  return (
    <div className="card flex items-center gap-3">
      <div className="text-2xl">{icon}</div>
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="text-xl font-bold text-slate-800">{value}</p>
      </div>
    </div>
  );
}
