const SESSION_DURATION_MS = 60 * 60 * 1000; // 1 hora
const SESSION_USER_KEY = 'atlas_active_user_id';
const SESSION_ROLE_KEY = 'atlas_active_user_role';
const SESSION_EXPIRES_KEY = 'atlas_session_expires_at';

function saveGearSession(user) {
  if (!user || !user._id) return;
  localStorage.setItem(SESSION_USER_KEY, String(user._id));
  localStorage.setItem(SESSION_ROLE_KEY, String(user.rol || 'empleado'));
  localStorage.setItem(SESSION_EXPIRES_KEY, String(Date.now() + SESSION_DURATION_MS));
}

function clearGearSession() {
  localStorage.removeItem(SESSION_USER_KEY);
  localStorage.removeItem(SESSION_ROLE_KEY);
  localStorage.removeItem(SESSION_EXPIRES_KEY);
}

function isGearSessionActive() {
  const userId = localStorage.getItem(SESSION_USER_KEY);
  const expiresAt = Number(localStorage.getItem(SESSION_EXPIRES_KEY) || 0);
  if (!userId || !expiresAt || Date.now() > expiresAt) {
    clearGearSession();
    return false;
  }
  return true;
}

function getDashboardByRole(rol) {
  if (rol === 'admin_sistema') return '/gen.html';
  if (rol === 'gerente_area') return '/gerente.html';
  if (rol === 'rh') return '/rh.html';
  return '/pwa.html';
}

async function resumeActiveSessionIfValid(customRedirect = '') {
  if (!isGearSessionActive()) return false;
  const userId = localStorage.getItem(SESSION_USER_KEY);
  try {
    const res = await fetch('/api/usuarios');
    if (!res.ok) return false;
    const usuarios = await res.json();
    const user = usuarios.find((u) => String(u._id) === String(userId) && u.estado !== false);
    if (!user) {
      clearGearSession();
      return false;
    }
    localStorage.setItem(SESSION_ROLE_KEY, String(user.rol || 'empleado'));
    if (user.rol === 'admin_sistema') {
      window.location.replace('/gen.html');
      return true;
    }
    window.location.replace(customRedirect || getDashboardByRole(user.rol));
    return true;
  } catch {
    return false;
  }
}

function enforceDashboardSession() {
  if (!isGearSessionActive()) {
    const target = window.location.pathname + window.location.search;
    window.location.replace('/iniciar_sesion.html?redirect=' + encodeURIComponent(target));
    return false;
  }
  return true;
}
