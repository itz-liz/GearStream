const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const QRCode = require('qrcode');

const { getConnectionStatus } = require('../config/db');
const { demoStore, makeId } = require('../data/store');

const Empresa = require('../models/Empresa');
const Usuario = require('../models/Usuario');
const Video = require('../models/Video');
const CodigoQR = require('../models/CodigoQR');
const HistorialVideoVisto = require('../models/HistorialVideoVisto');

const router = express.Router();

// Configuración de multer para subida de videos desde el panel web de administradores
const uploadsDir = path.join(__dirname, '..', 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.mp4';
    cb(null, `video_${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 150 * 1024 * 1024 }, // 150 MB
});

// Helper para generar URL del QR
function buildQrTargetUrl(req, codigo) {
  const host = req.get('host');
  const protocol = req.protocol;
  return `${protocol}://${host}/pwa.html?qr=${encodeURIComponent(codigo)}`;
}

// Estado del sistema y conexión MongoDB
router.get('/health', (req, res) => {
  res.json({
    ok: true,
    mongodb_connected: getConnectionStatus(),
    mode: getConnectionStatus() ? 'mongodb_atlas' : 'demo_in_memory',
    collections: ['usuarios', 'empresas', 'videos', 'codigos_qr', 'historial_videos_vistos'],
  });
});

// ==========================================
// COLECCIÓN 2: EMPRESAS
// ==========================================
router.get('/empresas', async (req, res) => {
  try {
    if (getConnectionStatus()) {
      const empresas = await Empresa.find().sort({ creado_en: -1 });
      return res.json(empresas);
    }
    res.json(demoStore.empresas);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/empresas', async (req, res) => {
  try {
    const { nombre, rfc, industria, plan } = req.body;
    if (!nombre) return res.status(400).json({ error: 'El nombre de la empresa es obligatorio' });

    if (getConnectionStatus()) {
      const nueva = await Empresa.create({ nombre, rfc, industria, plan });
      return res.status(201).json(nueva);
    }

    const nueva = {
      _id: makeId(),
      nombre,
      rfc: rfc || '',
      industria: industria || 'Manufactura',
      plan: plan || 'pro',
      activa: true,
      creado_en: new Date().toISOString(),
    };
    demoStore.empresas.unshift(nueva);
    res.status(201).json(nueva);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// COLECCIÓN 1: USUARIOS (Registro, datos y permisos)
// ==========================================
router.get('/usuarios', async (req, res) => {
  try {
    if (getConnectionStatus()) {
      const usuarios = await Usuario.find().populate('empresa_id', 'nombre').sort({ creado_en: -1 });
      return res.json(usuarios);
    }
    const enriched = demoStore.usuarios.map((u) => ({
      ...u,
      empresa: demoStore.empresas.find((e) => e._id === u.empresa_id) || null,
    }));
    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/usuarios', async (req, res) => {
  try {
    const { nombre, correo, rol, puesto, area, empresa_id, permisos } = req.body;
    if (!nombre || !correo) {
      return res.status(400).json({ error: 'Nombre y correo son obligatorios' });
    }

    const defaultPermisos =
      rol === 'admin_rrhh'
        ? {
            ver_videos: true,
            escanear_qr: true,
            subir_videos: true,
            eliminar_videos: true,
            generar_qr: true,
            gestionar_usuarios: true,
          }
        : rol === 'supervisor'
        ? {
            ver_videos: true,
            escanear_qr: true,
            subir_videos: false,
            eliminar_videos: false,
            generar_qr: true,
            gestionar_usuarios: false,
          }
        : {
            ver_videos: true,
            escanear_qr: true,
            subir_videos: false,
            eliminar_videos: false,
            generar_qr: false,
            gestionar_usuarios: false,
          };

    const targetEmpresa = empresa_id || demoStore.empresas[0]._id;

    if (getConnectionStatus()) {
      const nuevo = await Usuario.create({
        nombre,
        correo,
        rol: rol || 'operador',
        puesto,
        area,
        empresa_id: targetEmpresa,
        permisos: permisos || defaultPermisos,
      });
      return res.status(201).json(nuevo);
    }

    const existe = demoStore.usuarios.find((u) => u.correo.toLowerCase() === correo.toLowerCase());
    if (existe) {
      return res.status(409).json({ error: 'Ya existe un usuario con ese correo' });
    }

    const nuevo = {
      _id: makeId(),
      nombre,
      correo,
      rol: rol || 'operador',
      puesto: puesto || 'Operador de Planta',
      area: area || 'Producción',
      empresa_id: targetEmpresa,
      permisos: permisos || defaultPermisos,
      activo: true,
      creado_en: new Date().toISOString(),
    };
    demoStore.usuarios.unshift(nuevo);
    res.status(201).json(nuevo);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/usuarios/:id/permisos', async (req, res) => {
  try {
    const { id } = req.params;
    const { permisos, rol } = req.body;

    if (getConnectionStatus()) {
      const updated = await Usuario.findByIdAndUpdate(
        id,
        { ...(permisos && { permisos }), ...(rol && { rol }) },
        { new: true }
      );
      if (!updated) return res.status(404).json({ error: 'Usuario no encontrado' });
      return res.json(updated);
    }

    const user = demoStore.usuarios.find((u) => u._id === id);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
    if (permisos) user.permisos = { ...user.permisos, ...permisos };
    if (rol) user.rol = rol;
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// COLECCIÓN 3: VIDEOS (Microlearning 3 a 5 min)
// ==========================================
router.get('/videos', async (req, res) => {
  try {
    if (getConnectionStatus()) {
      const videos = await Video.find({ activo: true }).sort({ creado_en: -1 });
      return res.json(videos);
    }
    res.json(demoStore.videos.filter((v) => v.activo));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/videos', upload.single('archivo_video'), async (req, res) => {
  try {
    const {
      titulo,
      descripcion,
      categoria,
      maquina_area,
      duracion_segundos,
      url_video,
      pasos_clave,
      empresa_id,
      subido_por,
    } = req.body;

    if (!titulo || !descripcion || !maquina_area) {
      return res.status(400).json({ error: 'Título, descripción y máquina/área son obligatorios' });
    }

    const finalUrl = req.file
      ? `/uploads/${req.file.filename}`
      : url_video || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4';

    const duracion = Math.min(360, Math.max(60, Number(duracion_segundos) || 210));
    const pasos = Array.isArray(pasos_clave)
      ? pasos_clave
      : typeof pasos_clave === 'string' && pasos_clave.trim()
      ? pasos_clave.split('\n').map((s) => s.trim()).filter(Boolean)
      : ['Verificar equipo de protección personal', 'Seguir secuencia de operación segura'];

    const targetEmpresa = empresa_id || demoStore.empresas[0]._id;

    if (getConnectionStatus()) {
      const nuevo = await Video.create({
        titulo,
        descripcion,
        categoria: categoria || 'Capacitación Operativa',
        maquina_area,
        duracion_segundos: duracion,
        url_video: finalUrl,
        pasos_clave: pasos,
        empresa_id: targetEmpresa,
        subido_por,
      });
      return res.status(201).json(nuevo);
    }

    const nuevo = {
      _id: makeId(),
      titulo,
      descripcion,
      categoria: categoria || 'Capacitación Operativa',
      maquina_area,
      duracion_segundos: duracion,
      url_video: finalUrl,
      miniatura_url: '',
      pasos_clave: pasos,
      empresa_id: targetEmpresa,
      subido_por: subido_por || demoStore.usuarios[0]._id,
      activo: true,
      creado_en: new Date().toISOString(),
    };
    demoStore.videos.unshift(nuevo);
    res.status(201).json(nuevo);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/videos/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (getConnectionStatus()) {
      const deleted = await Video.findByIdAndDelete(id);
      if (!deleted) return res.status(404).json({ error: 'Video no encontrado' });
      await CodigoQR.deleteMany({ video_id: id });
      return res.json({ ok: true, message: 'Video y QRs asociados eliminados' });
    }

    const idx = demoStore.videos.findIndex((v) => v._id === id);
    if (idx === -1) return res.status(404).json({ error: 'Video no encontrado' });
    demoStore.videos.splice(idx, 1);
    demoStore.codigos_qr = demoStore.codigos_qr.filter((q) => q.video_id !== id);
    res.json({ ok: true, message: 'Video eliminado correctamente' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// COLECCIÓN 4: CÓDIGOS QR
// ==========================================
router.get('/codigos-qr', async (req, res) => {
  try {
    if (getConnectionStatus()) {
      const qrs = await CodigoQR.find({ activo: true }).populate('video_id').sort({ creado_en: -1 });
      const enriched = await Promise.all(
        qrs.map(async (q) => {
          const obj = q.toObject();
          if (!obj.qr_data_url) {
            obj.qr_data_url = await QRCode.toDataURL(buildQrTargetUrl(req, obj.codigo), {
              color: { dark: '#001E2B', light: '#FFFFFF' },
              width: 280,
              margin: 2,
            });
          }
          return obj;
        })
      );
      return res.json(enriched);
    }

    const enriched = await Promise.all(
      demoStore.codigos_qr.map(async (q) => {
        const video = demoStore.videos.find((v) => v._id === q.video_id) || null;
        const qr_data_url =
          q.qr_data_url ||
          (await QRCode.toDataURL(buildQrTargetUrl(req, q.codigo), {
            color: { dark: '#001E2B', light: '#FFFFFF' },
            width: 280,
            margin: 2,
          }));
        return { ...q, video, qr_data_url };
      })
    );
    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/codigos-qr/resolver/:codigo', async (req, res) => {
  try {
    const code = decodeURIComponent(req.params.codigo).trim().toUpperCase();

    if (getConnectionStatus()) {
      const qr = await CodigoQR.findOne({ codigo: code, activo: true }).populate('video_id');
      if (!qr || !qr.video_id) {
        return res.status(404).json({ error: 'Código QR no encontrado o video no disponible' });
      }
      qr.escaneos_totales += 1;
      await qr.save();
      return res.json({ qr, video: qr.video_id });
    }

    const qr = demoStore.codigos_qr.find((q) => q.codigo.toUpperCase() === code && q.activo);
    if (!qr) return res.status(404).json({ error: 'Código QR no encontrado' });

    const video = demoStore.videos.find((v) => v._id === qr.video_id);
    if (!video) return res.status(404).json({ error: 'Video asociado no encontrado' });

    qr.escaneos_totales += 1;
    res.json({ qr, video });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/codigos-qr', async (req, res) => {
  try {
    const { codigo, etiqueta_ubicacion, area, video_id, empresa_id } = req.body;
    if (!etiqueta_ubicacion || !video_id) {
      return res.status(400).json({ error: 'Ubicación y video asociado son obligatorios' });
    }

    const generatedCode = (codigo || `QR-${Date.now().toString(36).toUpperCase()}`).trim().toUpperCase();
    const targetUrl = buildQrTargetUrl(req, generatedCode);
    const qr_data_url = await QRCode.toDataURL(targetUrl, {
      color: { dark: '#001E2B', light: '#FFFFFF' },
      width: 320,
      margin: 2,
    });

    const targetEmpresa = empresa_id || demoStore.empresas[0]._id;

    if (getConnectionStatus()) {
      const nuevo = await CodigoQR.create({
        codigo: generatedCode,
        etiqueta_ubicacion,
        area: area || 'Planta Principal',
        video_id,
        empresa_id: targetEmpresa,
        qr_data_url,
      });
      return res.status(201).json(nuevo);
    }

    const nuevo = {
      _id: makeId(),
      codigo: generatedCode,
      etiqueta_ubicacion,
      area: area || 'Planta Principal',
      video_id,
      empresa_id: targetEmpresa,
      qr_data_url,
      escaneos_totales: 0,
      activo: true,
      creado_en: new Date().toISOString(),
    };
    demoStore.codigos_qr.unshift(nuevo);
    const video = demoStore.videos.find((v) => v._id === video_id) || null;
    res.status(201).json({ ...nuevo, video });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/codigos-qr/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (getConnectionStatus()) {
      const deleted = await CodigoQR.findByIdAndDelete(id);
      if (!deleted) return res.status(404).json({ error: 'QR no encontrado' });
      return res.json({ ok: true });
    }
    const idx = demoStore.codigos_qr.findIndex((q) => q._id === id);
    if (idx === -1) return res.status(404).json({ error: 'QR no encontrado' });
    demoStore.codigos_qr.splice(idx, 1);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// COLECCIÓN 5: HISTORIAL VIDEOS VISTOS
// ==========================================
router.get('/historial', async (req, res) => {
  try {
    const { usuario_id } = req.query;

    if (getConnectionStatus()) {
      const filter = usuario_id ? { usuario_id } : {};
      const historial = await HistorialVideoVisto.find(filter)
        .populate('usuario_id', 'nombre puesto area rol')
        .populate('video_id', 'titulo categoria maquina_area duracion_segundos')
        .populate('codigo_qr_id', 'codigo etiqueta_ubicacion')
        .sort({ visto_en: -1 });
      return res.json(historial);
    }

    let list = demoStore.historial_videos_vistos;
    if (usuario_id) {
      list = list.filter((h) => h.usuario_id === usuario_id);
    }
    const enriched = list
      .map((h) => ({
        ...h,
        usuario: demoStore.usuarios.find((u) => u._id === h.usuario_id) || null,
        video: demoStore.videos.find((v) => v._id === h.video_id) || null,
        codigo_qr: demoStore.codigos_qr.find((q) => q._id === h.codigo_qr_id) || null,
      }))
      .sort((a, b) => new Date(b.visto_en) - new Date(a.visto_en));

    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/historial', async (req, res) => {
  try {
    const { usuario_id, video_id, codigo_qr_id, empresa_id, progreso_porcentaje, dispositivo } = req.body;
    if (!usuario_id || !video_id) {
      return res.status(400).json({ error: 'usuario_id y video_id son obligatorios' });
    }

    const progreso = Math.min(100, Math.max(0, Number(progreso_porcentaje) || 0));
    const completado = progreso >= 90;
    const targetEmpresa = empresa_id || demoStore.empresas[0]._id;

    if (getConnectionStatus()) {
      const registro = await HistorialVideoVisto.create({
        usuario_id,
        video_id,
        codigo_qr_id: codigo_qr_id || null,
        empresa_id: targetEmpresa,
        progreso_porcentaje: progreso,
        completado,
        dispositivo: dispositivo || 'PWA Móvil',
      });
      return res.status(201).json(registro);
    }

    const registro = {
      _id: makeId(),
      usuario_id,
      video_id,
      codigo_qr_id: codigo_qr_id || null,
      empresa_id: targetEmpresa,
      progreso_porcentaje: progreso,
      completado,
      dispositivo: dispositivo || 'PWA Móvil',
      visto_en: new Date().toISOString(),
    };
    demoStore.historial_videos_vistos.unshift(registro);
    res.status(201).json(registro);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
