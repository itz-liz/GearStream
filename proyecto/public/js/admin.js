const adminState = {
  videos: [],
  qrs: [],
  usuarios: [],
  empresas: [],
  historial: [],
};

function showToast(msg) {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function switchAdminSection(sec) {
  document.querySelectorAll('.admin-section').forEach((s) => s.classList.remove('active'));
  document.querySelectorAll('.side-btn').forEach((b) => b.classList.remove('active'));
  document.getElementById(`sec-${sec}`).classList.add('active');
  document.querySelector(`.side-btn[data-sec="${sec}"]`).classList.add('active');

  const titles = {
    dashboard: 'Resumen General',
    videos: 'Gestión de Videos (Subir y Eliminar)',
    qrs: 'Generador de Códigos QR',
    users: 'Usuarios, Empresas y Permisos',
  };
  document.getElementById('pageTitle').textContent = titles[sec] || 'Panel Admin';
}

async function loadAllAdminData() {
  if (!enforceDashboardSession()) return;
  const [healthRes, videosRes, qrsRes, usersRes, compRes, histRes] = await Promise.all([
    fetch('/api/health'),
    fetch('/api/videos'),
    fetch('/api/codigos-qr'),
    fetch('/api/usuarios'),
    fetch('/api/empresas'),
    fetch('/api/historial'),
  ]);

  const health = await healthRes.json();
  adminState.videos = await videosRes.json();
  adminState.qrs = await qrsRes.json();
  adminState.usuarios = await usersRes.json();

  const savedId = localStorage.getItem('atlas_active_user_id');
  const loggedUser = adminState.usuarios.find((u) => u._id === savedId);
  if (loggedUser?.rol === 'admin_sistema') {
    window.location.replace('/gen.html');
    return;
  }
  adminState.empresas = await compRes.json();
  adminState.historial = await histRes.json();

  const badge = document.getElementById('adminDbBadge');
  badge.textContent = health.mongodb_connected ? '● MongoDB Atlas Conectado' : '● Modo Demo Local (Express)';

  renderDashboard();
  renderVideos();
  renderQRs();
  renderUsersAndCompanies();
}

function renderDashboard() {
  document.getElementById('kpiVideos').textContent = adminState.videos.length;
  document.getElementById('kpiQrs').textContent = adminState.qrs.length;
  const totalScans = adminState.qrs.reduce((acc, q) => acc + (q.escaneos_totales || 0), 0);
  document.getElementById('kpiScans').textContent = totalScans;
  document.getElementById('kpiUsers').textContent = adminState.usuarios.length;

  const tbody = document.getElementById('adminHistoryBody');
  tbody.innerHTML = adminState.historial
    .slice(0, 10)
    .map((h) => {
      const user = h.usuario?.nombre || h.usuario_id?.nombre || 'Operador';
      const video = h.video?.titulo || h.video_id?.titulo || 'Video';
      const fecha = new Date(h.visto_en).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
      return `
      <tr>
        <td><strong>${user}</strong></td>
        <td>${video}</td>
        <td><span class="badge ${h.completado ? 'badge-green' : 'badge-warn'}">${h.progreso_porcentaje}%</span></td>
        <td>${h.dispositivo}</td>
        <td>${fecha}</td>
      </tr>
    `;
    })
    .join('');
}

function renderVideos() {
  const tbody = document.getElementById('adminVideosBody');
  const select = document.getElementById('qrVideoSelect');

  select.innerHTML = adminState.videos
    .map((v) => `<option value="${v._id}">${v.titulo} (${v.maquina_area})</option>`)
    .join('');

  if (!adminState.videos.length) {
    tbody.innerHTML = '<tr><td colspan="4">No hay videos registrados.</td></tr>';
    return;
  }

  tbody.innerHTML = adminState.videos
    .map((v) => {
      const mins = Math.floor((v.duracion_segundos || 180) / 60);
      const secs = String((v.duracion_segundos || 180) % 60).padStart(2, '0');
      return `
      <tr>
        <td>
          <div style="font-weight:700;">${v.titulo}</div>
          <div style="font-size:12px; color:var(--atlas-text-muted);">${v.maquina_area}</div>
        </td>
        <td class="mono">${mins}:${secs}</td>
        <td><span class="badge badge-green">${v.categoria}</span></td>
        <td>
          <button class="btn btn-danger btn-sm" onclick="deleteVideo('${v._id}')">Eliminar</button>
        </td>
      </tr>
    `;
    })
    .join('');
}

function renderQRs() {
  const grid = document.getElementById('adminQrGrid');
  if (!adminState.qrs.length) {
    grid.innerHTML = '<div class="card" style="padding:20px;">Aún no se han generado códigos QR.</div>';
    return;
  }

  grid.innerHTML = adminState.qrs
    .map(
      (q) => `
      <div class="card qr-card">
        <span class="badge badge-dark mono">${q.codigo}</span>
        <img src="${q.qr_data_url}" alt="QR ${q.codigo}" />
        <div>
          <div style="font-weight:700; font-size:14px;">${q.etiqueta_ubicacion}</div>
          <div style="font-size:12px; color:var(--atlas-text-muted);">${q.area} • ${q.escaneos_totales || 0} escaneos</div>
          <div style="font-size:12px; color:var(--atlas-forest-green); margin-top:4px; font-weight:600;">
            ${q.video?.titulo || q.video_id?.titulo || 'Video vinculado'}
          </div>
        </div>
        <div style="display:flex; gap:6px; width:100%;">
          <a href="/pwa.html?qr=${encodeURIComponent(q.codigo)}" target="_blank" class="btn btn-outline btn-sm" style="flex:1;">Probar</a>
          <a href="${q.qr_data_url}" download="${q.codigo}.png" class="btn btn-primary btn-sm" style="flex:1;">Descargar</a>
          <button class="btn btn-danger btn-sm" onclick="deleteQr('${q._id}')">✕</button>
        </div>
      </div>
    `
    )
    .join('');
}

function renderUsersAndCompanies() {
  document.getElementById('adminCompaniesBody').innerHTML = adminState.empresas
    .map(
      (e) => `
      <tr>
        <td><strong>${e.nombre}</strong></td>
        <td class="mono">${e.rfc || '-'}</td>
        <td>${e.industria || '-'}</td>
        <td><span class="badge badge-green">${e.plan}</span></td>
      </tr>
    `
    )
    .join('');

  document.getElementById('adminUsersBody').innerHTML = adminState.usuarios
    .map((u) => {
      const p = u.permisos || {};
      return `
      <tr>
        <td><strong>${u.nombre}</strong><br><span style="font-size:12px; color:var(--atlas-text-muted);">${u.puesto || ''}</span></td>
        <td>${u.correo}</td>
        <td><span class="badge badge-dark">${u.rol}</span><br><span style="font-size:12px;">${u.area || ''}</span></td>
        <td>
          <div style="display:flex; gap:4px; flex-wrap:wrap;">
            ${p.ver_videos ? '<span class="badge badge-green">Ver</span>' : ''}
            ${p.escanear_qr ? '<span class="badge badge-green">QR</span>' : ''}
            ${p.subir_videos ? '<span class="badge badge-info">Subir</span>' : ''}
            ${p.eliminar_videos ? '<span class="badge badge-warn">Eliminar</span>' : ''}
            ${p.generar_qr ? '<span class="badge badge-info">Crear QR</span>' : ''}
          </div>
        </td>
      </tr>
    `;
    })
    .join('');
}

async function deleteVideo(id) {
  if (!confirm('¿Eliminar este video y sus códigos QR asociados?')) return;
  const res = await fetch(`/api/videos/${id}`, { method: 'DELETE' });
  if (res.ok) {
    showToast('Video eliminado correctamente');
    await loadAllAdminData();
  }
}

async function deleteQr(id) {
  const res = await fetch(`/api/codigos-qr/${id}`, { method: 'DELETE' });
  if (res.ok) {
    showToast('Código QR eliminado');
    await loadAllAdminData();
  }
}

document.getElementById('uploadVideoForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const formData = new FormData(e.target);

  const res = await fetch('/api/videos', {
    method: 'POST',
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) {
    showToast(data.error || 'Error al subir video');
    return;
  }

  e.target.reset();
  showToast('Video subido exitosamente');
  await loadAllAdminData();
});

document.getElementById('generateQrForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const res = await fetch('/api/codigos-qr', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      video_id: f.video_id.value,
      etiqueta_ubicacion: f.etiqueta_ubicacion.value,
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
  await loadAllAdminData();
});

loadAllAdminData();
