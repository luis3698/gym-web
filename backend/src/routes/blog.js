const express = require('express');
const prisma = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { audit, parseLocalDate } = require('../utils');

const router = express.Router();

const STAFF_ROLES = ['ADMIN', 'CAJA', 'ENTRENADOR'];

router.use(requireAuth);

// Módulo "Información general" (clientes) / administración de blog (staff).
// El personal ve también los borradores (published=false); los clientes solo lo publicado.
router.get('/', async (req, res) => {
  const isStaff = STAFF_ROLES.includes(req.user.role);
  const where = isStaff ? {} : { published: true };
  const posts = await prisma.blogPost.findMany({
    where,
    orderBy: { publishDate: 'desc' },
    include: { author: { select: { id: true, firstName: true, lastName: true } } },
  });
  res.json({ posts });
});

router.post('/', requireRole(...STAFF_ROLES), async (req, res) => {
  const { title, description, image, publishDate, published } = req.body || {};
  if (!title || !description || !publishDate) {
    return res.status(400).json({ error: 'Título, descripción y fecha de publicación son obligatorios.' });
  }
  const post = await prisma.blogPost.create({
    data: {
      title,
      description,
      image: image || null,
      publishDate: parseLocalDate(publishDate),
      published: published !== undefined ? Boolean(published) : true,
      authorId: req.user.id,
    },
    include: { author: { select: { id: true, firstName: true, lastName: true } } },
  });
  await audit(req.user.id, 'BLOG_POST_CREATED', title, true);
  res.status(201).json({ post });
});

router.put('/:id', requireRole(...STAFF_ROLES), async (req, res) => {
  const id = Number(req.params.id);
  const existing = await prisma.blogPost.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: 'Publicación no encontrada.' });

  const { title, description, image, publishDate, published } = req.body || {};
  if (!title || !description || !publishDate) {
    return res.status(400).json({ error: 'Título, descripción y fecha de publicación son obligatorios.' });
  }
  const post = await prisma.blogPost.update({
    where: { id },
    data: {
      title,
      description,
      image: image ?? existing.image,
      publishDate: parseLocalDate(publishDate),
      published: published !== undefined ? Boolean(published) : existing.published,
    },
    include: { author: { select: { id: true, firstName: true, lastName: true } } },
  });
  await audit(req.user.id, 'BLOG_POST_UPDATED', title, true);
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
