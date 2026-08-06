const express = require('express');
const prisma = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { audit, parseLocalDate, optionalString } = require('../utils');

const router = express.Router();

const STAFF_ROLES = ['ADMIN', 'CAJA', 'ENTRENADOR'];

// Validación compartida por crear y editar: devuelve { error } o los campos ya
// normalizados. parseLocalDate rechaza fechas inválidas antes de llegar a Prisma.
function parsePostBody(body) {
  const { title, description, publishDate } = body || {};
  const cleanTitle = optionalString(title);
  const cleanDescription = optionalString(description);
  if (!cleanTitle || !cleanDescription || !publishDate) {
    return { error: 'Título, descripción y fecha de publicación son obligatorios.' };
  }
  const date = parseLocalDate(publishDate);
  if (!date) {
    return { error: 'La fecha de publicación no es válida (formato esperado: AAAA-MM-DD).' };
  }
  return { title: cleanTitle, description: cleanDescription, publishDate: date };
}

router.use(requireAuth);

// Módulo "Información general" (clientes) / administración de blog (staff).
// El personal ve también los borradores (published=false); los clientes solo lo publicado.
router.get('/', async (req, res) => {
  const isStaff = STAFF_ROLES.includes(req.user.role);
  // Para el cliente, una publicación con fecha futura todavía no debe aparecer: así la
  // "fecha de publicación" sirve para programar novedades, no solo como dato informativo.
  const where = isStaff ? {} : { published: true, publishDate: { lte: new Date() } };
  const posts = await prisma.blogPost.findMany({
    where,
    orderBy: { publishDate: 'desc' },
    include: { author: { select: { id: true, firstName: true, lastName: true } } },
  });
  res.json({ posts });
});

router.post('/', requireRole(...STAFF_ROLES), async (req, res) => {
  const parsed = parsePostBody(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  const { image, published } = req.body;
  const post = await prisma.blogPost.create({
    data: {
      title: parsed.title,
      description: parsed.description,
      image: image || null,
      publishDate: parsed.publishDate,
      published: published !== undefined ? Boolean(published) : true,
      authorId: req.user.id,
    },
    include: { author: { select: { id: true, firstName: true, lastName: true } } },
  });
  await audit(req.user.id, 'BLOG_POST_CREATED', parsed.title, true);
  res.status(201).json({ post });
});

router.put('/:id', requireRole(...STAFF_ROLES), async (req, res) => {
  const id = Number(req.params.id);
  const existing = await prisma.blogPost.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: 'Publicación no encontrada.' });

  const parsed = parsePostBody(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  const { image, published } = req.body;
  const post = await prisma.blogPost.update({
    where: { id },
    data: {
      title: parsed.title,
      description: parsed.description,
      // `image === null` significa "quitar la portada"; `undefined`, "no tocarla".
      image: image === undefined ? existing.image : image || null,
      publishDate: parsed.publishDate,
      published: published !== undefined ? Boolean(published) : existing.published,
    },
    include: { author: { select: { id: true, firstName: true, lastName: true } } },
  });
  await audit(req.user.id, 'BLOG_POST_UPDATED', parsed.title, true);
  res.json({ post });
});

router.delete('/:id', requireRole(...STAFF_ROLES), async (req, res) => {
  const id = Number(req.params.id);
  const existing = await prisma.blogPost.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: 'Publicación no encontrada.' });

  await prisma.blogPost.delete({ where: { id } });
  await audit(req.user.id, 'BLOG_POST_DELETED', existing.title, true);
  res.json({ ok: true });
});

module.exports = router;
