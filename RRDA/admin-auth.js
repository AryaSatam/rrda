// admin-auth.js — handles admin login via PHP backend
(async function () {
  const form = document.getElementById('adminLoginForm');
  const emailEl = document.getElementById('adminEmail');
  const passEl = document.getElementById('adminPassword');

  function getCsrfTokenFromCookie() {
    const m = document.cookie.match(/(?:^|; )csrf_token=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  }

  async function api(path, opts = {}) {
    const res = await fetch(path, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { status: res.status, data });
    return data;
  }

  // Seed CSRF cookie by calling a GET endpoint first
  try { await api('api/auth.php?action=me'); } catch { /* ignore */ }

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const email = (emailEl?.value || '').trim().toLowerCase();
    const password = passEl?.value || '';
    try {
      const token = getCsrfTokenFromCookie();
      await api('api/auth.php?action=login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token },
        body: JSON.stringify({ email, password })
      });
      // On success redirect to manage users
      window.location.href = 'manage-users.html';
    } catch (err) {
      alert(err?.data?.error || err.message || 'Login failed');
    }
  });
})();
