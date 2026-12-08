const state = {
  usuarios: [],
  activeUser: null,
  qrs: [],
  currentVideo: null,
  currentQr: null,
  cameraStream: null,
  scanTimer: null,
  lastProgressLogged: 0,
};

// Registro de Service Worker para PWA
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

// Instalación PWA
let deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  const btn = document.getElementById('installPwaBtn');
  btn.style.display = 'inline-flex';
  btn.onclick = async () => {
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    btn.style.display = 'none';
  };
});

function showToast(msg) {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function formatDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s} min`;
}

function switchView(viewName) {
  document.querySelectorAll('.view-section').forEach((s) => s.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
  document.getElementById(`view-${viewName}`).classList.add('active');
  const btn = document.querySelector(`.nav-btn[data-view="${viewName}"]`);
  if (btn) btn.classList.add('active');

  if (viewName === 'history') {
    loadHistory();
  }
}

async function loadUsers() {
  const res = await fetch('/api/usuarios');
  state.usuarios = await res.json();
  const selector = document.getElementById('userSelector');
  selector.innerHTML = '';

  state.usuarios.forEach((u) => {
    const opt = document.createElement('option');
    opt.value = u._id;
    opt.textContent = `${u.nombre} (${u.rol})`;
    selector.appendChild(opt);
  });

  const savedId = localStorage.getItem('atlas_active_user_id');
  const defaultUser =
    state.usuarios.find((u) => u._id === savedId) ||
    state.usuarios.find((u) => u.rol === 'operador') ||
    state.usuarios[0];

  if (defaultUser) {
    selector.value = defaultUser._id;
    setActiveUser(defaultUser);
  }
}

function setActiveUser(user) {
  state.activeUser = user;
  localStorage.setItem('atlas_active_user_id', user._id);
  document.getElementById('activeUserSubtitle').textContent = `${user.nombre} • ${user.rol}`;

  document.getElementById('activeUserCard').innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:start;">
      <div>
        <div style="font-weight:700; font-size:15px;">${user.nombre}</div>
        <div style="font-size:12.5px; color:var(--atlas-text-muted);">${user.correo}</div>
      </div>
      <span class="badge badge-green">${user.rol}</span>
    </div>
    <div style="margin-top:8px; font-size:13px; color:var(--atlas-text-secondary);">
      <strong>Puesto:</strong> ${user.puesto || 'N/A'} • <strong>Área:</strong> ${user.area || 'N/A'}
    </div>
  `;

  const perms = user.permisos || {};
  const labels = {
    ver_videos: 'Ver videos',
    escanear_qr: 'Escanear QR',
    subir_videos: 'Subir videos',
    eliminar_videos: 'Eliminar videos',
    generar_qr: 'Generar QR',
    gestionar_usuarios: 'Gestionar usuarios',
  };

  document.getElementById('permissionsGrid').innerHTML = Object.entries(labels)
    .map(([key, label]) => {
      const ok = Boolean(perms[key]);
      return `<div class="perm-pill ${ok ? 'granted' : 'denied'}">
        <span>${label}</span>
        <span>${ok ? '✓' : '✕'}</span>
      </div>`;
    })
    .join('');
}

async function loadQRs() {
  const res = await fetch('/api/codigos-qr');
  state.qrs = await res.json();
  document.getElementById('qrCountBadge').textContent = `${state.qrs.length} QRs`;

  const list = document.getElementById('qrQuickList');
  if (!state.qrs.length) {
    list.innerHTML = '<div class="card" style="padding:14px; font-size:13px;">No hay códigos QR registrados aún.</div>';
    return;
  }

  list.innerHTML = state.qrs
    .map(
      (q) => `
      <div class="qr-chip" onclick="resolveQrCode('${q.codigo}')">
        <div>
          <div class="mono" style="font-size:13px; font-weight:700; color:var(--atlas-forest-green);">${q.codigo}</div>
          <div style="font-size:13.5px; font-weight:600;">${q.etiqueta_ubicacion}</div>
          <div style="font-size:12px; color:var(--atlas-text-muted);">${q.video ? q.video.titulo : 'Video vinculado'}</div>
        </div>
        <span class="badge badge-green">Abrir →</span>
      </div>
    `
    )
    .join('');
}

