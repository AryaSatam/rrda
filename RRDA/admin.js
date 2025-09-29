// admin.js — Admin-only Manage Users UI
(function () {
  const qs = (s, r = document) => r.querySelector(s);
  const qsa = (s, r = document) => Array.from(r.querySelectorAll(s));

  const searchInput = qs('#searchInput');
  const roleFilter = qs('#roleFilter');
  const statusFilter = qs('#statusFilter');
  const usersGrid = qs('#usersGrid');
  const refreshBtn = qs('#refreshBtn');
  const prevPageBtn = qs('#prevPage');
  const nextPageBtn = qs('#nextPage');
  const pageInfo = qs('#pageInfo');

  const statTotal = qs('#statTotal');
  const statActive = qs('#statActive');
  const statInstructors = qs('#statInstructors');
  const statStudents = qs('#statStudents');

  let page = 1;
  const size = 12;
  let total = 0;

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

  async function ensureAdminSession() {
    const me = await api('api/auth.php?action=me');
    if (!me.user || me.user.role !== 'admin') {
      alert('Admins only');
      window.location.href = 'index.html';
      throw new Error('Not admin');
    }
    return me.user;
  }

  function renderUsers(items) {
    if (!usersGrid) return;
    usersGrid.innerHTML = items.map(u => `
      <article class="card">
        <div class="card-body">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
            <div style="width:36px;height:36px;border-radius:999px;background:#0e1422;border:1px solid var(--border);display:inline-flex;align-items:center;justify-content:center;color:var(--muted);font-weight:700;">
              ${u.name ? u.name[0].toUpperCase() : '?'}
            </div>
            <div>
              <h3 style="margin:0;">${u.name}</h3>
              <div class="muted" style="font-size:13px;">${u.email}</div>
            </div>
          </div>
          <p class="muted" style="margin:6px 0;">Phone: ${u.phone || '—'}</p>
          <p class="muted" style="margin:6px 0;">Role: <strong>${u.role}</strong> · Status: <strong>${u.status}</strong></p>
          <div class="card-actions">
            <button class="btn btn-small" data-act="role" data-id="${u.id}">Change Role</button>
            <button class="btn btn-small" data-act="status" data-id="${u.id}">Toggle Status</button>
            <button class="btn btn-small btn-ghost" data-act="delete" data-id="${u.id}">Delete</button>
          </div>
        </div>
      </article>
    `).join('');
  }

  function updatePageInfo() {
    const pages = Math.max(1, Math.ceil(total / size));
    pageInfo.textContent = `Page ${page} of ${pages}`;
    prevPageBtn.disabled = page <= 1;
    nextPageBtn.disabled = page >= pages;
  }

  async function loadStats() {
    const s = await api('api/users.php?action=stats');
    statTotal.textContent = String(s.total);
    statActive.textContent = String(s.active);
    statInstructors.textContent = String(s.instructors);
    statStudents.textContent = String(s.students);
  }

  async function loadUsers() {
    const q = encodeURIComponent((searchInput?.value || '').trim());
    const r = encodeURIComponent(roleFilter?.value || '');
    const st = encodeURIComponent(statusFilter?.value || '');
    const data = await api(`api/users.php?action=list&q=${q}&role=${r}&status=${st}&page=${page}&size=${size}`);
    total = data.total;
    renderUsers(data.items || []);
    updatePageInfo();
  }

  async function updateUser(payload) {
    const token = getCsrfTokenFromCookie();
    await api('api/users.php?action=update', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token },
      body: JSON.stringify(payload),
    });
  }

  async function deleteUser(id) {
    const token = getCsrfTokenFromCookie();
    await api(`api/users.php?action=delete&id=${id}`, {
      method: 'DELETE',
      headers: { 'X-CSRF-Token': token },
    });
  }

  function bindEvents() {
    if (refreshBtn) refreshBtn.addEventListener('click', () => { page = 1; loadUsers(); loadStats(); });
    if (prevPageBtn) prevPageBtn.addEventListener('click', () => { if (page > 1) { page--; loadUsers(); } });
    if (nextPageBtn) nextPageBtn.addEventListener('click', () => { page++; loadUsers(); });
    if (searchInput) searchInput.addEventListener('input', () => { page = 1; loadUsers(); });
    if (roleFilter) roleFilter.addEventListener('change', () => { page = 1; loadUsers(); });
    if (statusFilter) statusFilter.addEventListener('change', () => { page = 1; loadUsers(); });

    if (usersGrid) usersGrid.addEventListener('click', async (e) => {
      const t = e.target;
      if (!(t instanceof Element)) return;
      const act = t.getAttribute('data-act');
      const id = Number(t.getAttribute('data-id') || 0);
      if (!act || !id) return;

      try {
        if (act === 'role') {
          const role = prompt('Enter role: admin / instructor / student');
          if (!role) return;
          await updateUser({ id, role });
        } else if (act === 'status') {
          const status = prompt('Enter status: active / inactive');
          if (!status) return;
          await updateUser({ id, status });
        } else if (act === 'delete') {
          if (!confirm('Delete this user? (Admins cannot be deleted)')) return;
          await deleteUser(id);
        }
        await loadUsers();
        await loadStats();
      } catch (err) {
        alert(err?.data?.error || err.message || 'Action failed');
      }
    });
  }

  (async function init() {
    try {
      await ensureAdminSession();
      bindEvents();
      await loadStats();
      await loadUsers();
    } catch (e) {
      // already redirected if not admin
    }
  })();
})();
