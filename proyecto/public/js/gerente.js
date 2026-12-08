const gerenteState = {
  activeTab: 'analytics',
  userRoleFilter: 'all',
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

const gerenteMenu = [
  { id: 'analytics', label: 'Análisis y Gráficas', icon: 'analytics', view: 'view-gerente-analytics' },
  { id: 'videos', label: 'Videos Subidos', icon: 'video_library', view: 'view-gerente-videos' },
  { id: 'personal', label: 'Personal y Permisos', icon: 'group', view: 'view-gerente-personal' },
];

function renderTopPillMenu() {
  const nav = document.getElementById('topPillNav');
  nav.innerHTML = gerenteMenu
    .map(
      (item) => `
      <button type="button" class="nav-pill-btn ${gerenteState.activeTab === item.id ? 'active' : ''}" onclick="selectTopTab('${item.id}')">
        <span class="material-symbols-outlined">${item.icon}</span>
        <span>${item.label}</span>
      </button>
    `
    )
    .join('');
}

function selectTopTab(tabId) {
  const target = gerenteMenu.find((i) => i.id === tabId) || gerenteMenu[0];
  gerenteState.activeTab = target.id;
  document.querySelectorAll('.admin-view').forEach((v) => v.classList.remove('active'));
  document.getElementById(target.view).classList.add('active');
  renderTopPillMenu();
}

function setUserRoleFilter(roleFilter, btn) {
  gerenteState.userRoleFilter = roleFilter;
  btn.parentElement.querySelectorAll('.period-btn').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  renderPersonalTable();
}

async function loadGerenteData() {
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

    gerenteState.videos = await videosRes.json();
    gerenteState.qrs = await qrsRes.json();
    gerenteState.usuarios = await usersRes.json();
    gerenteState.empresas = await compRes.json();
    gerenteState.historial = await histRes.json();
    gerenteState.stats = await statsRes.json();

    const savedId = localStorage.getItem('atlas_active_user_id');
    const loggedUser = gerenteState.usuarios.find((u) => u._id === savedId);
    if (loggedUser?.rol === 'admin_sistema') {
      window.location.replace('/gen.html');
      return;
    }
    gerenteState.activeUser =
      gerenteState.usuarios.find((u) => u._id === savedId && u.rol === 'gerente_area') ||
      gerenteState.usuarios.find((u) => u.rol === 'gerente_area') ||
      gerenteState.usuarios[0];

    const activeCompanyId = String(
      gerenteState.activeUser?.empresa_id?._id ||
      gerenteState.activeUser?.empresa_id ||
      ''
    );
    gerenteState.activeCompanyId = activeCompanyId;

    if (activeCompanyId) {
      gerenteState.usuarios = gerenteState.usuarios.filter(
        (u) => String(u.empresa_id?._id || u.empresa_id || '') === activeCompanyId
      );
    }

    const companyName =
      gerenteState.activeUser?.empresa?.nombre ||
      gerenteState.activeUser?.empresa_id?.nombre ||
      gerenteState.empresas.find((e) => String(e._id) === activeCompanyId)?.nombre ||
      gerenteState.empresas[0]?.nombre ||
      'Empresa Contratante';

    document.getElementById('headerCompanyName').textContent = companyName;
    document.getElementById('headerUserRole').textContent = `Gerente de Área • ${gerenteState.activeUser?.nombre || ''}`;

    renderTopPillMenu();
    renderGerenteAnalytics();
    renderGerenteVideos();
    renderPersonalTable();
  } catch (err) {
    showToast('Error al cargar datos del servidor Express');
  }
}

