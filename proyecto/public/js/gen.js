const genState = {
  activeTab: 'empresas',
  activeUser: null,
  empresas: [],
  usuarios: [],
  videos: [],
  lastTempPass: '',
};

function redirectByRole(rol) {
  if (rol === 'gerente_area') {
    window.location.replace('/gerente.html');
  } else if (rol === 'rh') {
    window.location.replace('/rh.html');
  } else {
    window.location.replace('/pwa.html');
  }
}

const genMenu = [
  { id: 'empresas', label: 'Empresas', icon: 'domain', view: 'view-gen-empresas' },
  { id: 'gerentes', label: 'Gerentes de Área', icon: 'manage_accounts', view: 'view-gen-gerentes' },
];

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
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

function logoutSession() {
  clearGearSession();
  window.location.href = '/';
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getEntityCompanyId(entity) {
  if (!entity) return '';
  if (typeof entity.empresa_id === 'object' && entity.empresa_id !== null) {
    return String(entity.empresa_id._id || '');
  }
  return String(entity.empresa_id || '');
}

function getEntityCompanyName(entity) {
  if (entity?.empresa?.nombre) return entity.empresa.nombre;
  if (entity?.empresa_id?.nombre) return entity.empresa_id.nombre;
  const id = getEntityCompanyId(entity);
  const found = genState.empresas.find((e) => String(e._id) === id);
  return found ? found.nombre : 'Sin empresa';
}

function renderTopPillMenu() {
  const nav = document.getElementById('topPillNav');
  if (!nav) return;
  nav.innerHTML = genMenu
    .map(
      (item) => `
      <button type="button" class="nav-pill-btn ${genState.activeTab === item.id ? 'active' : ''}" onclick="selectTopTab('${item.id}')">
        <span class="material-symbols-outlined">${item.icon}</span>
        <span>${item.label}</span>
      </button>
    `
    )
    .join('');
}

function selectTopTab(tabId) {
  const target = genMenu.find((i) => i.id === tabId) || genMenu[0];
  genState.activeTab = target.id;
  document.querySelectorAll('.admin-view').forEach((v) => v.classList.remove('active'));
  const viewEl = document.getElementById(target.view);
  if (viewEl) viewEl.classList.add('active');
  renderTopPillMenu();
}

function assignManagerForCompany(companyId) {
  selectTopTab('gerentes');
  const select = document.getElementById('mgrEmpresa');
  if (select && companyId) {
    select.value = companyId;
  }
  const nameInput = document.getElementById('mgrNombre');
  if (nameInput) nameInput.focus();
}

function renderKpis() {
  const activeCompanies = genState.empresas.filter((e) => e.estado !== false).length;
  const kpiEl = document.getElementById('genKpiCompanies');
  if (kpiEl) kpiEl.textContent = activeCompanies;
}

function populateCompanySelects() {
  const mgrSelect = document.getElementById('mgrEmpresa');
  const filterSelect = document.getElementById('mgrFilterEmpresa');
  const prevMgrVal = mgrSelect ? mgrSelect.value : '';
  const prevFilterVal = filterSelect ? filterSelect.value : 'all';

  if (mgrSelect) {
    if (!genState.empresas.length) {
      mgrSelect.innerHTML = '<option value="">Primero crea una empresa</option>';
    } else {
      mgrSelect.innerHTML = genState.empresas
        .map((e) => `<option value="${escapeHtml(e._id)}">${escapeHtml(e.nombre)}</option>`)
        .join('');
      if (prevMgrVal && genState.empresas.some((e) => String(e._id) === prevMgrVal)) {
        mgrSelect.value = prevMgrVal;
      }
    }
  }

  if (filterSelect) {
    filterSelect.innerHTML =
      '<option value="all">Todas las empresas</option>' +
      genState.empresas
        .map((e) => `<option value="${escapeHtml(e._id)}">${escapeHtml(e.nombre)}</option>`)
        .join('');
    if (prevFilterVal === 'all' || genState.empresas.some((e) => String(e._id) === prevFilterVal)) {
      filterSelect.value = prevFilterVal;
    }
  }
}

function renderCompaniesTable() {
  const tbody = document.getElementById('genCompaniesBody');
  if (!tbody) return;
  const query = (document.getElementById('companySearchInput')?.value || '').trim().toLowerCase();

  const filtered = genState.empresas.filter((e) => {
    if (!query) return true;
    return (
      (e.nombre || '').toLowerCase().includes(query) ||
      (e.industria || '').toLowerCase().includes(query) ||
      (e.correo || '').toLowerCase().includes(query)
    );
  });

  if (!filtered.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center; color:var(--text-sub); padding:24px;">
          No hay empresas registradas que coincidan con la búsqueda.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered
    .map((emp) => {
      const empId = String(emp._id);
      const empUsers = genState.usuarios.filter((u) => getEntityCompanyId(u) === empId);
      const mgrCount = empUsers.filter((u) => u.rol === 'gerente_area').length;
      const planLabel = emp.plan || '1 Mes';
      const contactParts = [emp.correo, emp.telefono].filter(Boolean).map(escapeHtml).join(' • ') || 'Sin contacto';

      return `
        <tr>
          <td>
            <div style="font-weight:700;">${escapeHtml(emp.nombre)}</div>
            <div style="font-size:12px; color:var(--text-sub);">${escapeHtml(emp.direccion || 'Sin dirección')}</div>
          </td>
          <td>${escapeHtml(emp.industria || 'Manufactura')}</td>
          <td><span class="badge badge-blue">${escapeHtml(planLabel)}</span></td>
          <td style="font-size:12.5px; color:var(--text-sub);">${contactParts}</td>
          <td><span class="badge ${mgrCount > 0 ? 'badge-cyan' : 'badge-warn'}">${mgrCount} gerente${mgrCount === 1 ? '' : 's'}</span></td>
          <td class="mono">${empUsers.length}</td>
          <td>
            <div class="gen-actions-cell">
              <button type="button" class="btn btn-outline btn-sm" onclick="assignManagerForCompany('${escapeHtml(empId)}')">
                <span class="material-symbols-outlined">person_add</span>
                <span>Asignar Gerente</span>
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');
}

function renderManagersTable() {
  const tbody = document.getElementById('genManagersBody');
  if (!tbody) return;
  const filterCompany = document.getElementById('mgrFilterEmpresa')?.value || 'all';

  const managers = genState.usuarios.filter((u) => {
    if (u.rol !== 'gerente_area') return false;
    if (filterCompany !== 'all' && getEntityCompanyId(u) !== filterCompany) return false;
    return true;
  });

  if (!managers.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align:center; color:var(--text-sub); padding:24px;">
          No hay Gerentes de Área registrados para este filtro.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = managers
    .map((mgr) => {
      const companyName = getEntityCompanyName(mgr);
      const isActive = mgr.estado !== false;
      return `
        <tr>
          <td style="font-weight:700;">${escapeHtml(mgr.nombre)}</td>
          <td class="mono" style="font-size:12.5px;">${escapeHtml(mgr.correo)}</td>
          <td><span class="badge badge-blue">${escapeHtml(companyName)}</span></td>
          <td style="font-size:12.5px; color:var(--text-sub);">${escapeHtml(mgr.puesto || 'Gerente de Área')} • ${escapeHtml(mgr.area || 'Operaciones')}</td>
          <td><span class="badge ${isActive ? 'badge-cyan' : 'badge-muted'}">${isActive ? 'Activo' : 'Inactivo'}</span></td>
          <td>
            <div class="gen-actions-cell">
              <button type="button" class="btn btn-outline btn-sm" onclick="resetManagerPassword('${escapeHtml(mgr._id)}', '${escapeHtml(mgr.nombre)}')" title="Generar nueva contraseña temporal">
                <span class="material-symbols-outlined">key</span>
                <span>Restablecer</span>
              </button>
              <button type="button" class="btn btn-danger btn-sm" onclick="deleteManager('${escapeHtml(mgr._id)}', '${escapeHtml(mgr.nombre)}')" title="Eliminar gerente">
                <span class="material-symbols-outlined">delete</span>
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');
}

function showTempPasswordBanner(title, tempPassword) {
  genState.lastTempPass = tempPassword;
  const banner = document.getElementById('tempPassBanner');
  const titleEl = document.getElementById('tempPassTitle');
  const valEl = document.getElementById('tempPassValue');
  if (titleEl) titleEl.textContent = title;
  if (valEl) valEl.textContent = tempPassword;
  if (banner) banner.classList.add('visible');
}

async function copyTempPassword() {
  if (!genState.lastTempPass) return;
  try {
    await navigator.clipboard.writeText(genState.lastTempPass);
    showToast('Contraseña copiada al portapapeles');
  } catch {
    showToast(`Contraseña: ${genState.lastTempPass}`);
  }
}

async function handleCreateCompany(event) {
  event.preventDefault();
  const btn = document.getElementById('createCompanyBtn');
  const payload = {
    nombre: document.getElementById('empNombre').value.trim(),
    industria: document.getElementById('empIndustria').value.trim() || 'Manufactura',
    plan: document.getElementById('empPlan').value,
    correo: document.getElementById('empCorreo').value.trim(),
    telefono: document.getElementById('empTelefono').value.trim(),
    direccion: document.getElementById('empDireccion').value.trim(),
  };

  if (!payload.nombre) {
    showToast('El nombre de la empresa es obligatorio');
    return;
  }

  try {
    if (btn) btn.disabled = true;
    const res = await fetch('/api/empresas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'No se pudo crear la empresa');

    document.getElementById('createCompanyForm').reset();
    showToast(`Empresa "${data.nombre}" creada correctamente`);
    await loadGenData();
  } catch (err) {
    showToast(err.message || 'Error al guardar la empresa');
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function handleCreateManager(event) {
  event.preventDefault();
  const btn = document.getElementById('createManagerBtn');
  const empresa_id = document.getElementById('mgrEmpresa').value;
  const nombre = document.getElementById('mgrNombre').value.trim();
  const correo = document.getElementById('mgrCorreo').value.trim();
  const puesto = document.getElementById('mgrPuesto').value.trim() || 'Gerente de Área';
  const area = document.getElementById('mgrArea').value.trim() || 'Operaciones';
  const contraseña = document.getElementById('mgrPassword').value.trim();

  if (!empresa_id) {
    showToast('Primero selecciona o crea una empresa');
    return;
  }
  if (!nombre || !correo) {
    showToast('Nombre y correo del gerente son obligatorios');
    return;
  }

  try {
    if (btn) btn.disabled = true;
    const res = await fetch('/api/usuarios', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        empresa_id,
        nombre,
        correo,
        contraseña,
        rol: 'gerente_area',
        puesto,
        area,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'No se pudo registrar al gerente');

    document.getElementById('mgrNombre').value = '';
    document.getElementById('mgrCorreo').value = '';
    document.getElementById('mgrPassword').value = '';

    if (data.temp_password) {
      showTempPasswordBanner(`Gerente "${data.nombre}" registrado`, data.temp_password);
    }
    showToast(`Gerente "${data.nombre}" asignado correctamente`);
    await loadGenData();
  } catch (err) {
    showToast(err.message || 'Error al registrar gerente');
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function resetManagerPassword(userId, userName) {
  if (!confirm(`¿Generar una nueva contraseña temporal para ${userName}?`)) return;
  try {
    const res = await fetch(`/api/usuarios/${encodeURIComponent(userId)}/reset-password`, {
      method: 'POST',
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'No se pudo restablecer la contraseña');
    if (data.temp_password) {
      showTempPasswordBanner(`Nueva contraseña para ${userName}`, data.temp_password);
    }
    showToast(`Contraseña restablecida para ${userName}`);
  } catch (err) {
    showToast(err.message || 'Error al restablecer contraseña');
  }
}

async function deleteManager(userId, userName) {
  if (!confirm(`¿Eliminar al gerente "${userName}"?`)) return;
  try {
    const res = await fetch(`/api/usuarios/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'No se pudo eliminar al gerente');
    showToast(`Gerente "${userName}" eliminado`);
    await loadGenData();
  } catch (err) {
    showToast(err.message || 'Error al eliminar gerente');
  }
}

async function loadGenData() {
  if (!enforceDashboardSession()) return;
  const savedId = localStorage.getItem('atlas_active_user_id');

  try {
    const [empRes, usrRes, vidRes] = await Promise.all([
      fetch('/api/empresas'),
      fetch('/api/usuarios'),
      fetch('/api/videos'),
    ]);
    genState.empresas = await empRes.json();
    genState.usuarios = await usrRes.json();
    genState.videos = await vidRes.json();

    const activeUser = genState.usuarios.find((u) => String(u._id) === String(savedId) && u.estado !== false);
    if (!activeUser) {
      localStorage.removeItem('atlas_active_user_id');
      window.location.replace('/iniciar_sesion.html?redirect=' + encodeURIComponent('/gen.html'));
      return;
    }
    if (activeUser.rol !== 'admin_sistema') {
      redirectByRole(activeUser.rol);
      return;
    }
    genState.activeUser = activeUser;

    renderKpis();
    populateCompanySelects();
    renderCompaniesTable();
    renderManagersTable();
  } catch {
    showToast('Error al cargar datos del servidor');
  }
}

initTheme();
renderTopPillMenu();
loadGenData();
