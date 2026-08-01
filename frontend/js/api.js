/*
 * PESMS frontend — API client
 *
 * IMPORTANT: change API_BASE_URL to your deployed backend URL (Render), e.g.
 *   const API_BASE_URL = "https://pesms-backend.onrender.com/api";
 * For local development it points at localhost:5000.
 */
const API_BASE_URL = (() => {
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') {
    return 'http://localhost:5000/api';
  }
  // TODO: replace with your live Render backend URL after deployment
  return 'https://pesms-backend.onrender.com/api';
})();

const Session = {
  getToken: () => localStorage.getItem('pesms_token'),
  setToken: (token) => localStorage.setItem('pesms_token', token),
  getUser: () => {
    const raw = localStorage.getItem('pesms_user');
    return raw ? JSON.parse(raw) : null;
  },
  setUser: (user) => localStorage.setItem('pesms_user', JSON.stringify(user)),
  clear: () => {
    localStorage.removeItem('pesms_token');
    localStorage.removeItem('pesms_user');
  },
  isLoggedIn: () => !!Session.getToken(),
};

/**
 * Core request helper. Automatically attaches the JWT and parses JSON.
 * Pass `isFormData: true` when sending a multipart form (file uploads).
 */
async function apiRequest(path, { method = 'GET', body = null, isFormData = false } = {}) {
  const headers = {};
  const token = Session.getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (!isFormData && body) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
    });
  } catch (networkErr) {
    throw new Error('Could not reach the server. Please check your connection and try again.');
  }

  let data;
  try {
    data = await res.json();
  } catch (parseErr) {
    throw new Error('Unexpected response from the server.');
  }

  if (!res.ok) {
    if (res.status === 401) {
      Session.clear();
      if (!window.location.pathname.includes('index.html') && window.location.pathname !== '/') {
        window.location.href = 'index.html';
      }
    }
    throw new Error(data.message || 'Something went wrong.');
  }

  return data;
}

/** Redirects to login if not authenticated; call at the top of protected pages. */
function requireAuth(allowedRoles = []) {
  if (!Session.isLoggedIn()) {
    window.location.href = 'index.html';
    return null;
  }
  const user = Session.getUser();
  if (allowedRoles.length && !allowedRoles.includes(user.role)) {
    window.location.href = redirectForRole(user.role);
    return null;
  }
  return user;
}

function redirectForRole(role) {
  if (role === 'admin') return 'dashboard-admin.html';
  if (role === 'lecturer') return 'dashboard-lecturer.html';
  return 'dashboard-student.html';
}

/** Small toast notification helper */
function showToast(message, type = 'success') {
  let region = document.querySelector('.toast-region');
  if (!region) {
    region = document.createElement('div');
    region.className = 'toast-region';
    document.body.appendChild(region);
  }
  const bg = type === 'error' ? 'danger' : type === 'info' ? 'info' : 'success';
  const el = document.createElement('div');
  el.className = `alert alert-${bg} shadow-sm mb-2`;
  el.style.minWidth = '260px';
  el.textContent = message;
  region.appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

function formatDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function statusLabel(status) {
  const labels = {
    pending: 'Pending',
    under_review: 'Under review',
    approved: 'Approved',
    rejected: 'Rejected',
    needs_revision: 'Needs revision',
  };
  return labels[status] || status;
}

function initials(firstName, lastName) {
  return `${(firstName || '?')[0]}${(lastName || '?')[0]}`.toUpperCase();
}

function logout() {
  Session.clear();
  window.location.href = 'index.html';
}
