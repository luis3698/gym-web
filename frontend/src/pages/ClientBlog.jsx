import { useEffect, useState } from 'react';
import api from '../api';

const fmt = (d) => new Date(d).toLocaleDateString('es-CO', { day: '2-digit', month: 'long', year: 'numeric' });

export default function ClientBlog() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/blog').then(({ data }) => setPosts(data.posts)).finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Información general</h1>
        <p className="text-sm text-slate-500">Novedades, eventos y noticias del gimnasio.</p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Cargando…</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => (
            <article key={p.id} className="card flex flex-col gap-2">
              {p.image && <img src={p.image} alt="" className="h-40 w-full rounded-md object-cover" />}
              <h2 className="font-semibold text-slate-800">{p.title}</h2>
              <p className="text-xs text-slate-400">{fmt(p.publishDate)}</p>
              <p className="whitespace-pre-line text-sm text-slate-600">{p.description}</p>
            </article>
          ))}
          {posts.length === 0 && <p className="text-sm text-slate-500">Aún no hay publicaciones.</p>}
        </div>
      )}
    </div>
  );
}