function renderGerenteAnalytics() {
  const stats = gerenteState.stats || { daily: [], categorias: [], maquinas_top: [], uso_dispositivos: {}, usuarios_por_rol: {}, resumen: {} };
  const r = stats.resumen || {};
  const daily = stats.daily || [];

  document.getElementById('gKpiViews').textContent = r.total_vistas || 0;
  document.getElementById('gKpiScans').textContent = r.total_escaneos || 0;
  document.getElementById('gKpiActiveVideos').textContent = r.videos_activos ?? gerenteState.videos.filter((v) => v.estado !== false).length;
  document.getElementById('gKpiDisabledVideos').textContent = `${r.videos_deshabilitados || 0} deshabilitados`;
  document.getElementById('gKpiRate').textContent = `${r.tasa_completado || 0}%`;
  document.getElementById('gKpiUsersTotal').textContent = `${r.total_usuarios || gerenteState.usuarios.length} usuarios`;

  const maxVal = Math.max(3, ...daily.map((d) => d.total));
  document.getElementById('gerenteGridLines').innerHTML = [maxVal, Math.ceil(maxVal * 0.66), Math.ceil(maxVal * 0.33), 0]
    .map((v) => `<div class="chart-grid-line"><span>${v}</span></div>`)
    .join('');

  document.getElementById('gerenteWeeklyBars').innerHTML = daily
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

  // Máquinas con más escaneo
  const machinesEl = document.getElementById('gerenteMachinesChart');
  const topMachines = stats.maquinas_top || [];
  const maxScans = Math.max(1, ...topMachines.map((m) => m.escaneos));

  machinesEl.innerHTML = topMachines.length
    ? topMachines
        .map((m, idx) => {
          const pct = Math.max(25, Math.round((m.escaneos / maxScans) * 100));
          return `
          <div>
            <div class="cat-row">
              <div class="cat-icon">#${idx + 1}</div>
              <div class="cat-track">
                <div class="cat-fill" style="width:${pct}%;">
                  <span>${m.maquina}</span>
                  <span class="cat-pct-pill">${m.escaneos} esc.</span>
                </div>
              </div>
            </div>
            <div class="cat-caption">${m.codigo} • ${m.area} — ${m.video}</div>
          </div>
        `;
        })
        .join('')
    : '<div style="font-size:13px; color:var(--text-sub);">Aún no hay escaneos registrados.</div>';

  // Progreso por categoría
  const catList = document.getElementById('gerenteProgressChart');
  const cats = stats.categorias || [];
  const catIcons = ['precision_manufacturing', 'shield', 'inventory_2', 'straighten'];
  catList.innerHTML = cats.length
    ? cats
        .slice(0, 4)
        .map((c, i) => {
          const pct = Math.max(22, c.promedio || 0);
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
            <div class="cat-caption">${c.vistas} visualizaciones registradas</div>
          </div>
        `;
        })
        .join('')
    : '<div style="font-size:13px; color:var(--text-sub);">Sin categorías registradas aún.</div>';

  // Análisis completo del uso de la aplicación
  const dev = stats.uso_dispositivos || { Android: 0, iOS: 0, Web: 0 };
  const roles = stats.usuarios_por_rol || { empleado: 0, becario: 0, rh: 0 };
  document.getElementById('gerenteAppUsageBox').innerHTML = `
    <div style="background:#FFFFFF; padding:14px; border-radius:14px;">
      <div style="font-size:12.5px; font-weight:700; color:var(--text-sub); margin-bottom:8px;">USO POR DISPOSITIVO (PWA / WEB)</div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <span class="badge badge-navy">Android: ${dev.Android || 0}</span>
        <span class="badge badge-blue">iOS: ${dev.iOS || 0}</span>
        <span class="badge badge-cyan">Web: ${dev.Web || 0}</span>
      </div>
    </div>

    <div style="background:#FFFFFF; padding:14px; border-radius:14px;">
      <div style="font-size:12.5px; font-weight:700; color:var(--text-sub); margin-bottom:8px;">DISTRIBUCIÓN DE PERSONAL ACTIVO</div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <span class="badge badge-blue">Empleados: ${roles.empleado || 0}</span>
        <span class="badge badge-cyan">Becarios: ${roles.becario || 0}</span>
        <span class="badge badge-navy">RH: ${roles.rh || 0}</span>
      </div>
    </div>

    <div style="background:#FFFFFF; padding:14px; border-radius:14px; font-size:13px; color:var(--text-sub);">
      <strong>Resumen operativo:</strong> ${r.completados || 0} de ${r.total_vistas || 0} reproducciones fueron completadas al 100%, con ${r.total_escaneos || 0} lecturas QR acumuladas en planta.
    </div>
  `;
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
  const v = gerenteState.videos.find((item) => item._id === videoId);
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

function renderGerenteVideos() {
  document.getElementById('gerenteRecentVideosGrid').innerHTML = gerenteState.videos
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

  const tbody = document.getElementById('gerenteVideosTable');
  if (!gerenteState.videos.length) {
    tbody.innerHTML = '<tr><td colspan="5">No hay videos registrados.</td></tr>';
    return;
  }

  tbody.innerHTML = gerenteState.videos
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

function renderPersonalTable() {
  const companyInput = document.getElementById('userCompanyIdInput');
  if (companyInput) {
    companyInput.value = gerenteState.activeCompanyId || '';
  }

  const tbody = document.getElementById('gerenteUsersTable');
  let list = gerenteState.usuarios;

  if (gerenteState.userRoleFilter !== 'all') {
    list = list.filter((u) => u.rol === gerenteState.userRoleFilter);
  }

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="5">No hay usuarios en este filtro.</td></tr>';
    return;
  }

  tbody.innerHTML = list
    .map((u) => {
      const p = u.permisos || {};
      const empresaNombre =
        u.empresa?.nombre ||
        u.empresa_id?.nombre ||
        gerenteState.empresas.find((e) => e._id === u.empresa_id)?.nombre ||
        'Empresa asignada';

      const canDeletePerm = Boolean(p.eliminar_usuarios);

      const permCell =
        u.rol === 'rh'
          ? `<button type="button" class="switch-pill ${canDeletePerm ? 'granted' : ''}" onclick="toggleRhDeleteUserPerm('${u._id}', ${!canDeletePerm})">
               <span class="material-symbols-outlined" style="font-size:15px;">${canDeletePerm ? 'check' : 'close'}</span>
               <span>${canDeletePerm ? 'Autorizado a eliminar' : 'Sin permiso eliminar'}</span>
             </button>`
          : `<span class="badge ${canDeletePerm ? 'badge-navy' : 'badge-muted'}">
               ${u.rol === 'gerente_area' ? 'Control total' : 'Solo lectura'}
             </span>`;

      return `
      <tr>
        <td>
          <div style="font-weight:700;">${u.nombre}</div>
          <div style="font-size:12px; color:var(--b7); font-weight:600;">${empresaNombre}</div>
          <div style="font-size:11.5px; color:var(--text-sub);">${u.correo}</div>
        </td>
        <td>${u.area || '-'}<br><span style="font-size:11.5px; color:var(--text-sub);">${u.puesto || ''}</span></td>
        <td>
          <select class="form-control" style="padding:6px 10px; font-size:12.5px;" onchange="changeUserRole('${u._id}', this.value)">
            <option value="empleado" ${u.rol === 'empleado' ? 'selected' : ''}>Empleado</option>
            <option value="becario" ${u.rol === 'becario' ? 'selected' : ''}>Becario</option>
            <option value="rh" ${u.rol === 'rh' ? 'selected' : ''}>Recursos Humanos</option>
            <option value="gerente_area" ${u.rol === 'gerente_area' ? 'selected' : ''}>Gerente de Área</option>
          </select>
        </td>
        <td>${permCell}</td>
        <td>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" onclick="resetUserTempPassword('${u._id}')" title="Generar nueva contraseña temporal">
              <span class="material-symbols-outlined" style="font-size:15px;">vpn_key</span>
              <span>Clave</span>
            </button>
            <button type="button" class="btn btn-danger btn-sm" onclick="deleteUser('${u._id}')">Eliminar</button>
          </div>
        </td>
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
    await loadGerenteData();
  }
}

async function deleteVideo(id) {
  if (!confirm('¿Quitar definitivamente este video y sus códigos QR asociados?')) return;
  const res = await fetch(`/api/videos/${id}`, { method: 'DELETE' });
  if (res.ok) {
    showToast('Video quitado del catálogo');
    await loadGerenteData();
  }
}

async function changeUserRole(userId, newRole) {
  const res = await fetch(`/api/usuarios/${userId}/permisos`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rol: newRole }),
  });
  if (res.ok) {
    showToast('Rol actualizado');
    await loadGerenteData();
  }
}