async function resolveQrCode(code) {
  if (!code || !code.trim()) return;
  try {
    const res = await fetch(`/api/codigos-qr/resolver/${encodeURIComponent(code.trim())}`);
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Código QR no válido');
      return;
    }

    stopCamera();
    openVideoPlayer(data.video, data.qr);
    showToast(`QR ${data.qr.codigo} reconocido`);
  } catch (err) {
    showToast('Error al resolver el código QR');
  }
}

function openVideoPlayer(video, qr = null) {
  state.currentVideo = video;
  state.currentQr = qr;
  state.lastProgressLogged = 0;

  document.getElementById('playerEmptyState').style.display = 'none';
  document.getElementById('playerActiveCard').style.display = 'block';

  const videoEl = document.getElementById('microVideo');
  videoEl.src = video.url_video;

  document.getElementById('playerCategory').textContent = video.categoria || 'Microlearning';
  document.getElementById('playerDuration').textContent = formatDuration(video.duracion_segundos || 180);
  document.getElementById('playerTitle').textContent = video.titulo;
  document.getElementById('playerMachine').textContent = `📍 ${video.maquina_area}`;
  document.getElementById('playerDesc').textContent = video.descripcion;

  updateProgressUI(10);
  logWatchProgress(10);

  const stepsEl = document.getElementById('playerSteps');
  const steps = video.pasos_clave || [];
  stepsEl.innerHTML = steps
    .map(
      (step, idx) => `
      <div class="step-item">
        <div class="step-num">${idx + 1}</div>
        <div>${step}</div>
      </div>
    `
    )
    .join('');

  switchView('player');
}

function updateProgressUI(pct) {
  document.getElementById('playerProgressText').textContent = `${pct}%`;
  document.getElementById('playerProgressBar').style.width = `${pct}%`;
}

async function logWatchProgress(pct) {
  if (!state.activeUser || !state.currentVideo) return;
  try {
    await fetch('/api/historial', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        usuario_id: state.activeUser._id,
        video_id: state.currentVideo._id,
        codigo_qr_id: state.currentQr ? state.currentQr._id : null,
        empresa_id: state.activeUser.empresa_id,
        progreso_porcentaje: pct,
        dispositivo: navigator.userAgent.includes('Mobile') ? 'PWA Móvil' : 'PWA Web',
      }),
    });
  } catch (_) {}
}

async function loadHistory() {
  if (!state.activeUser) return;
  const res = await fetch(`/api/historial?usuario_id=${encodeURIComponent(state.activeUser._id)}`);
  const items = await res.json();
  const container = document.getElementById('historyList');

  if (!items.length) {
    container.innerHTML =
      '<div class="card" style="padding:20px; text-align:center; font-size:13.5px; color:var(--atlas-text-muted);">Aún no has visto videos con este operador.</div>';
    return;
  }

  container.innerHTML = items
    .map((h) => {
      const titulo = h.video ? h.video.titulo : h.video_id?.titulo || 'Video eliminado';
      const maquina = h.video ? h.video.maquina_area : h.video_id?.maquina_area || '';
      const fecha = new Date(h.visto_en).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
      return `
      <div class="card" style="padding:14px;">
        <div style="display:flex; justify-content:space-between; align-items:start; gap:8px;">
          <div style="font-weight:700; font-size:14px;">${titulo}</div>
          <span class="badge ${h.completado ? 'badge-green' : 'badge-warn'}">
            ${h.completado ? 'Completado' : `${h.progreso_porcentaje}%`}
          </span>
        </div>
        <div style="font-size:12px; color:var(--atlas-text-muted); margin-top:4px;">
          ${maquina} • Visto: ${fecha}
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${h.progreso_porcentaje}%;"></div>
        </div>
      </div>
    `;
    })
    .join('');
}

