const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

function midnight(date) {
  const d = new Date(date);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

async function main() {
  const adminUsername = 'Admin';
  const adminPassword = 'Admin.123';

  let admin = await prisma.user.findUnique({ where: { username: adminUsername } });
  if (!admin) {
    const hash = await bcrypt.hash(adminPassword, 10);
    admin = await prisma.user.create({
      data: {
        username: adminUsername,
        password: hash,
        role: 'ADMIN',
        firstName: 'Administrador',
        lastName: 'General',
        documentId: 'ADMIN-0001',
        sex: 'No especifica',
        age: 30,
        phone: '3000000000',
        email: 'admin@gymmanagerpro.local',
        bloodType: 'O+',
      },
    });
    console.log(`Usuario administrador creado -> usuario: ${adminUsername} / contraseña: ${adminPassword}`);
  } else {
    console.log('El usuario administrador ya existe, no se recrea.');
  }

  const tariffDefaults = [
    { duration: 'DAY_1', price: 15000 },
    { duration: 'DAY_7', price: 60000 },
    { duration: 'DAY_15', price: 100000 },
    { duration: 'MONTH', price: 150000 },
  ];
  for (const t of tariffDefaults) {
    await prisma.inscriptionTariff.upsert({
      where: { duration: t.duration },
      update: {},
      create: t,
    });
  }

  const existingExtra = await prisma.extraMonthTariff.findFirst();
  if (!existingExtra) {
    await prisma.extraMonthTariff.create({ data: { price: 130000 } });
  }

  const serviceDefaults = [
    { name: 'Casillero', price: 10000 },
    { name: 'Clases grupales', price: 30000 },
    { name: 'Nutricionista', price: 50000 },
    { name: 'Entrenador personal', price: 80000 },
  ];
  for (const s of serviceDefaults) {
    await prisma.service.upsert({ where: { name: s.name }, update: {}, create: s });
  }

  const productDefaults = [
    { name: 'Proteína Whey 1kg', price: 120000, stock: 20, category: 'Suplementos' },
    { name: 'Creatina 300g', price: 65000, stock: 25, category: 'Suplementos' },
    { name: 'Shaker', price: 18000, stock: 40, category: 'Accesorios' },
    { name: 'Guantes de entrenamiento', price: 35000, stock: 15, category: 'Accesorios' },
    { name: 'Agua 600ml', price: 3000, stock: 100, category: 'Bebidas' },
    { name: 'Bebida hidratante', price: 6000, stock: 60, category: 'Bebidas' },
    { name: 'Toalla deportiva', price: 22000, stock: 30, category: 'Accesorios' },
    { name: 'Barra energética', price: 8000, stock: 50, category: 'Suplementos' },
  ];
  for (const p of productDefaults) {
    const existing = await prisma.product.findFirst({ where: { name: p.name } });
    if (!existing) await prisma.product.create({ data: p });
  }

  // Cliente de demostración con acceso a su portal (rol Cliente). Sin FaceID: el
  // enrolamiento biométrico requiere cámara real, no se puede simular en el seed.
  const demoClientDocument = '1000000001';
  let demoClient = await prisma.client.findUnique({ where: { documentId: demoClientDocument } });
  if (!demoClient) {
    const hash = await bcrypt.hash(demoClientDocument, 10);
    demoClient = await prisma.client.create({
      data: {
        firstName: 'Cliente',
        lastName: 'Demo',
        documentId: demoClientDocument,
        sex: 'Masculino',
        age: 27,
        phone: '3009998877',
        email: 'cliente.demo@gymmanagerpro.local',
        password: hash,
        emergencyContactName: 'Contacto Demo',
        emergencyContactPhone: '3001112233',
      },
    });
    console.log(`Cliente demo creado -> correo: ${demoClient.email} / contraseña: ${demoClientDocument}`);

    const monthTariff = await prisma.inscriptionTariff.findUnique({ where: { duration: 'MONTH' } });
    await prisma.membership.create({
      data: {
        clientId: demoClient.id,
        soldById: admin.id,
        durationType: 'MONTH',
        months: 1,
        startDate: midnight(new Date()),
        endDate: addDays(midnight(new Date()), 30),
        basePrice: monthTariff.price,
        servicesTotal: 0,
        total: monthTariff.price,
        paymentMethod: 'EFECTIVO',
      },
    });

    // Racha de ejemplo: asistencia de los últimos 6 días (incluye hoy) para que el
    // gráfico de contribuciones y la racha del panel de inicio del cliente no se vean
    // vacíos en la primera revisión.
    for (let i = 0; i < 6; i++) {
      await prisma.attendance.create({ data: { clientId: demoClient.id, date: addDays(midnight(new Date()), -i) } });
    }
  } else {
    console.log('El cliente demo ya existe, no se recrea.');
  }

  const blogDefaults = [
    {
      title: 'Bienvenidos a GymManager Pro',
      description:
        'Estrenamos portal para nuestros clientes: aquí encontrarás novedades, eventos y el cronograma semanal de actividades. ¡Gracias por ser parte de la comunidad!',
      publishDate: midnight(new Date()),
    },
    {
      title: 'Nueva clase de Zumba los miércoles',
      description:
        'A partir de esta semana abrimos un nuevo horario de Zumba los miércoles a las 6:00 p.m. Cupos limitados, reserva en recepción.',
      publishDate: addDays(midnight(new Date()), -3),
    },
    {
      title: 'Mantenimiento de equipos de cardio',
      description:
        'El próximo fin de semana realizaremos mantenimiento preventivo a las caminadoras. Algunas máquinas podrán no estar disponibles por unas horas.',
      publishDate: addDays(midnight(new Date()), -7),
    },
  ];
  for (const post of blogDefaults) {
    const existing = await prisma.blogPost.findFirst({ where: { title: post.title } });
    if (!existing) await prisma.blogPost.create({ data: { ...post, published: true, authorId: admin.id } });
  }

  const scheduleDefaults = [
    { title: 'Entrenamiento funcional', category: 'Entrenamiento funcional', dayOfWeek: 1, startTime: '06:00', endTime: '07:00' },
    { title: 'Ruta de running', category: 'Ruta de running', dayOfWeek: 2, startTime: '05:30', endTime: '06:30' },
    { title: 'Zumba', category: 'Zumba', dayOfWeek: 3, startTime: '18:00', endTime: '19:00' },
    { title: 'Yoga', category: 'Yoga', dayOfWeek: 4, startTime: '07:00', endTime: '08:00' },
    { title: 'Bailoterapia', category: 'Bailoterapia', dayOfWeek: 5, startTime: '18:00', endTime: '19:00' },
    { title: 'Caminata grupal', category: 'Caminata', dayOfWeek: 6, startTime: '07:00', endTime: '08:00' },
  ];
  for (const ev of scheduleDefaults) {
    const existing = await prisma.scheduleEvent.findFirst({ where: { title: ev.title, dayOfWeek: ev.dayOfWeek } });
    if (!existing) await prisma.scheduleEvent.create({ data: { ...ev, createdById: admin.id } });
  }

  console.log('Seed completado.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
