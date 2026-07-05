/* ============================================
   PLAYZO ADMIN - AUTH (separate from Playzo app)
   ============================================ */

const ADMIN_USERS_KEY = "playzo_admin_users";
const ADMIN_SESSION_KEY = "playzo_admin_session";

const DEFAULT_ADMIN_ACCOUNTS = [
  {
    email: "saadplayzocare@gmail.com",
    password: "zarlasht_saifkhan11422",
    name: "Saad Admin",
    role: "super"
  }
];

function initAdminAccounts() {
  const raw = localStorage.getItem(ADMIN_USERS_KEY);
  if (raw) return;
  localStorage.setItem(ADMIN_USERS_KEY, JSON.stringify(DEFAULT_ADMIN_ACCOUNTS));
}

function getAdminUsers() {
  initAdminAccounts();
  try {
    return JSON.parse(localStorage.getItem(ADMIN_USERS_KEY)) || [];
  } catch {
    return [];
  }
}

function saveAdminUsers(list) {
  localStorage.setItem(ADMIN_USERS_KEY, JSON.stringify(list));
}

function findAdminByEmail(email) {
  return getAdminUsers().find(a => a.email.toLowerCase() === email.toLowerCase());
}

function adminLogin(email, password) {
  const admin = findAdminByEmail(email);
  if (!admin || admin.password !== password) {
    return { ok: false, msg: "Invalid email or password." };
  }
  localStorage.setItem(ADMIN_SESSION_KEY, admin.email);
  return { ok: true, admin };
}

function getAdminSession() {
  const email = localStorage.getItem(ADMIN_SESSION_KEY);
  if (!email) return null;
  return findAdminByEmail(email);
}

function adminLogout() {
  localStorage.removeItem(ADMIN_SESSION_KEY);
}

function requireAdmin() {
  if (!getAdminSession()) {
    window.location.href = "index.html";
    return false;
  }
  return true;
}

function isSuperAdmin() {
  const s = getAdminSession();
  return s && s.role === "super";
}

function addAdminAccount(data) {
  if (!isSuperAdmin()) return { ok: false, msg: "Only super admin can add accounts." };
  const list = getAdminUsers();
  if (findAdminByEmail(data.email)) return { ok: false, msg: "Email already exists." };
  if (!data.password || data.password.length < 6) return { ok: false, msg: "Password min 6 characters." };
  list.push({
    email: data.email.trim().toLowerCase(),
    password: data.password,
    name: data.name || "Admin",
    role: "admin"
  });
  saveAdminUsers(list);
  return { ok: true };
}

initAdminAccounts();