// Cámara QR con BarcodeDetector nativo cuando está disponible
async function startCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    state.cameraStream = stream;
    const video = document.getElementById('cameraPreview');
    video.srcObject = stream;
    video.style.display = 'block';
    await video.play();
    document.getElementById('cameraPlaceholder').style.display = 'none';
    document.getElementById('startCameraBtn').style.display = 'none';
    document.getElementById('stopCameraBtn').style.display = 'inline-flex';

    if ('BarcodeDetector' in window) {
      const detector = new BarcodeDetector({ formats: ['qr_code'] });
      state.scanTimer = setInterval(async () => {
        try {
          const codes = await detector.detect(video);
          if (codes.length > 0) {
            const raw = codes[0].rawValue;
            const match = raw.match(/qr=([^&]+)/i);
            const code = match ? decodeURIComponent(match[1]) : raw;
            resolveQrCode(code);
          }
        } catch (_) {}
      }, 600);
    } else {
      showToast('Cámara activa. Si tu navegador no soporta auto-QR, usa el campo manual o la lista.');
    }
  } catch (err) {
    showToast('No se pudo acceder a la cámara. Usa el ingreso manual o toca un QR de la lista.');
  }
}

function stopCamera() {
  if (state.scanTimer) clearInterval(state.scanTimer);
  if (state.cameraStream) {
    state.cameraStream.getTracks().forEach((t) => t.stop());
    state.cameraStream = null;
  }
  const video = document.getElementById('cameraPreview');
  video.style.display = 'none';
  document.getElementById('cameraPlaceholder').style.display = 'block';
  document.getElementById('startCameraBtn').style.display = 'inline-flex';
  document.getElementById('stopCameraBtn').style.display = 'none';
}

// Eventos
document.getElementById('startCameraBtn').addEventListener('click', startCamera);
document.getElementById('stopCameraBtn').addEventListener('click', stopCamera);
document.getElementById('resolveQrBtn').addEventListener('click', () => {
  resolveQrCode(document.getElementById('manualQrInput').value);
});
document.getElementById('refreshHistoryBtn').addEventListener('click', loadHistory);

document.getElementById('userSelector').addEventListener('change', (e) => {
  const user = state.usuarios.find((u) => u._id === e.target.value);
  if (user) {
    setActiveUser(user);
    showToast(`Sesión cambiada a ${user.nombre}`);
  }
});

document.getElementById('markCompletedBtn').addEventListener('click', async () => {
  updateProgressUI(100);
  await logWatchProgress(100);
  showToast('Capacitación registrada al 100% en historial_videos_vistos');
});

document.getElementById('microVideo').addEventListener('timeupdate', (e) => {
  const v = e.target;
  if (!v.duration) return;
  const pct = Math.min(100, Math.round((v.currentTime / v.duration) * 100));
  updateProgressUI(pct);
  if (pct - state.lastProgressLogged >= 25) {
    state.lastProgressLogged = pct;
    logWatchProgress(pct);
  }
});

document.getElementById('registerUserForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const payload = {
    nombre: form.nombre.value,
    correo: form.correo.value,
    puesto: form.puesto.value,
    area: form.area.value,
    rol: form.rol.value,
  };

  const res = await fetch('/api/usuarios', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    showToast(data.error || 'Error al registrar usuario');
    return;
  }

  form.reset();
  await loadUsers();
  document.getElementById('userSelector').value = data._id;
  setActiveUser(data);
  showToast('Usuario registrado en la colección usuarios');
});

// Inicialización
(async function init() {
  await loadUsers();
  await loadQRs();

  const params = new URLSearchParams(window.location.search);
  const qrParam = params.get('qr');
  if (qrParam) {
    resolveQrCode(qrParam);
  }
})();
