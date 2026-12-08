require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const { connectDB } = require('./config/db');
const apiRoutes = require('./routes/api');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true }));

// Archivos estáticos (PWA, Panel Web Admin y videos subidos)
app.use(express.static(path.join(__dirname, 'public')));

// Rutas API Express para las 5 colecciones
app.use('/api', apiRoutes);

// Ruta corta de acceso directo al escanear un QR físico
app.get('/q/:codigo', (req, res) => {
  res.redirect(`/pwa.html?qr=${encodeURIComponent(req.params.codigo)}`);
});

// Ruta raíz -> Portal de selección (PWA Móvil u Operador vs Panel Web Admin)
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

async function startServer() {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`\n🚀 Plataforma Microlearning QR + Admin lista en: http://localhost:${PORT}`);
    console.log(`📱 PWA Móvil (Operadores): http://localhost:${PORT}/pwa.html`);
    console.log(`🖥️  Panel Web (Administradores RRHH): http://localhost:${PORT}/admin.html\n`);
  });
}

startServer();
