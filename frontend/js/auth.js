// If already logged in, skip straight to the right dashboard
(function redirectIfLoggedIn() {
  if (Session.isLoggedIn()) {
    const user = Session.getUser();
    if (user) window.location.href = redirectForRole(user.role);
  }
})();

const loginForm = document.getElementById('loginForm');
if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById('loginError');
    const btn = document.getElementById('loginBtn');
    errorEl.textContent = '';
    btn.disabled = true;
    btn.textContent = 'Signing in…';

    try {
      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;
      const data = await apiRequest('/auth/login', { method: 'POST', body: { email, password } });
      Session.setToken(data.token);
      Session.setUser(data.user);
      window.location.href = redirectForRole(data.user.role);
    } catch (err) {
      errorEl.textContent = err.message;
      btn.disabled = false;
      btn.textContent = 'Sign in';
    }
  });
}

const registerForm = document.getElementById('registerForm');
if (registerForm) {
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById('registerError');
    const btn = document.getElementById('registerBtn');
    errorEl.textContent = '';
    btn.disabled = true;
    btn.textContent = 'Creating account…';

    try {
      const payload = {
        firstName: document.getElementById('firstName').value.trim(),
        lastName: document.getElementById('lastName').value.trim(),
        studentNumber: document.getElementById('studentNumber').value.trim(),
        email: document.getElementById('email').value.trim(),
        phone: document.getElementById('phone').value.trim(),
        password: document.getElementById('password').value,
      };
      const data = await apiRequest('/auth/register', { method: 'POST', body: payload });
      Session.setToken(data.token);
      Session.setUser(data.user);
      window.location.href = 'dashboard-student.html';
    } catch (err) {
      errorEl.textContent = err.message;
      btn.disabled = false;
      btn.textContent = 'Create account';
    }
  });
}
