const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');

const { getConnectionStatus } = require('../config/db');
const { demoStore, makeId } = require('../data/store');

const Empresa = require('../models/Empresa');
const Usuario = require('../models/Usuario');
const Video = require('../models/Video');
const CodigoQR = require('../models/CodigoQR');
const HistorialVideoVisto = require('../models/HistorialVideoVisto');

const router = express.Router();

// Cargar la imagen de tuerca en Base64 para el centro del Código QR (API qr.io)
function getTuercaBase64() {
  try {
    const imgPath = path.join(__dirname, '..', 'public', 'icons', 'tuerca-qr.jpg');
    if (fs.existsSync(imgPath)) {
      const b64 = fs.readFileSync(imgPath).toString('base64');
      return `data:image/jpeg;base64,${b64}`;
    }
  } catch (_) {}
  return 'none';
}

const PUBLIC_APP_URL = (process.env.PUBLIC_APP_URL || 'https://gear-stream.vercel.app').replace(/\/+$/, '');

function buildQrTargetUrl(req, codigo) {
  return `${PUBLIC_APP_URL}/pwa.html?qr=${encodeURIComponent(codigo)}`;
}

function resolveQrVideoUrl(video, req, codigo) {
  return buildQrTargetUrl(req, codigo);
}

// Generación de Código QR azul con la tuerca al centro usando QR.io API (https://qr.io/es/documentacion-api)
async function generateBlueNutQR({ targetUrl, title }) {
  const apiKey = (process.env.QR_IO_API_KEY || '').trim();
  const logoBase64 = getTuercaBase64();

  if (apiKey) {
    try {
      const response = await fetch('https://api.qr.io/v1/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apikey: apiKey,
          data: targetUrl,
          qrtype: 'static',
          title: title || 'GearStream QR',
          transparent: 'off',
          backcolor: '#ffffff',
          frontcolor: '#2D82EE',
          marker_out_color: '#4D52F4',
          marker_in_color: '#0EB3E8',
          pattern: 'default',
          marker: 'default',
          marker_in: 'default',
          optionlogo: logoBase64,
        }),
      });

      const result = await response.json();
      if (response.ok && (result.image || result.svg || result.url || result.qr)) {
        return {
          url_imagen: result.image || result.url || result.qr || result.svg,
          from_qrio: true,
        };
      }
    } catch (err) {
      console.warn('[QR.io] Fallback local por error en API:', err.message);
    }
  }

  // Fallback local en azul (#2D82EE) con alta corrección de error ('H') para soportar el logo de tuerca al centro
  const dataUrl = await QRCode.toDataURL(targetUrl, {
    errorCorrectionLevel: 'H',
    color: { dark: '#2D82EE', light: '#FFFFFF' },
    width: 320,
    margin: 2,
  });

  return { url_imagen: dataUrl, from_qrio: false };
}

// Permisos según los 4 roles definidos
function getDefaultPermissions(rol) {
  switch (rol) {
    case 'gerente_area':
      return {
        ver_videos: true,
        escanear_qr: true,
        subir_videos: true,
        eliminar_videos: true,
        generar_qr: true,
        gestionar_usuarios: true,
        eliminar_usuarios: true,
      };
    case 'rh':
      return {
        ver_videos: true,
        escanear_qr: true,
        subir_videos: true,
        eliminar_videos: true,
        generar_qr: true,
        gestionar_usuarios: false,
        eliminar_usuarios: false,
      };
    case 'becario':
    case 'empleado':
    default:
      return {
        ver_videos: true,
        escanear_qr: true,
        subir_videos: false,
        eliminar_videos: false,
        generar_qr: false,
        gestionar_usuarios: false,
        eliminar_usuarios: false,
      };
  }
}

router.get('/health', (req, res) => {
  res.json({
    ok: true,
    mongodb_connected: getConnectionStatus(),
    qrio_configured: Boolean((process.env.QR_IO_API_KEY || '').trim()),
    collections: ['usuarios', 'empresas', 'videos', 'codigos_qr', 'historial_videos_vistos'],
  });
});

function generateTempPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = (len) =>
    Array.from({ length: len }, () => chars[crypto.randomInt(0, chars.length)]).join('');
  return `GS-${part(4)}-${part(4)}`;
}

// ==========================================
// AUTENTICACIÓN Y CAMBIO OBLIGATORIO DE CONTRASEÑA
// ==========================================
const MAX_LOGIN_ATTEMPTS = 4;
const LOGIN_LOCK_MS = 5 * 60 * 1000; // 5 minutos de bloqueo tras 4 intentos fallidos
const loginAttemptsStore = new Map();

function getLoginAttemptKey(req, correo) {
  const forwarded = (req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = forwarded || req.ip || req.socket?.remoteAddress || 'unknown';
  return `${ip}:${correo || 'anon'}`;
}

function getActiveLoginLock(key) {
  const entry = loginAttemptsStore.get(key);
  if (!entry) return null;
  if (entry.lockedUntil && Date.now() >= entry.lockedUntil) {
    loginAttemptsStore.delete(key);
    return null;
  }
  return entry;
}

function registerFailedLogin(key) {
  const current = getActiveLoginLock(key) || { count: 0, lockedUntil: 0 };
  current.count += 1;
  if (current.count >= MAX_LOGIN_ATTEMPTS) {
    current.lockedUntil = Date.now() + LOGIN_LOCK_MS;
  }
  loginAttemptsStore.set(key, current);
  return current;
}

router.post('/auth/login', async (req, res) => {
  try {
    const correo = (req.body.correo || '').trim().toLowerCase();
    const password = (req.body.contraseña || req.body.password || '').trim();
    if (!correo || !password) {
      return res.status(400).json({ error: 'Ingresa tu correo y contraseña' });
    }

    const attemptKey = getLoginAttemptKey(req, correo);
    const activeEntry = getActiveLoginLock(attemptKey);
    if (activeEntry && activeEntry.lockedUntil && Date.now() < activeEntry.lockedUntil) {
      const retryAfterSeconds = Math.ceil((activeEntry.lockedUntil - Date.now()) / 1000);
      return res.status(429).json({
        error: `Límite de ${MAX_LOGIN_ATTEMPTS} intentos alcanzado. Espera ${Math.ceil(retryAfterSeconds / 60)} min para volver a intentar.`,
        locked: true,
        remaining_attempts: 0,
        retry_after_seconds: retryAfterSeconds,
      });
    }

    let user = null;
    if (getConnectionStatus()) {
      user = await Usuario.findOne({ correo }).populate('empresa_id', 'nombre');
    } else {
      user = demoStore.usuarios.find((u) => u.correo.toLowerCase() === correo) || null;
    }

    if (!user || (user.contraseña && user.contraseña !== password)) {
      const updated = registerFailedLogin(attemptKey);
      const remaining = Math.max(0, MAX_LOGIN_ATTEMPTS - updated.count);
      if (remaining === 0) {
        const retryAfterSeconds = Math.ceil(LOGIN_LOCK_MS / 1000);
        return res.status(429).json({
          error: `Has alcanzado el límite de ${MAX_LOGIN_ATTEMPTS} intentos. Intenta nuevamente en 5 minutos.`,
          locked: true,
          remaining_attempts: 0,
          retry_after_seconds: retryAfterSeconds,
        });
      }
      return res.status(401).json({
        error: `Correo o contraseña incorrectos. Te quedan ${remaining} intento(s).`,
        remaining_attempts: remaining,
      });
    }

    loginAttemptsStore.delete(attemptKey);

    const safeUser = user.toObject ? user.toObject() : { ...user };
    delete safeUser.contraseña;

    res.json({
      ok: true,
      debe_cambiar_password: Boolean(user.debe_cambiar_password),
      usuario: safeUser,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/auth/cambiar-password', async (req, res) => {
  try {
    const { usuario_id, nueva_contraseña } = req.body;
    if (!usuario_id || !nueva_contraseña || nueva_contraseña.length < 6) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres' });
    }

    if (getConnectionStatus()) {
      const updated = await Usuario.findByIdAndUpdate(
        usuario_id,
        { contraseña: nueva_contraseña, debe_cambiar_password: false },
        { new: true }
      ).populate('empresa_id', 'nombre');
      if (!updated) return res.status(404).json({ error: 'Usuario no encontrado' });
      const safe = updated.toObject();
      delete safe.contraseña;
      return res.json({ ok: true, usuario: safe });
    }

    const user = demoStore.usuarios.find((u) => u._id === usuario_id);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
    user.contraseña = nueva_contraseña;
    user.debe_cambiar_password = false;
    const safe = { ...user };
    delete safe.contraseña;
    res.json({ ok: true, usuario: safe });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// COLECCIÓN 2: EMPRESAS
// ==========================================
router.get('/empresas', async (req, res) => {
  try {
    if (getConnectionStatus()) {
      const empresas = await Empresa.find();
      return res.json(empresas);
    }
    res.json(demoStore.empresas);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/empresas', async (req, res) => {
  try {
    const { nombre, direccion, correo, telefono, industria, plan } = req.body;
    if (!nombre) return res.status(400).json({ error: 'El nombre de la empresa es obligatorio' });

    if (getConnectionStatus()) {
      const nueva = await Empresa.create({ nombre, direccion, correo, telefono, industria, plan, estado: true });
      return res.status(201).json(nueva);
    }

    const nueva = {
      _id: makeId(),
      nombre,
      direccion: direccion || '',
      correo: correo || '',
      telefono: telefono || '',
      industria: industria || 'Manufactura',
      plan: plan || '1 Mes',
      estado: true,
    };
    demoStore.empresas.unshift(nueva);
    res.status(201).json(nueva);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// COLECCIÓN 1: USUARIOS (Empleado, Becario, RH, Gerente de Área)
// ==========================================
router.get('/usuarios', async (req, res) => {
  try {
    if (getConnectionStatus()) {
      const usuarios = await Usuario.find().populate('empresa_id', 'nombre').sort({ fecha_registro: -1 });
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
    const { nombre, correo, contraseña, rol, puesto, area, empresa_id, permisos } = req.body;
    if (!nombre || !correo) {
      return res.status(400).json({ error: 'Nombre y correo son obligatorios' });
    }

    const userRole = rol || 'empleado';
    const defaultPermisos = getDefaultPermissions(userRole);
    const isAutoGenerated = !contraseña || !contraseña.trim();
    const finalPassword = isAutoGenerated ? generateTempPassword() : contraseña.trim();
    const mustChangePassword = isAutoGenerated;

    let targetEmpresa = empresa_id;
    if (!targetEmpresa) {
      if (getConnectionStatus()) {
        const firstEmp = await Empresa.findOne();
        if (firstEmp) targetEmpresa = firstEmp._id;
      } else {
        targetEmpresa = demoStore.empresas[0]._id;
      }
    }

    if (getConnectionStatus()) {
      const nuevo = await Usuario.create({
        empresa_id: targetEmpresa,
        nombre,
        correo,
        contraseña: finalPassword,
        debe_cambiar_password: mustChangePassword,
        rol: userRole,
        puesto: puesto || 'Colaborador',
        area: area || 'Producción',
        permisos: permisos || defaultPermisos,
        fecha_registro: new Date(),
        estado: true,
      });
      const populated = await Usuario.findById(nuevo._id).populate('empresa_id', 'nombre');
      const obj = populated.toObject();
      delete obj.contraseña;
      return res.status(201).json({
        ...obj,
        ...(isAutoGenerated && { temp_password: finalPassword }),
      });
    }

    const existe = demoStore.usuarios.find((u) => u.correo.toLowerCase() === correo.toLowerCase());
    if (existe) {
      return res.status(409).json({ error: 'Ya existe un usuario con ese correo' });
    }

    const nuevo = {
      _id: makeId(),
      empresa_id: targetEmpresa,
      nombre,
      correo,
      contraseña: finalPassword,
      debe_cambiar_password: mustChangePassword,
      rol: userRole,
      puesto: puesto || 'Colaborador',
      area: area || 'Producción',
      permisos: permisos || defaultPermisos,
      fecha_registro: new Date().toISOString(),
      estado: true,
    };
    demoStore.usuarios.unshift(nuevo);
    const safeNew = { ...nuevo };
    delete safeNew.contraseña;
    res.status(201).json({
      ...safeNew,
      ...(isAutoGenerated && { temp_password: finalPassword }),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/usuarios/:id/permisos', async (req, res) => {
  try {
    const { id } = req.params;
    const { permisos, rol, estado } = req.body;

    if (getConnectionStatus()) {
      const user = await Usuario.findById(id);
      if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

      if (rol) {
        user.rol = rol;
        if (!permisos) user.permisos = getDefaultPermissions(rol);
      }
      if (permisos) {
        user.permisos = { ...user.permisos.toObject(), ...permisos };
      }
      if (typeof estado === 'boolean') user.estado = estado;
      await user.save();
      return res.json(user);
    }

    const user = demoStore.usuarios.find((u) => u._id === id);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
    if (permisos) user.permisos = { ...user.permisos, ...permisos };
    if (rol) {
      user.rol = rol;
      if (!permisos) user.permisos = getDefaultPermissions(rol);
    }
    if (typeof estado === 'boolean') user.estado = estado;
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/usuarios/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (getConnectionStatus()) {
      const deleted = await Usuario.findByIdAndDelete(id);
      if (!deleted) return res.status(404).json({ error: 'Usuario no encontrado' });
      return res.json({ ok: true });
    }
    const idx = demoStore.usuarios.findIndex((u) => u._id === id);
    if (idx === -1) return res.status(404).json({ error: 'Usuario no encontrado' });
    demoStore.usuarios.splice(idx, 1);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/usuarios/:id/reset-password', async (req, res) => {
  try {
    const { id } = req.params;
    const tempPassword = generateTempPassword();

    if (getConnectionStatus()) {
      const user = await Usuario.findById(id);
      if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
      user.contraseña = tempPassword;
      user.debe_cambiar_password = true;
      await user.save();
      return res.json({
        ok: true,
        nombre: user.nombre,
        correo: user.correo,
        temp_password: tempPassword,
      });
    }

    const user = demoStore.usuarios.find((u) => u._id === id);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
    user.contraseña = tempPassword;
    user.debe_cambiar_password = true;
    res.json({
      ok: true,
      nombre: user.nombre,
      correo: user.correo,
      temp_password: tempPassword,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// COLECCIÓN 3: VIDEOS (Google Drive URL en MongoDB)
// ==========================================
router.get('/videos', async (req, res) => {
  try {
    const includeDisabled = req.query.incluir_deshabilitados === 'true';
    if (getConnectionStatus()) {
      const filter = includeDisabled ? {} : { estado: true };
      const videos = await Video.find(filter).sort({ fecha_publicacion: -1 });
      return res.json(videos);
    }
    const list = includeDisabled ? demoStore.videos : demoStore.videos.filter((v) => v.estado);
    res.json([...list].sort((a, b) => new Date(b.fecha_publicacion) - new Date(a.fecha_publicacion)));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/videos', async (req, res) => {
  try {
    const {
      titulo,
      descripcion,
      categoria,
      maquina_area,
      url_video,
      drive_url,
      drive_folder_url,
      pasos_clave,
      empresa_id,
      subido_por,
    } = req.body;

    const finalDriveUrl = (drive_url || url_video || '').trim();
    if (!titulo || !descripcion || !maquina_area || !finalDriveUrl) {
      return res.status(400).json({
        error: 'Título, descripción, máquina/área y la URL de Google Drive son obligatorios',
      });
    }

    const pasos = Array.isArray(pasos_clave)
      ? pasos_clave
      : typeof pasos_clave === 'string' && pasos_clave.trim()
      ? pasos_clave.split('\n').map((s) => s.trim()).filter(Boolean)
      : ['Verificar equipo de protección personal', 'Seguir secuencia de operación segura'];

    let targetEmpresa = empresa_id;
    if (!targetEmpresa) {
      if (getConnectionStatus()) {
        const firstEmp = await Empresa.findOne();
        if (firstEmp) targetEmpresa = firstEmp._id;
      } else {
        targetEmpresa = demoStore.empresas[0]._id;
      }
    }

    if (getConnectionStatus()) {
      const nuevo = await Video.create({
        empresa_id: targetEmpresa,
        subido_por,
        titulo,
        descripcion,
        url_video: finalDriveUrl,
        drive_url: finalDriveUrl,
        drive_folder_url: drive_folder_url || '',
        categoria: categoria || 'Capacitación Operativa',
        maquina_area,
        pasos_clave: pasos,
        fecha_publicacion: new Date(),
        estado: true,
      });
      return res.status(201).json(nuevo);
    }

    const nuevo = {
      _id: makeId(),
      empresa_id: targetEmpresa,
      subido_por: subido_por || demoStore.usuarios[0]._id,
      titulo,
      descripcion,
      url_video: finalDriveUrl,
      drive_url: finalDriveUrl,
      drive_folder_url: drive_folder_url || 'https://drive.google.com/drive/folders/1CapacitacionPlantaAtlas',
      categoria: categoria || 'Capacitación Operativa',
      maquina_area,
      pasos_clave: pasos,
      fecha_publicacion: new Date().toISOString(),
      estado: true,
    };
    demoStore.videos.unshift(nuevo);
    res.status(201).json(nuevo);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/videos/:id/estado', async (req, res) => {
  try {
    const { id } = req.params;
    const nextEstado = typeof req.body.estado === 'boolean' ? req.body.estado : req.body.activo;

    if (getConnectionStatus()) {
      const current = await Video.findById(id);
      if (!current) return res.status(404).json({ error: 'Video no encontrado' });
      current.estado = typeof nextEstado === 'boolean' ? nextEstado : !current.estado;
      await current.save();
      return res.json(current);
    }

    const video = demoStore.videos.find((v) => v._id === id);
    if (!video) return res.status(404).json({ error: 'Video no encontrado' });
    video.estado = typeof nextEstado === 'boolean' ? nextEstado : !video.estado;
    res.json(video);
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
      return res.json({ ok: true });
    }

    const idx = demoStore.videos.findIndex((v) => v._id === id);
    if (idx === -1) return res.status(404).json({ error: 'Video no encontrado' });
    demoStore.videos.splice(idx, 1);
    demoStore.codigos_qr = demoStore.codigos_qr.filter((q) => q.video_id !== id);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// COLECCIÓN 4: CÓDIGOS QR (API QR.io azul + tuerca central)
// ==========================================
router.get('/codigos-qr', async (req, res) => {
  try {
    if (getConnectionStatus()) {
      const qrs = await CodigoQR.find({ estado: true }).populate('video_id').sort({ fecha_creacion: -1 });
      const enriched = await Promise.all(
        qrs.map(async (q) => {
          const targetUrl = resolveQrVideoUrl(q.video_id, req, q.codigo);
          if (!q.url_imagen || q.target_url !== targetUrl) {
            const generated = await generateBlueNutQR({
              targetUrl,
              title: q.ubicacion_maquina || q.codigo,
            });
            q.url_imagen = generated.url_imagen;
            q.target_url = targetUrl;
            await q.save();
          }
          const obj = q.toObject();
          obj.target_url = targetUrl;
          return obj;
        })
      );
      return res.json(enriched);
    }

    const enriched = await Promise.all(
      demoStore.codigos_qr.map(async (q) => {
        const video = demoStore.videos.find((v) => v._id === q.video_id) || null;
        const targetUrl = resolveQrVideoUrl(video, req, q.codigo);
        let from_qrio = false;
        if (!q.url_imagen || q.target_url !== targetUrl) {
          const generated = await generateBlueNutQR({
            targetUrl,
            title: q.ubicacion_maquina || q.codigo,
          });
          q.url_imagen = generated.url_imagen;
          q.target_url = targetUrl;
          from_qrio = generated.from_qrio;
        }
        return { ...q, video, url_imagen: q.url_imagen, from_qrio, target_url: targetUrl };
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
    const requesterEmpresaId = String(req.query.empresa_id || req.headers['x-empresa-id'] || '').trim();

    if (getConnectionStatus()) {
      const qr = await CodigoQR.findOne({ codigo: code, estado: true }).populate('video_id');
      if (!qr || !qr.video_id || qr.video_id.estado === false) {
        return res.status(404).json({ error: 'El video no está disponible.' });
      }
      const qrCompany = String(qr.empresa_id || '');
      const videoCompany = String(qr.video_id.empresa_id || '');
      if (requesterEmpresaId && ((qrCompany && qrCompany !== requesterEmpresaId) || (videoCompany && videoCompany !== requesterEmpresaId))) {
        return res.status(403).json({ error: 'El video no está disponible para tu empresa.' });
      }
      qr.escaneos_totales += 1;
      await qr.save();
      return res.json({ qr, video: qr.video_id });
    }

    const qr = demoStore.codigos_qr.find((q) => q.codigo.toUpperCase() === code && q.estado);
    if (!qr) return res.status(404).json({ error: 'El video no está disponible.' });

    const video = demoStore.videos.find((v) => v._id === qr.video_id);
    if (!video || video.estado === false) {
      return res.status(404).json({ error: 'El video no está disponible.' });
    }
    const qrCompany = String(qr.empresa_id || '');
    const videoCompany = String(video.empresa_id || '');
    if (requesterEmpresaId && ((qrCompany && qrCompany !== requesterEmpresaId) || (videoCompany && videoCompany !== requesterEmpresaId))) {
      return res.status(403).json({ error: 'El video no está disponible para tu empresa.' });
    }

    qr.escaneos_totales += 1;
    res.json({ qr, video });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/codigos-qr', async (req, res) => {
  try {
    const { codigo, ubicacion_maquina, etiqueta_ubicacion, maquina, area, video_id, empresa_id } = req.body;
    const ubicacion = (ubicacion_maquina || etiqueta_ubicacion || '').trim();
    if (!ubicacion || !video_id) {
      return res.status(400).json({ error: 'Ubicación de máquina y video asociado son obligatorios' });
    }

    let videoDoc = null;
    if (getConnectionStatus()) {
      videoDoc = await Video.findById(video_id);
    } else {
      videoDoc = demoStore.videos.find((v) => v._id === video_id) || null;
    }
    if (!videoDoc) {
      return res.status(404).json({ error: 'El video asociado no existe' });
    }

    const generatedCode = (codigo || `QR-${Date.now().toString(36).toUpperCase()}`).trim().toUpperCase();
    const targetUrl = resolveQrVideoUrl(videoDoc, req, generatedCode);
    const { url_imagen, from_qrio } = await generateBlueNutQR({
      targetUrl,
      title: `${generatedCode} - ${ubicacion}`,
    });

    let targetEmpresa = empresa_id || videoDoc.empresa_id;
    if (!targetEmpresa) {
      if (getConnectionStatus()) {
        const firstEmp = await Empresa.findOne();
        if (firstEmp) targetEmpresa = firstEmp._id;
      } else {
        targetEmpresa = demoStore.empresas[0]._id;
      }
    }

    if (getConnectionStatus()) {
      const nuevo = await CodigoQR.create({
        empresa_id: targetEmpresa,
        video_id,
        codigo: generatedCode,
        url_imagen,
        target_url: targetUrl,
        ubicacion_maquina: ubicacion,
        maquina: maquina || ubicacion,
        area: area || 'Planta Principal',
        escaneos_totales: 0,
        fecha_creacion: new Date(),
        estado: true,
      });
      const populated = await CodigoQR.findById(nuevo._id).populate('video_id');
      return res.status(201).json({ ...populated.toObject(), from_qrio, target_url: targetUrl });
    }

    const nuevo = {
      _id: makeId(),
      empresa_id: targetEmpresa,
      video_id,
      codigo: generatedCode,
      url_imagen,
      target_url: targetUrl,
      ubicacion_maquina: ubicacion,
      maquina: maquina || ubicacion,
      area: area || 'Planta Principal',
      escaneos_totales: 0,
      fecha_creacion: new Date().toISOString(),
      estado: true,
    };
    demoStore.codigos_qr.unshift(nuevo);
    res.status(201).json({ ...nuevo, video: videoDoc, from_qrio, target_url: targetUrl });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/codigos-qr/:id/regenerar', async (req, res) => {
  try {
    const { id } = req.params;
    if (getConnectionStatus()) {
      const qr = await CodigoQR.findById(id).populate('video_id');
      if (!qr) return res.status(404).json({ error: 'Código QR no encontrado' });
      const targetUrl = resolveQrVideoUrl(qr.video_id, req, qr.codigo);
      const { url_imagen, from_qrio } = await generateBlueNutQR({
        targetUrl,
        title: `${qr.codigo} - ${qr.ubicacion_maquina || qr.maquina || ''}`,
      });
      qr.url_imagen = url_imagen;
      qr.target_url = targetUrl;
      await qr.save();
      return res.json({ ...qr.toObject(), from_qrio, target_url: targetUrl });
    }

    const qr = demoStore.codigos_qr.find((q) => q._id === id);
    if (!qr) return res.status(404).json({ error: 'Código QR no encontrado' });
    const video = demoStore.videos.find((v) => v._id === qr.video_id) || null;
    const targetUrl = resolveQrVideoUrl(video, req, qr.codigo);
    const { url_imagen, from_qrio } = await generateBlueNutQR({
      targetUrl,
      title: `${qr.codigo} - ${qr.ubicacion_maquina || qr.maquina || ''}`,
    });
    qr.url_imagen = url_imagen;
    qr.target_url = targetUrl;
    res.json({ ...qr, video, from_qrio, target_url: targetUrl });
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
// COLECCIÓN 5: HISTORIAL VIDEOS VISTOS + ESTADÍSTICAS SEMANALES
// ==========================================
router.get('/historial', async (req, res) => {
  try {
    const { usuario_id } = req.query;

    if (getConnectionStatus()) {
      const filter = usuario_id ? { usuario_id } : {};
      const historial = await HistorialVideoVisto.find(filter)
        .populate('usuario_id', 'nombre puesto area rol')
        .populate('video_id', 'titulo categoria maquina_area')
        .populate('codigo_qr_id', 'codigo ubicacion_maquina')
        .sort({ fecha_inicio: -1 });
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
      .sort((a, b) => new Date(b.fecha_inicio) - new Date(a.fecha_inicio));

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

    let targetEmpresa = empresa_id;
    if (!targetEmpresa && !getConnectionStatus()) {
      targetEmpresa = demoStore.empresas[0]._id;
    }

    if (getConnectionStatus()) {
      const registro = await HistorialVideoVisto.create({
        usuario_id,
        video_id,
        codigo_qr_id: codigo_qr_id || null,
        empresa_id: targetEmpresa,
        progreso_porcentaje: progreso,
        completado,
        dispositivo: dispositivo || 'Web',
        fecha_inicio: new Date(),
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
      dispositivo: dispositivo || 'Web',
      fecha_inicio: new Date().toISOString(),
    };
    demoStore.historial_videos_vistos.unshift(registro);
    res.status(201).json(registro);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/stats/semanal', async (req, res) => {
  try {
    let historyList = [];
    let videosList = [];
    let qrsList = [];
    let usersList = [];

    if (getConnectionStatus()) {
      historyList = await HistorialVideoVisto.find()
        .populate('video_id', 'categoria titulo')
        .populate('usuario_id', 'rol nombre');
      videosList = await Video.find();
      qrsList = await CodigoQR.find().populate('video_id', 'titulo maquina_area');
      usersList = await Usuario.find();
    } else {
      historyList = demoStore.historial_videos_vistos.map((h) => ({
        ...h,
        video: demoStore.videos.find((v) => v._id === h.video_id) || null,
        usuario: demoStore.usuarios.find((u) => u._id === h.usuario_id) || null,
      }));
      videosList = demoStore.videos;
      qrsList = demoStore.codigos_qr.map((q) => ({
        ...q,
        video: demoStore.videos.find((v) => v._id === q.video_id) || null,
      }));
      usersList = demoStore.usuarios;
    }

    const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const now = new Date();
    const daily = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const dayKey = d.toISOString().slice(0, 10);
      const matches = historyList.filter(
        (h) => new Date(h.fecha_inicio || h.visto_en).toISOString().slice(0, 10) === dayKey
      );
      const completed = matches.filter((h) => h.completado).length;
      const inProgress = matches.length - completed;
      daily.push({
        label: dayNames[d.getDay()],
        date: dayKey,
        total: matches.length,
        completados: completed,
        en_progreso: inProgress,
      });
    }

    const catMap = {};
    videosList.forEach((v) => {
      catMap[v.categoria] = { categoria: v.categoria, vistas: 0, sumaProgreso: 0 };
    });
    historyList.forEach((h) => {
      const cat = h.video?.categoria || h.video_id?.categoria || 'General';
      if (!catMap[cat]) catMap[cat] = { categoria: cat, vistas: 0, sumaProgreso: 0 };
      catMap[cat].vistas += 1;
      catMap[cat].sumaProgreso += h.progreso_porcentaje || (h.completado ? 100 : 50);
    });

    const categorias = Object.values(catMap).map((c) => ({
      categoria: c.categoria,
      vistas: c.vistas,
      promedio: c.vistas ? Math.round(c.sumaProgreso / c.vistas) : 0,
    }));

    const maquinas_top = [...qrsList]
      .sort((a, b) => (b.escaneos_totales || 0) - (a.escaneos_totales || 0))
      .slice(0, 5)
      .map((q) => ({
        codigo: q.codigo,
        maquina: q.ubicacion_maquina || q.maquina || q.codigo,
        area: q.area || 'Planta',
        escaneos: q.escaneos_totales || 0,
        video: q.video?.titulo || q.video_id?.titulo || 'Video vinculado',
      }));

    const devCounts = { Android: 0, iOS: 0, Web: 0 };
    historyList.forEach((h) => {
      const d = (h.dispositivo || '').toLowerCase();
      if (d.includes('android')) devCounts.Android += 1;
      else if (d.includes('ios')) devCounts.iOS += 1;
      else devCounts.Web += 1;
    });

    const rolMap = { empleado: 0, becario: 0, rh: 0, gerente_area: 0 };
    usersList.forEach((u) => {
      if (rolMap[u.rol] !== undefined) rolMap[u.rol] += 1;
    });

    const totalVistas = historyList.length;
    const totalCompletados = historyList.filter((h) => h.completado).length;
    const tasaCompletado = totalVistas ? Math.round((totalCompletados / totalVistas) * 100) : 0;
    const totalEscaneos = qrsList.reduce((acc, q) => acc + (q.escaneos_totales || 0), 0);

    res.json({
      daily,
      categorias,
      maquinas_top,
      uso_dispositivos: devCounts,
      usuarios_por_rol: rolMap,
      resumen: {
        total_vistas: totalVistas,
        completados: totalCompletados,
        tasa_completado: tasaCompletado,
        total_escaneos: totalEscaneos,
        videos_activos: videosList.filter((v) => v.estado !== false).length,
        videos_deshabilitados: videosList.filter((v) => v.estado === false).length,
        total_usuarios: usersList.length,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