async function toggleRhDeleteUserPerm(userId, allowDelete) {
  const res = await fetch(`/api/usuarios/${userId}/permisos`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ permisos: { eliminar_usuarios: allowDelete } }),
  });
  if (res.ok) {
    showToast(allowDelete ? 'Permiso otorgado a RH para eliminar perfiles' : 'Permiso revocado a RH');
    await loadGerenteData();
  }
}

async function deleteUser(userId) {
  if (!confirm('¿Eliminar este perfil de usuario?')) return;
  const res = await fetch(`/api/usuarios/${userId}`, { method: 'DELETE' });
  if (res.ok) {
    showToast('Perfil de usuario eliminado');
    await loadGerenteData();
  }
}

document.getElementById('gerenteUploadDriveForm').addEventListener('submit', async (e) => {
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
      subido_por: gerenteState.activeUser?._id,
      empresa_id: gerenteState.activeUser?.empresa_id,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    showToast(data.error || 'Error al subir video');
    return;
  }
  f.reset();
  showToast('Video de Google Drive guardado en MongoDB');
  await loadGerenteData();
});

function closeTempCredentialModal() {
  const modal = document.getElementById('tempCredentialModal');
  if (modal) modal.style.display = 'none';
}

function showTempCredentialModal({ nombre, correo, temp_password }) {
  if (!temp_password) return;
  const modal = document.getElementById('tempCredentialModal');
  const modalName = document.getElementById('modalCredName');
  const modalEmail = document.getElementById('modalCredEmail');
  const modalPass = document.getElementById('modalCredPass');
  const modalCopyBtn = document.getElementById('modalCopyCredBtn');
  if (modal && modalName && modalEmail && modalPass) {
    modalName.textContent = nombre || 'Colaborador';
    modalEmail.textContent = correo || '';
    modalPass.textContent = temp_password;
    modal.style.display = 'flex';
    if (modalCopyBtn) {
      modalCopyBtn.onclick = async () => {
        try {
          await navigator.clipboard.writeText(`Correo: ${correo}\nContraseña temporal: ${temp_password}`);
          showToast('Credenciales copiadas al portapapeles');
        } catch {
          showToast('No se pudo copiar automáticamente');
        }
      };
    }
  }

  const credBox = document.getElementById('tempCredentialBox');
  const credEmail = document.getElementById('tempCredEmail');
  const credPass = document.getElementById('tempCredPass');
  const copyBtn = document.getElementById('copyTempCredBtn');
  if (credBox && credEmail && credPass) {
    credEmail.textContent = correo || '';
    credPass.textContent = temp_password;
    credBox.style.display = 'flex';
    if (copyBtn) {
      copyBtn.onclick = async () => {
        try {
          await navigator.clipboard.writeText(`Correo: ${correo}\nContraseña temporal: ${temp_password}`);
          showToast('Credenciales copiadas al portapapeles');
        } catch {
          showToast('No se pudo copiar automáticamente');
        }
      };
    }
  }
}

async function resetUserTempPassword(userId) {
  const res = await fetch(`/api/usuarios/${userId}/reset-password`, { method: 'POST' });
  const data = await res.json();
  if (!res.ok) {
    showToast(data.error || 'No se pudo generar la clave temporal');
    return;
  }
  showTempCredentialModal(data);
  showToast('Nueva contraseña temporal generada');
}

document.getElementById('gerenteAddUserForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const res = await fetch('/api/usuarios', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nombre: f.nombre.value,
      correo: f.correo.value,
      empresa_id: gerenteState.activeCompanyId || f.empresa_id.value,
      puesto: f.puesto.value,
      area: f.area.value,
      rol: f.rol.value,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    showToast(data.error || 'Error al registrar colaborador');
    return;
  }
  f.reset();

  showTempCredentialModal(data);
  showToast(`Colaborador (${data.rol}) registrado con contraseña temporal`);
  await loadGerenteData();
});

initTheme();
renderTopPillMenu();
loadGerenteData();
