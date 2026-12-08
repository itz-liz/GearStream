const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');

const { connectDB, getConnectionStatus } = require('./config/db');
const { demoStore } = require('./data/store');
const apiRoutes = require('./routes/api');

const Empresa = require('./models/Empresa');
const Usuario = require('./models/Usuario');
const Video = require('./models/Video');
const CodigoQR = require('./models/CodigoQR');
const HistorialVideoVisto = require('./models/HistorialVideoVisto');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true }));

// Archivos estáticos (Login, Panel RH y Panel Gerente de Área)
app.use(express.static(path.join(__dirname, 'public')));

// Rutas API Express para las 5 colecciones
app.use('/api', apiRoutes);

// Ruta raíz -> Inicio de sesión para RH y Gerente de Área
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

async function seedMongoIfEmpty() {
  if (!getConnectionStatus()) return;
  try {
    const empCount = await Empresa.countDocuments();
    if (empCount > 0) return;

    console.log('[DB] Base de datos vacía. Insertando datos iniciales en las 5 colecciones...');
    const empresas = await Empresa.insertMany(
      demoStore.empresas.map(({ _id, ...rest }) => rest)
    );
    const defaultEmpId = empresas[0]._id;

    const usuarios = await Usuario.insertMany(
      demoStore.usuarios.map(({ _id, empresa_id, ...rest }) => ({
        ...rest,
        empresa_id: defaultEmpId,
      }))
    );
    const rhUser = usuarios.find((u) => u.rol === 'rh') || usuarios[0];
    const empUser = usuarios.find((u) => u.rol === 'empleado') || usuarios[0];

    const videos = await Video.insertMany(
      demoStore.videos.map(({ _id, empresa_id, subido_por, ...rest }) => ({
        ...rest,
        empresa_id: defaultEmpId,
        subido_por: rhUser._id,
      }))
    );

    const qrs = await CodigoQR.insertMany(
      demoStore.codigos_qr.map(({ _id, empresa_id, video_id, ...rest }, idx) => ({
        ...rest,
        empresa_id: defaultEmpId,
        video_id: videos[idx % videos.length]._id,
      }))
    );

    await HistorialVideoVisto.insertMany(
      demoStore.historial_videos_vistos.map(({ _id, usuario_id, video_id, codigo_qr_id, empresa_id, ...rest }, idx) => ({
        ...rest,
        usuario_id: empUser._id,
        video_id: videos[idx % videos.length]._id,
        codigo_qr_id: qrs[idx % qrs.length]._id,
        empresa_id: defaultEmpId,
      }))
    );
    console.log('[DB] Datos iniciales cargados en MongoDB Atlas.');
  } catch (err) {
    console.error('[DB] Error en seed inicial:', err.message);
  }
}

async function startServer() {
  await connectDB();
  await seedMongoIfEmpty();
  app.listen(PORT, () => {
    console.log(`\nServidor Express activo en: http://localhost:${PORT}`);
    console.log(`Panel RH:      http://localhost:${PORT}/rh.html`);
    console.log(`Panel Gerente: http://localhost:${PORT}/gerente.html\n`);
  });
}

startServer();
