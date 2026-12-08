const rhState = {
  activeTab: 'dashboard',
  period: 'week',
  activeUser: null,
  activeCompanyId: '',
  videos: [],
  qrs: [],
  usuarios: [],
  empresas: [],
  historial: [],
  stats: null,
};

function applyTheme(theme) {
  const isDark = theme !== 'light';
  document.body.classList.toggle('dark-theme', isDark);
  const icon = document.getElementById('themeToggleIcon');
  if (icon) icon.textContent = isDark ? 'light_mode' : 'dark_mode';
}

function initTheme() {
  const saved = localStorage.getItem('gearstream_theme') || 'dark';
  applyTheme(saved);
}

function toggleTheme() {
  const next = document.body.classList.contains('dark-theme') ? 'light' : 'dark';
  localStorage.setItem('gearstream_theme', next);
  applyTheme(next);
}

function showToast(msg) {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function logoutSession() {
  clearGearSession();
  window.location.href = '/';
}

function getRhMenu() {
  const menu = [
    { id: 'dashboard', label: 'Actividad', icon: 'bar_chart', view: 'view-rh-dashboard' },
    { id: 'videos', label: 'Videos (Drive)', icon: 'cloud_upload', view: 'view-rh-videos' },
    { id: 'qrs', label: 'Códigos QR', icon: 'qr_code_2', view: 'view-rh-qrs' },
    { id: 'history', label: 'Historial', icon: 'history', view: 'view-rh-history' },
  ];

  if (rhState.activeUser?.permisos?.eliminar_usuarios) {
    menu.push({ id: 'profiles', label: 'Perfiles', icon: 'manage_accounts', view: 'view-rh-profiles' });
  }
  return menu;
}

function renderTopPillMenu() {
  const nav = document.getElementById('topPillNav');
  const items = getRhMenu();
  nav.innerHTML = items
    .map(
      (item) => `
      <button type="button" class="nav-pill-btn ${rhState.activeTab === item.id ? 'active' : ''}" onclick="selectTopTab('${item.id}')">
        <span class="material-symbols-outlined">${item.icon}</span>
        <span>${item.label}</span>
      </button>
    `
    )
    .join('');
}

function selectTopTab(tabId) {
  const items = getRhMenu();
  const target = items.find((i) => i.id === tabId) || items[0];
  rhState.activeTab = target.id;

  document.querySelectorAll('.admin-view').forEach((v) => v.classList.remove('active'));
  document.getElementById(target.view).classList.add('active');
  renderTopPillMenu();
}

function setPeriodFilter(period, btn) {
  rhState.period = period;
  btn.parentElement.querySelectorAll('.period-btn').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  renderDashboard();
}

async function loadRhData() {
  if (!enforceDashboardSession()) return;
  try {
    const [videosRes, qrsRes, usersRes, compRes, histRes, statsRes] = await Promise.all([
      fetch('/api/videos?incluir_deshabilitados=true'),
      fetch('/api/codigos-qr'),
      fetch('/api/usuarios'),
      fetch('/api/empresas'),
      fetch('/api/historial'),
      fetch('/api/stats/semanal'),
    ]);

    rhState.videos = await videosRes.json();
    rhState.qrs = await qrsRes.json();
    rhState.usuarios = await usersRes.json();
    rhState.empresas = await compRes.json();
    rhState.historial = await histRes.json();
    rhState.stats = await statsRes.json();

    const savedId = localStorage.getItem('atlas_active_user_id');
    const loggedUser = rhState.usuarios.find((u) => u._id === savedId);
    if (loggedUser?.rol === 'admin_sistema') {
      window.location.replace('/gen.html');
      return;
    }
    rhState.activeUser =
      rhState.usuarios.find((u) => u._id === savedId && u.rol === 'rh') ||
      rhState.usuarios.find((u) => u.rol === 'rh') ||
      rhState.usuarios[0];

    const activeCompanyId = String(
      rhState.activeUser?.empresa_id?._id ||
      rhState.activeUser?.empresa_id ||
      ''
    );
    rhState.activeCompanyId = activeCompanyId;

    if (activeCompanyId) {
      rhState.usuarios = rhState.usuarios.filter(
        (u) => String(u.empresa_id?._id || u.empresa_id || '') === activeCompanyId
      );
    }

    const companyName =
      rhState.activeUser?.empresa?.nombre ||
      rhState.activeUser?.empresa_id?.nombre ||
      rhState.empresas.find((e) => String(e._id) === activeCompanyId)?.nombre ||
      rhState.empresas[0]?.nombre ||
      'Empresa Contratante';

    document.getElementById('headerCompanyName').textContent = companyName;
    document.getElementById('headerUserRole').textContent = `Recursos Humanos • ${rhState.activeUser?.nombre || 'RH'}`;

    renderTopPillMenu();
    renderDashboard();
    renderVideos();
    renderQrGrid();
    renderFullHistory();
    renderAuthorizedProfiles();
  } catch (err) {
    showToast('Error al cargar datos del servidor Express');
  }
}

function renderDashboard() {
  const stats = rhState.stats || { daily: [], categorias: [], resumen: {} };
  const daily = stats.daily || [];
  const totalVistas = stats.resumen?.total_vistas || rhState.historial.length;
  const completados = stats.resumen?.completados || 0;
  const tasa = stats.resumen?.tasa_completado || 0;

  document.getElementById('kpiTotalViews').textContent = totalVistas;
  document.getElementById('kpiTotalVideos').textContent = rhState.videos.length;
  document.getElementById('kpiCompletionRate').textContent = `${tasa}%`;
  document.getElementById('kpiCompletedCount').textContent = `${completados} completados`;
  document.getElementById('kpiTotalQrs').textContent = rhState.qrs.length;

  const totalScans = rhState.qrs.reduce((acc, q) => acc + (q.escaneos_totales || 0), 0);
  document.getElementById('kpiTotalScans').textContent = `${totalScans} escaneos`;

  const dotWrap = document.getElementById('dotMatrix');
  const activeDots = Math.min(24, Math.max(4, rhState.videos.length * 4));
  dotWrap.innerHTML = Array.from({ length: 24 }, (_, idx) => {
    if (idx < activeDots) {
      const cls = idx % 3 === 0 ? 'on-navy' : idx % 2 === 0 ? 'on-blue' : 'on-cyan';
      return `<span class="${cls}"></span>`;
    }
    return '<span></span>';
  }).join('');

  const stripeWrap = document.getElementById('stripeMeter');
  const filledBars = Math.round((tasa / 100) * 14);
  stripeWrap.innerHTML = Array.from({ length: 14 }, (_, idx) => `<span class="${idx < filledBars ? 'filled' : ''}"></span>`).join('');

  const catList = document.getElementById('categoryProgressList');
  const cats = stats.categorias || [];
  const catIcons = ['precision_manufacturing', 'shield', 'inventory_2', 'straighten'];
  if (!cats.length) {
    catList.innerHTML = '<div style="font-size:13px; color:var(--text-sub);">Sin categorías registradas aún.</div>';
  } else {
    catList.innerHTML = cats
      .slice(0, 4)
      .map((c, i) => {
        const pct = Math.max(22, c.promedio || 0);
        const statusText = c.promedio >= 75 ? 'Excelente avance' : c.promedio >= 50 ? 'En progreso constante' : 'Requiere refuerzo';
        return `
        <div>
          <div class="cat-row">
            <div class="cat-icon"><span class="material-symbols-outlined">${catIcons[i % catIcons.length]}</span></div>
            <div class="cat-track">
              <div class="cat-fill" style="width:${pct}%;">
                <span>${c.categoria}</span>
                <span class="cat-pct-pill">${c.promedio}%</span>
              </div>
            </div>
          </div>
          <div class="cat-caption">${c.vistas} visualizaciones • ${statusText}</div>
        </div>
      `;
      })
      .join('');
  }

  const maxVal = Math.max(3, ...daily.map((d) => d.total));
  document.getElementById('chartGridLines').innerHTML = [maxVal, Math.ceil(maxVal * 0.66), Math.ceil(maxVal * 0.33), 0]
    .map((v) => `<div class="chart-grid-line"><span>${v}</span></div>`)
    .join('');

  document.getElementById('weeklyBarsRow').innerHTML = daily
    .map((d) => {
      const hTotal = Math.max(10, Math.round((d.total / maxVal) * 145));
      const hDone = Math.max(8, Math.round((d.completados / maxVal) * 145));
      const hProg = Math.max(8, Math.round((d.en_progreso / maxVal) * 145));
      return `
      <div class="day-col" title="${d.label} (${d.date}): ${d.total} vistos (${d.completados} completados)">
        <div class="day-bar-group">
          <div class="v-bar total" style="height:${d.total ? hTotal : 8}px;"></div>
          <div class="v-bar done" style="height:${d.completados ? hDone : 8}px;"></div>
          <div class="v-bar prog" style="height:${d.en_progreso ? hProg : 8}px;"></div>
        </div>
        <span class="day-label">${d.label}</span>
      </div>
    `;
    })
    .join('');

  document.getElementById('recentHistoryPreview').innerHTML = rhState.historial
    .slice(0, 3)
    .map((h) => {
      const user = h.usuario?.nombre || h.usuario_id?.nombre || 'Empleado';
      const video = h.video?.titulo || h.video_id?.titulo || 'Video';
      const fecha = new Date(h.fecha_inicio || h.visto_en).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
      return `
      <div class="history-row">
        <div>
          <div style="font-weight:700; font-size:13.5px;">${video}</div>
          <div style="font-size:12px; color:var(--text-sub);">${user} • ${fecha}</div>
        </div>
        <span class="badge ${h.completado ? 'badge-blue' : 'badge-warn'}">${h.progreso_porcentaje || (h.completado ? 100 : 50)}%</span>
      </div>
    `;
    })
    .join('');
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
  return {
    isDrive: false,
    thumbUrl: '',
    embedUrl: url,
    directUrl: url,
  };
}

function openVideoPreview(videoId) {
  const v = rhState.videos.find((item) => item._id === videoId);
  if (!v) return;
  const info = parseDriveVideo(v.drive_url || v.url_video);
  const modal = document.getElementById('videoPreviewModal');
  const titleEl = document.getElementById('videoPreviewTitle');
  const metaEl = document.getElementById('videoPreviewMeta');
  const linkEl = document.getElementById('videoPreviewDriveLink');
  const container = document.getElementById('videoPreviewContainer');
  if (!modal || !container) return;

  titleEl.textContent = v.titulo || 'Vista Previa';
  metaEl.textContent = `${v.maquina_area || 'Planta'} • ${v.categoria || 'Capacitación'}`;
  linkEl.href = info.directUrl || '#';

  if (info.isDrive) {
    container.innerHTML = `<iframe src="${info.embedUrl}" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
  } else if (/\.(mp4|webm|ogg)(\?|$)/i.test(info.directUrl)) {
    container.innerHTML = `<video src="${info.directUrl}" controls autoplay></video>`;
  } else {
    container.innerHTML = `<iframe src="${info.embedUrl}" allowfullscreen></iframe>`;
  }
  modal.style.display = 'flex';
}

function closeVideoPreview() {
  const modal = document.getElementById('videoPreviewModal');
  const container = document.getElementById('videoPreviewContainer');
  if (container) container.innerHTML = '';
  if (modal) modal.style.display = 'none';
}

function renderVideos() {
  const select = document.getElementById('qrVideoSelect');
  select.innerHTML = rhState.videos
    .filter((v) => v.estado !== false)
    .map((v) => `<option value="${v._id}">${v.titulo} (${v.maquina_area || ''})</option>`)
    .join('');

  document.getElementById('rhRecentVideosGrid').innerHTML = rhState.videos
    .slice(0, 4)
    .map((v) => {
      const isEnabled = v.estado !== false;
      const mins = Math.floor((v.duracion || 180) / 60);
      const info = parseDriveVideo(v.drive_url || v.url_video);
      const thumbImg = info.thumbUrl
        ? `<img src="${info.thumbUrl}" alt="${v.titulo}" class="video-preview-thumb" onerror="this.style.display='none'" />`
        : '';
      return `
      <div class="recent-video-card ${isEnabled ? '' : 'is-disabled'}">
        <div>
          <div class="video-preview-box" onclick="openVideoPreview('${v._id}')" title="Ver vista previa">
            ${thumbImg}
            <div class="video-preview-overlay">
              <div class="video-preview-play">
                <span class="material-symbols-outlined">play_arrow</span>
              </div>
            </div>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px; margin-top:8px;">
            <span class="badge ${isEnabled ? 'badge-blue' : 'badge-muted'}">${isEnabled ? 'Habilitado' : 'Deshabilitado'}</span>
            <span class="mono" style="font-size:11px; color:var(--text-sub);">${mins}m</span>
          </div>
          <div style="font-weight:700; font-size:13.5px; color:var(--navy);">${v.titulo}</div>
          <div style="font-size:12px; color:var(--text-sub); margin-top:3px;">${v.maquina_area || ''}</div>
        </div>
        <div style="display:flex; gap:6px;">
          <button type="button" class="btn btn-outline btn-sm" style="flex:1;" onclick="toggleVideoEstado('${v._id}', ${!isEnabled})">
            ${isEnabled ? 'Deshabilitar' : 'Habilitar'}
          </button>
          <button type="button" class="btn btn-danger btn-sm" onclick="deleteVideo('${v._id}')">Quitar</button>
        </div>
      </div>
    `;
    })
    .join('');

  const tbody = document.getElementById('rhVideosTable');
  if (!rhState.videos.length) {
    tbody.innerHTML = '<tr><td colspan="5">No hay videos registrados.</td></tr>';
    return;
  }

  tbody.innerHTML = rhState.videos
    .map((v) => {
      const isEnabled = v.estado !== false;
      const driveLink = v.drive_url || v.url_video;
      return `
      <tr style="${isEnabled ? '' : 'opacity:0.65;'}">
        <td>
          <div style="font-weight:700;">${v.titulo}</div>
          <div style="font-size:12px; color:var(--text-sub);">${v.maquina_area || ''}</div>
        </td>
        <td><span class="badge badge-blue">${v.categoria}</span></td>
        <td><span class="badge ${isEnabled ? 'badge-cyan' : 'badge-muted'}">${isEnabled ? 'Activo' : 'Deshabilitado'}</span></td>
        <td><a href="${driveLink}" target="_blank" class="badge badge-blue"><span class="material-symbols-outlined" style="font-size:14px;">open_in_new</span> Drive</a></td>
        <td>
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn btn-outline btn-sm" onclick="toggleVideoEstado('${v._id}', ${!isEnabled})">
              ${isEnabled ? 'Deshabilitar' : 'Habilitar'}
            </button>
            <button type="button" class="btn btn-danger btn-sm" onclick="deleteVideo('${v._id}')">Quitar</button>
          </div>
        </td>
      </tr>
    `;
    })
    .join('');
}

function renderQrGrid() {
  const grid = document.getElementById('rhQrGrid');
  if (!rhState.qrs.length) {
    grid.innerHTML = '<div class="glass-card">No hay códigos QR generados aún.</div>';
    return;
  }

  grid.innerHTML = rhState.qrs
    .map((q) => {
      const imgUrl = q.url_imagen || q.qr_data_url || '';
      const centerOverlay = q.from_qrio ? '' : '<img src="/icons/tuerca-qr.jpg" alt="Tuerca" class="qr-center-logo" />';
      const driveTarget = q.target_url || q.video?.url_video || q.video_id?.url_video || '';
      return `
      <div class="glass-card qr-card">
        <span class="badge badge-navy mono">${q.codigo}</span>
        <div class="qr-thumb-wrap">
          <img src="${imgUrl}" alt="QR ${q.codigo}" class="qr-img" />
          ${centerOverlay}
        </div>
        <div>
          <div style="font-weight:700; font-size:13.5px;">${q.ubicacion_maquina || q.etiqueta_ubicacion || q.maquina}</div>
          <div style="font-size:12px; color:var(--text-sub);">${q.area || 'Planta'} • ${q.escaneos_totales || 0} escaneos</div>
          <div style="font-size:12px; color:var(--b7); font-weight:600; margin-top:4px;">
            ${q.video?.titulo || q.video_id?.titulo || 'Video vinculado'}
          </div>
          ${driveTarget ? `<a href="${driveTarget}" target="_blank" style="display:inline-flex; align-items:center; gap:4px; font-size:11.5px; color:var(--b1); margin-top:4px;"><span class="material-symbols-outlined" style="font-size:14px;">open_in_new</span><span>Abrir video en Drive</span></a>` : ''}
        </div>
        <div style="display:flex; gap:6px; width:100%;">
          <a href="${imgUrl}" download="${q.codigo}.png" class="btn btn-primary btn-sm" style="flex:1;">
            <span class="material-symbols-outlined" style="font-size:15px;">download</span>
            <span>Descargar</span>
          </a>
          <button type="button" class="btn btn-outline btn-sm" onclick="regenerateQr('${q._id}')" title="Regenerar QR apuntando directo a Drive">
            <span class="material-symbols-outlined" style="font-size:15px;">refresh</span>
          </button>
          <button type="button" class="btn btn-danger btn-sm" onclick="deleteQr('${q._id}')">
            <span class="material-symbols-outlined" style="font-size:15px;">delete</span>
          </button>
        </div>
      </div>
    `;
    })
    .join('');
}

async function regenerateQr(id) {
  const res = await fetch(`/api/codigos-qr/${id}/regenerar`, { method: 'POST' });
  const data = await res.json();
  if (!res.ok) {
    showToast(data.error || 'No se pudo regenerar el QR');
    return;
  }
  showToast('Código QR actualizado con la URL directa de Drive');
  await loadRhData();
}

function renderFullHistory() {
  document.getElementById('fullHistoryTable').innerHTML = rhState.historial
    .map((h) => {
      const user = h.usuario?.nombre || h.usuario_id?.nombre || 'Empleado';
      const rol = h.usuario?.rol || h.usuario_id?.rol || 'empleado';
      const video = h.video?.titulo || h.video_id?.titulo || 'Video';
      const fecha = new Date(h.fecha_inicio || h.visto_en).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
      return `
      <tr>
        <td><strong>${user}</strong></td>
        <td><span class="badge badge-cyan">${rol}</span></td>
        <td>${video}</td>
        <td><span class="badge ${h.completado ? 'badge-blue' : 'badge-warn'}">${h.progreso_porcentaje || (h.completado ? 100 : 50)}%</span></td>
        <td>${h.dispositivo || 'Web'}</td>
        <td>${fecha}</td>
      </tr>
    `;
    })
    .join('');
}

function renderAuthorizedProfiles() {
  const tbody = document.getElementById('rhProfilesTable');
  if (!tbody) return;
  const list = rhState.usuarios.filter((u) => u.rol === 'empleado' || u.rol === 'becario');
  tbody.innerHTML = list
    .map((u) => {
      const empresaNombre =
        u.empresa?.nombre ||
        u.empresa_id?.nombre ||
        rhState.empresas.find((e) => e._id === u.empresa_id)?.nombre ||
        'Empresa asignada';
      return `
      <tr>
        <td>
          <div style="font-weight:700;">${u.nombre}</div>
          <div style="font-size:12px; color:var(--b7); font-weight:600;">${empresaNombre}</div>
        </td>
        <td>${u.area || '-'}</td>
        <td><span class="badge badge-cyan">${u.rol}</span></td>
        <td><button type="button" class="btn btn-danger btn-sm" onclick="deleteUser('${u._id}')">Eliminar</button></td>
      </tr>
    `;
    })
    .join('');
}

async function toggleVideoEstado(id, nuevoEstado) {
  const res = await fetch(`/api/videos/${id}/estado`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ estado: nuevoEstado }),
  });
  if (res.ok) {
    showToast(nuevoEstado ? 'Video habilitado nuevamente' : 'Video deshabilitado');
    await initTheme();
loadRhData();
  }
}

async function deleteVideo(id) {
  if (!confirm('¿Quitar definitivamente este video y sus códigos QR asociados?')) return;
  const res = await fetch(`/api/videos/${id}`, { method: 'DELETE' });
  if (res.ok) {
    showToast('Video quitado del catálogo');
    await initTheme();
loadRhData();
  }
}

async function deleteQr(id) {
  const res = await fetch(`/api/codigos-qr/${id}`, { method: 'DELETE' });
  if (res.ok) {
    showToast('Código QR eliminado');
    await initTheme();
loadRhData();
  }
}

async function deleteUser(id) {
  if (!confirm('¿Eliminar este perfil de usuario?')) return;
  const res = await fetch(`/api/usuarios/${id}`, { method: 'DELETE' });
  if (res.ok) {
    showToast('Perfil eliminado');
    await initTheme();
loadRhData();
  }
}

document.getElementById('uploadDriveVideoForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const res = await fetch('/api/videos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      titulo: f.titulo.value,
      drive_url: f.drive_url.value,
      drive_folder_url: f.drive_folder_url.value,
      maquina_area: f.maquina_area.value,
      categoria: f.categoria.value,
      duracion_segundos: Number(f.duracion_segundos.value) || 210,
      descripcion: f.descripcion.value,
      pasos_clave: f.pasos_clave.value,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    showToast(data.error || 'Error al registrar video');
    return;
  }
  f.reset();
  showToast('Video de Google Drive guardado en MongoDB');
  await initTheme();
loadRhData();
});

document.getElementById('generateQrForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const res = await fetch('/api/codigos-qr', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      video_id: f.video_id.value,
      ubicacion_maquina: f.etiqueta_ubicacion.value,
      area: f.area.value,
      codigo: f.codigo.value,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    showToast(data.error || 'Error al generar QR');
    return;
  }
  f.reset();
  showToast(`QR ${data.codigo} generado`);
  await initTheme();
loadRhData();
});

initTheme();
loadRhData();
