const VERCEL_LOGIN_URL = 'https://gear-stream.vercel.app/iniciar_sesion.html';
const VERCEL_APP_URL = 'https://gear-stream.vercel.app';

const mobileState = {
  activeUser: null,
  companyId: '',
  videos: [],
  historial: [],
  currentVideo: null,
  currentQr: null,
  html5Qr: null,
  isScanning: false,
};

function redirectToVercelLogin(qrCode = '') {
  localStorage.removeItem('atlas_active_user_id');
  const redirectTarget = qrCode
    ? `${VERCEL_APP_URL}/pwa.html?qr=${encodeURIComponent(qrCode)}`
    : `${VERCEL_APP_URL}/pwa.html`;
  window.location.replace(`${VERCEL_LOGIN_URL}?redirect=${encodeURIComponent(redirectTarget)}`);
}

function logoutMobile() {
  stopQrScanner();
  localStorage.removeItem('atlas_active_user_id');
  window.location.replace(VERCEL_LOGIN_URL);
}

function showToast(msg) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function switchView(viewName) {
  document.querySelectorAll('.view-section').forEach((s) => s.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
  const target = document.getElementById(`view-${viewName}`);
  if (target) target.classList.add('active');
  const btn = document.querySelector(`.nav-btn[data-view="${viewName}"]`);
  if (btn) btn.classList.add('active');

  if (viewName !== 'scanner') {
    stopQrScanner();
  }
}

function extractQrCode(rawText) {
  const txt = (rawText || '').trim();
  if (!txt) return '';
  try {
    if (/^https?:\/\//i.test(txt)) {
      const url = new URL(txt);
      const qrParam = url.searchParams.get('qr');
      if (qrParam) return qrParam.trim().toUpperCase();
      const parts = url.pathname.split('/').filter(Boolean);
      const last = parts[parts.length - 1];
      if (last && !last.endsWith('.html')) return decodeURIComponent(last).trim().toUpperCase();
    }
  } catch (_) {}
  return txt.toUpperCase();
}

function parseDriveVideo(rawUrl) {
  const url = (rawUrl || '').trim();
  const match = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (match && match[1]) {
    const fileId = match[1];
    return {
      isDrive: true,
      thumbUrl: `https://drive.google.com/thumbnail?id=${fileId}&sz=w640`,
      embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
      directUrl: url,
    };
  }
  return { isDrive: false, thumbUrl: '', embedUrl: url, directUrl: url };
}

async function initMobileApp() {
  const savedId = localStorage.getItem('atlas_active_user_id');
  const params = new URLSearchParams(window.location.search);
  const initialQr = extractQrCode(params.get('qr') || '');

  if (!savedId) {
    redirectToVercelLogin(initialQr);
    return;
  }

  try {
    const [usersRes, videosRes, histRes] = await Promise.all([
      fetch('/api/usuarios'),
      fetch('/api/videos'),
      fetch('/api/historial'),
    ]);

    const usuarios = await usersRes.json();
    const user = usuarios.find((u) => u._id === savedId && u.estado !== false);
    if (!user) {
      redirectToVercelLogin(initialQr);
      return;
    }

    mobileState.activeUser = user;
    mobileState.companyId = String(user.empresa_id?._id || user.empresa_id || '');

    const allVideos = await videosRes.json();
    const allHist = await histRes.json();

    // Mostrar estrictamente los videos de su empresa
    mobileState.videos = mobileState.companyId
      ? allVideos.filter((v) => String(v.empresa_id?._id || v.empresa_id || '') === mobileState.companyId)
      : [];

    mobileState.historial = allHist.filter(
      (h) => String(h.usuario_id?._id || h.usuario_id || '') === String(user._id)
    );

    const companyName = user.empresa?.nombre || user.empresa_id?.nombre || 'GearStream Móvil';
    document.getElementById('headerCompanyName').textContent = companyName;
    document.getElementById('headerUserInfo').textContent = `${user.nombre} • ${user.rol || 'Colaborador'}`;

    renderMobileVideos();
    renderMobileHistory();

    if (initialQr) {
      await resolveAndPlayQr(initialQr);
    }
  } catch (err) {
    showToast('Error al conectar con el servidor');
  }
}

function renderMobileVideos() {
  const container = document.getElementById('mobileVideosList');
  if (!mobileState.videos.length) {
    container.innerHTML = '<p style="font-size:13px; color:var(--muted);">No hay capacitaciones habilitadas para tu empresa aún.</p>';
    return;
  }
  container.innerHTML = mobileState.videos
    .map((v) => {
      const info = parseDriveVideo(v.drive_url || v.url_video);
      const thumbImg = info.thumbUrl
        ? `<img src="${info.thumbUrl}" alt="${v.titulo}" class="video-preview-thumb" onerror="this.style.display='none'" />`
        : '';
      const mins = Math.floor((v.duracion || 180) / 60);
      return `
      <div class="video-item-card">
        <div class="video-preview-box" onclick="playVideoById('${v._id}')" title="Ver capacitación">
          ${thumbImg}
          <div class="video-preview-overlay">
            <div class="video-preview-play">
              <span class="material-symbols-outlined">play_arrow</span>
            </div>
          </div>
        </div>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
          <div style="min-width:0;">
            <div style="font-weight:700; font-size:14px; color:var(--navy);">${v.titulo}</div>
            <div style="font-size:12px; color:var(--muted); margin-top:2px;">${v.maquina_area || ''} • ${mins} min</div>
          </div>
          <button type="button" class="btn btn-primary" style="padding:8px 14px; font-size:12.5px;" onclick="playVideoById('${v._id}')">
            <span class="material-symbols-outlined" style="font-size:16px;">play_arrow</span>
            <span>Ver</span>
          </button>
        </div>
      </div>
    `;
    })
    .join('');
}

function renderMobileHistory() {
  const container = document.getElementById('mobileHistoryList');
  if (!mobileState.historial.length) {
    container.innerHTML = '<p style="font-size:13px; color:var(--muted);">Aún no has visto capacitaciones.</p>';
    return;
  }
  container.innerHTML = mobileState.historial
    .map((h) => {
      const title = h.video?.titulo || h.video_id?.titulo || 'Capacitación';
      const fecha = h.fecha_visualizacion ? new Date(h.fecha_visualizacion).toLocaleDateString('es-MX') : '';
      return `
      <div class="list-item">
        <div style="min-width:0;">
          <div style="font-weight:700; font-size:13.5px; color:var(--navy);">${title}</div>
          <div style="font-size:11.5px; color:var(--muted);">${fecha}</div>
        </div>
        <span class="badge">Visto</span>
      </div>
    `;
    })
    .join('');
}

async function resolveAndPlayQr(rawCode) {
  const code = extractQrCode(rawCode);
  if (!code) return;

  try {
    const res = await fetch(`/api/codigos-qr/resolver/${encodeURIComponent(code)}`, {
      headers: { Accept: 'application/json' },
    });
    const data = await res.json();
    if (!res.ok || !data.video) {
      showToast(data.error || 'Código QR no encontrado o video deshabilitado');
      return;
    }

    const videoCompany = String(data.video.empresa_id?._id || data.video.empresa_id || '');
    if (mobileState.companyId && videoCompany && videoCompany !== mobileState.companyId) {
      showToast('Este código QR pertenece a otra empresa.');
      return;
    }

    mobileState.currentQr = data.qr || null;
    await openVideoInPlayer(data.video, data.qr?._id || null);
    showToast(`Cargando: ${data.video.titulo}`);
  } catch {
    showToast('No se pudo resolver el código QR');
  }
}

async function playVideoById(videoId) {
  const video = mobileState.videos.find((v) => v._id === videoId);
  if (!video) return;
  mobileState.currentQr = null;
  await openVideoInPlayer(video, null);
}

async function openVideoInPlayer(video, qrId) {
  mobileState.currentVideo = video;
  switchView('player');

  const mins = Math.floor((video.duracion || 180) / 60);
  document.getElementById('playerAreaBadge').textContent = video.maquina_area || video.categoria || 'Capacitación';
  document.getElementById('playerDuration').textContent = `${mins} min`;
  document.getElementById('playerTitle').textContent = video.titulo || 'Video de capacitación';
  document.getElementById('playerDesc').textContent = video.descripcion || '';

  const info = parseDriveVideo(video.drive_url || video.url_video);
  const frameWrap = document.getElementById('playerFrameWrap');
  if (info.isDrive) {
    frameWrap.innerHTML = `<iframe src="${info.embedUrl}" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
  } else if (/\.(mp4|webm|ogg)(\?|$)/i.test(info.directUrl)) {
    frameWrap.innerHTML = `<video src="${info.directUrl}" controls autoplay playsinline></video>`;
  } else {
    frameWrap.innerHTML = `<iframe src="${info.embedUrl}" allowfullscreen></iframe>`;
  }

  document.getElementById('playerDriveBtn').href = info.directUrl || '#';
  document.getElementById('playerActions').style.display = 'flex';

  const pasos = Array.isArray(video.pasos_clave) ? video.pasos_clave : [];
  document.getElementById('playerStepsList').innerHTML = pasos.map((p) => `<li>${p}</li>`).join('');

  await logWatchProgress(video._id, qrId, 100);
}

async function logWatchProgress(videoId, qrId, progreso) {
  if (!mobileState.activeUser || !videoId) return;
  try {
    await fetch('/api/historial', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        usuario_id: mobileState.activeUser._id,
        video_id: videoId,
        codigo_qr_id: qrId,
        empresa_id: mobileState.companyId,
        progreso_porcentaje: progreso,
        dispositivo: 'PWA Móvil',
      }),
    });
  } catch (_) {}
}

async function startQrScanner() {
  if (mobileState.isScanning) return;
  if (typeof Html5Qrcode === 'undefined') {
    showToast('Escáner de cámara no disponible en este dispositivo.');
    return;
  }

  const startBtn = document.getElementById('startScanBtn');
  const stopBtn = document.getElementById('stopScanBtn');
  document.getElementById('qrReader').innerHTML = '';
  const boxSize = Math.min(240, Math.max(180, Math.floor(window.innerWidth * 0.58)));
  const scanConfig = { fps: 10, qrbox: { width: boxSize, height: boxSize }, aspectRatio: 1.0 };
  const onSuccess = async (decodedText) => {
    await stopQrScanner();
    await resolveAndPlayQr(decodedText);
  };

  try {
    mobileState.html5Qr = new Html5Qrcode('qrReader');
    try {
      await mobileState.html5Qr.start({ facingMode: 'environment' }, scanConfig, onSuccess, () => {});
    } catch (_) {
      const cameras = await Html5Qrcode.getCameras();
      if (!cameras || !cameras.length) throw new Error('Sin cámara');
      const backCam =
        cameras.find((c) => /back|rear|trasera|environment/i.test(c.label)) ||
        cameras[cameras.length - 1];
      await mobileState.html5Qr.start(backCam.id, scanConfig, onSuccess, () => {});
    }
    mobileState.isScanning = true;
    startBtn.style.display = 'none';
    stopBtn.style.display = 'inline-flex';
  } catch {
    showToast('Permite el acceso a la cámara en tu dispositivo (iOS/Android) para escanear.');
  }
}

async function stopQrScanner() {
  const startBtn = document.getElementById('startScanBtn');
  const stopBtn = document.getElementById('stopScanBtn');
  if (mobileState.html5Qr && mobileState.isScanning) {
    try {
      await mobileState.html5Qr.stop();
      await mobileState.html5Qr.clear();
    } catch (_) {}
  }
  mobileState.isScanning = false;
  if (startBtn) startBtn.style.display = 'inline-flex';
  if (stopBtn) stopBtn.style.display = 'none';
}

initMobileApp();
