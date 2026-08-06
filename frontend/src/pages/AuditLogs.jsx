import { useEffect, useMemo, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import api, { errorMessage } from '../api';
import { ACTION_LABELS, ROLES, STAFF_ROLES } from '../constants';

const fmtDateTime = (d) =>
  new Date(d).toLocaleString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });

const actionLabel = (action) => ACTION_LABELS[action] || action;

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ role: '', userId: '', from: '', to: '' });

  useEffect(() => {
    api.get('/users').then(({ data }) => setUsers(data.users)).catch(() => {});
  }, []);

  const load = async (activeFilters = filters) => {
    setLoading(true);
    setError('');
    const params = {};
    if (activeFilters.role) params.role = activeFilters.role;
    if (activeFilters.userId) params.userId = activeFilters.userId;
    if (activeFilters.from) params.from = activeFilters.from;
    if (activeFilters.to) params.to = activeFilters.to;
    try {
      const { data } = await api.get('/audit-logs', { params });
      setLogs(data.logs);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const usersForRole = useMemo(
    () => (filters.role ? users.filter((u) => u.role === filters.role) : users),
    [users, filters.role]
  );

  const setRole = (role) => {
    setFilters((f) => {
      const stillValid = !f.userId || users.find((u) => String(u.id) === String(f.userId))?.role === role;
      return { ...f, role, userId: role && !stillValid ? '' : f.userId };
    });
  };

  const clearFilters = () => {
    const cleared = { role: '', userId: '', from: '', to: '' };
    setFilters(cleared);
    load(cleared);
  };

  const filterSummaryText = () => {
    const parts = [];
    parts.push(`Rol: ${filters.role ? ROLES[filters.role] : 'Todos'}`);
    const u = users.find((x) => String(x.id) === String(filters.userId));
    parts.push(`Usuario: ${u ? `${u.firstName} ${u.lastName} (${u.username})` : 'Todos'}`);
    if (filters.from) parts.push(`Desde: ${filters.from}`);
    if (filters.to) parts.push(`Hasta: ${filters.to}`);
    return parts.join('   |   ');
  };

  const downloadPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(16);
    doc.text('GymManager Pro — Registro de actividad', 14, 16);
    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text(`Generado: ${fmtDateTime(new Date())}`, 14, 23);
    doc.text(`Filtros aplicados: ${filterSummaryText()}`, 14, 29);
    doc.text(`Total de registros: ${logs.length}`, 14, 35);

    autoTable(doc, {
      startY: 40,
      head: [['Fecha y hora', 'Usuario', 'Usuario del sistema', 'Rol', 'Acción', 'Detalle', 'Resultado']],
      body: logs.map((l) => [
        fmtDateTime(l.createdAt),
        l.user ? `${l.user.firstName} ${l.user.lastName}` : '—',
        l.user ? l.user.username : '—',
        l.user ? ROLES[l.user.role] : '—',
        actionLabel(l.action),
        l.detail || '—',
        l.success ? 'Éxito' : 'Fallido',
      ]),
      styles: { fontSize: 7, cellPadding: 2, overflow: 'linebreak' },
      headStyles: { fillColor: [79, 70, 229] },
      columnStyles: {
        0: { cellWidth: 32 },
        5: { cellWidth: 90 },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 6) {
          data.cell.styles.textColor = data.cell.raw === 'Éxito' ? [22, 163, 74] : [220, 38, 38];
          data.cell.styles.fontStyle = 'bold';
        }
      },
    });

    doc.save(`registro-actividad-${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-800">Registro de actividad</h1>
      <p className="text-sm text-slate-500">
        Historial de acciones realizadas por los usuarios del sistema: inicios de sesión, creación/edición/eliminación
        de registros, cambios de tarifas, ventas e inscripciones.
      </p>

      <div className="card space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm text-slate-600">
            Rol
            {/* Solo roles de personal: la auditoría registra acciones de usuarios del
                sistema, así que filtrar por "Cliente" devolvía siempre "Rol inválido". */}
            <select value={filters.role} onChange={(e) => setRole(e.target.value)} className="input">
              <option value="">Todos los roles</option>
              {Object.entries(STAFF_ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm text-slate-600">
            Usuario
            <select
              value={filters.userId}
              onChange={(e) => setFilters((f) => ({ ...f, userId: e.target.value }))}
              className="input min-w-[200px]"
            >
              <option value="">Todos los usuarios</option>
              {usersForRole.map((u) => (
                <option key={u.id} value={u.id}>{u.firstName} {u.lastName} ({u.username})</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm text-slate-600">
            Desde
            <input type="date" value={filters.from} onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value }))} className="input" />
          </label>
          <label className="flex flex-col gap-1 text-sm text-slate-600">
            Hasta
            <input type="date" value={filters.to} onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value }))} className="input" />
          </label>
          <button onClick={() => load()} className="btn-primary">Aplicar filtros</button>
          <button onClick={clearFilters} className="btn-secondary">Limpiar</button>
          <button onClick={downloadPdf} disabled={loading || logs.length === 0} className="btn-secondary ml-auto disabled:opacity-40">
            ⬇️ Descargar PDF
          </button>
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="card overflow-hidden p-0">
        <div className="max-h-[65vh] overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-slate-100 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2">Fecha y hora</th>
                <th className="px-3 py-2">Usuario</th>
                <th className="px-3 py-2">Rol</th>
                <th className="px-3 py-2">Acción</th>
                <th className="px-3 py-2">Detalle</th>
                <th className="px-3 py-2">Resultado</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-400">Cargando…</td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-400">No hay registros para los filtros seleccionados.</td></tr>
              ) : (
                logs.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap px-3 py-2 text-slate-500">{fmtDateTime(l.createdAt)}</td>
                    <td className="px-3 py-2">
                      {l.user ? (
                        <>
                          <p className="font-medium text-slate-800">{l.user.firstName} {l.user.lastName}</p>
                          <p className="text-xs text-slate-500">{l.user.username}</p>
                        </>
                      ) : (
                        <span className="text-slate-400">Desconocido</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-slate-600">{l.user ? ROLES[l.user.role] : '—'}</td>
                    <td className="px-3 py-2 text-slate-700">{actionLabel(l.action)}</td>
                    <td className="max-w-xs px-3 py-2 text-slate-500">{l.detail || '—'}</td>
                    <td className="px-3 py-2">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${l.success ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                        {l.success ? 'Éxito' : 'Fallido'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
