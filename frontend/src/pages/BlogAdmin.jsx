import { useEffect, useState } from 'react';
import api, { errorMessage } from '../api';
import ImageUploader from '../components/ImageUploader';
import ConfirmModal from '../components/ConfirmModal';

const emptyForm = { id: null, title: '', description: '', image: null, publishDate: '', published: true };

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const fmt = (d) => new Date(d).toLocaleDateString('es-CO', { day: '2-digit', month: 'long', year: 'numeric' });

export default function BlogAdmin() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ ...emptyForm, publishDate: todayIso() });
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/blog');
      setPosts(data.posts);
    } catch (err) {
      setError(errorMessage(err, 'No fue posible cargar las publicaciones.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const resetForm = () => {
    setForm({ ...emptyForm, publishDate: todayIso() });
    setEditing(false);
  };

  const editPost = (p) => {
    setForm({
      id: p.id,
      title: p.title,
      description: p.description,
      image: p.image,
      publishDate: p.publishDate.slice(0, 10),
      published: p.published,
    });
    setEditing(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (editing) {
        const { data } = await api.put(`/blog/${form.id}`, form);
        setPosts((list) => list.map((p) => (p.id === form.id ? data.post : p)));
      } else {
        const { data } = await api.post('/blog', form);
        setPosts((list) => [data.post, ...list]);
      }
      resetForm();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    await api.delete(`/blog/${id}`);
    setPosts((list) => list.filter((p) => p.id !== id));
    if (form.id === id) resetForm();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-800">Información general — Administración</h1>
      <p className="text-sm text-slate-500">
        Publicaciones tipo blog visibles para los clientes en su módulo "Información general" (novedades, eventos y
        noticias del gimnasio).
      </p>

      <form onSubmit={submit} className="card space-y-4">
        <h2 className="text-sm font-semibold text-slate-700">{editing ? 'Editar publicación' : 'Nueva publicación'}</h2>
        <ImageUploader label="imagen de portada" defaultAspect={16 / 9} value={form.image} onChange={(v) => setForm((f) => ({ ...f, image: v }))} />
        <label className="flex flex-col gap-1 text-sm text-slate-600">
          Título *
          <input required value={form.title} onChange={set('title')} className="input" />
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-600">
          Descripción *
          <textarea required rows={4} value={form.description} onChange={set('description')} className="input" />
        </label>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm text-slate-600">
            Fecha de publicación *
            <input required type="date" value={form.publishDate} onChange={set('publishDate')} className="input" />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={form.published} onChange={(e) => setForm((f) => ({ ...f, published: e.target.checked }))} />
            Publicado (visible para clientes)
          </label>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex gap-2">
          <button disabled={busy} className="btn-primary">{busy ? 'Guardando…' : editing ? 'Guardar cambios' : '+ Publicar'}</button>
          {editing && <button type="button" onClick={resetForm} className="btn-secondary">Cancelar edición</button>}
        </div>
      </form>

      {loading ? (
        <p className="text-sm text-slate-500">Cargando…</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => (
            <div key={p.id} className="card flex flex-col gap-2">
              {p.image && <img src={p.image} alt="" className="h-32 w-full rounded-md object-cover" />}
              <div className="flex items-center justify-between">
                <p className="font-semibold text-slate-800">{p.title}</p>
                {!p.published && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700">Borrador</span>}
              </div>
              <p className="text-xs text-slate-400">{fmt(p.publishDate)} — {p.author?.firstName} {p.author?.lastName}</p>
              <p className="line-clamp-3 text-sm text-slate-600">{p.description}</p>
              <div className="mt-auto flex gap-2 pt-2">
                <button onClick={() => editPost(p)} className="btn-secondary flex-1 text-xs">Editar</button>
                <button onClick={() => setPendingDelete(p)} className="flex-1 rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50">
                  Eliminar
                </button>
              </div>
            </div>
          ))}
          {posts.length === 0 && <p className="text-sm text-slate-500">No hay publicaciones todavía.</p>}
        </div>
      )}

      {pendingDelete && (
        <ConfirmModal
          title="Eliminar publicación"
          message={`Se eliminará permanentemente la publicación "${pendingDelete.title}". Esta acción no se puede deshacer.`}
          onClose={() => setPendingDelete(null)}
          onConfirm={() => remove(pendingDelete.id)}
        />
      )}
    </div>
  );
}
