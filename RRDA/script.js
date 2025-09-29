// Mobile nav toggle
const toggle = document.querySelector('.menu-toggle');
const nav = document.getElementById('primary-nav');
if (toggle && nav) {
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });
}

// Smooth scroll for in-page links
const links = document.querySelectorAll('a[href^="#"]');
links.forEach(link => {
  link.addEventListener('click', e => {
    const id = link.getAttribute('href');
    if (!id || id === '#') return;
    const target = document.querySelector(id);
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      nav?.classList.remove('open');
      toggle?.setAttribute('aria-expanded', 'false');
    }
  });
});

// Year in footer
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear().toString();

// ----- Management UI Logic -----
(function () {
  // --- Simple Auth Layer ---
  const CURRENT_USER_KEY = 'rrda_current_user';
  const getCurrentUser = () => {
    try { return JSON.parse(localStorage.getItem(CURRENT_USER_KEY) || 'null'); } catch { return null; }
  };

  // Profile dropdown & logout (global wiring)
  const profileToggle = document.getElementById('profileToggle');
  const profileMenu = document.getElementById('profileMenu');
  if (profileToggle && profileMenu) {
    const items = Array.from(profileMenu.querySelectorAll('[role="menuitem"]'));
    function openMenu() {
      profileMenu.hidden = false;
      profileMenu.classList.add('open');
      profileToggle.setAttribute('aria-expanded', 'true');
    }
    function closeMenu() {
      profileMenu.classList.remove('open');
      profileMenu.hidden = true;
      profileToggle.setAttribute('aria-expanded', 'false');
    }
    function toggleMenu() {
      if (profileMenu.hidden) openMenu(); else closeMenu();
    }
    function focusItem(index) {
      if (!items.length) return;
      const i = (index + items.length) % items.length;
      items[i].focus();
    }
    profileToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const wasHidden = profileMenu.hidden;
      toggleMenu();
      if (wasHidden) focusItem(0);
    });
    profileToggle.addEventListener('keydown', (e) => {
      const key = e.key;
      if (key === 'ArrowDown' || key === 'Enter' || key === ' ') {
        e.preventDefault();
        openMenu();
        focusItem(0);
      } else if (key === 'ArrowUp') {
        e.preventDefault();
        openMenu();
        focusItem(items.length - 1);
      } else if (key === 'Escape') {
        closeMenu();
      }
    });
    profileMenu.addEventListener('keydown', (e) => {
      const key = e.key;
      const currentIndex = items.indexOf(document.activeElement);
      if (key === 'Escape') {
        e.preventDefault();
        closeMenu();
        profileToggle.focus();
      } else if (key === 'ArrowDown') {
        e.preventDefault();
        focusItem((currentIndex + 1) % items.length);
      } else if (key === 'ArrowUp') {
        e.preventDefault();
        focusItem((currentIndex - 1 + items.length) % items.length);
      } else if (key === 'Home') {
        e.preventDefault();
        focusItem(0);
      } else if (key === 'End') {
        e.preventDefault();
        focusItem(items.length - 1);
      }
    });
    document.addEventListener('click', (e) => {
      if (profileMenu.hidden) return;
      if (!profileMenu.contains(e.target) && e.target !== profileToggle) {
        closeMenu();
      }
    });
    profileMenu.addEventListener('focusout', (e) => {
      // Close if focus leaves both toggle and menu
      setTimeout(() => {
        const active = document.activeElement;
        if (!profileMenu.contains(active) && active !== profileToggle) {
          closeMenu();
        }
      }, 0);
    });
  }
  // Proactively fetch profile when profile icon is opened (non-blocking)
  if (profileToggle) {
    profileToggle.addEventListener('click', () => {
      try { window.dispatchEvent(new CustomEvent('rrda:prefetch-profile')); } catch {}
    });
  }
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      try { sessionStorage.removeItem('rrda_role'); } catch {}
      localStorage.removeItem('rrda_profile');
      localStorage.removeItem('rrda_attendance');
      localStorage.removeItem('rrda_payments');
      localStorage.removeItem('rrda_role');
      localStorage.removeItem('rrda_current_user');
      window.location.href = 'login.html';
    });
  }
  const setCurrentUser = (u) => localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(u));
  const clearCurrentUser = () => localStorage.removeItem(CURRENT_USER_KEY);

  // Login / Signup handling (PHP backend with graceful fallback)
  const USERS_KEY = 'rrda_users_store';
  const readUsers = () => { try { return JSON.parse(localStorage.getItem(USERS_KEY) || '[]'); } catch { return []; } };
  const writeUsers = (u) => localStorage.setItem(USERS_KEY, JSON.stringify(u));

  // CSRF token from cookie (set after calling auth.php?action=me once)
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
  // Warm up CSRF cookie
  api('api/auth.php?action=me').catch(()=>{});

  const loginForm = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');
  const toggleBtn = document.getElementById('toggleSignup');
  const backToLoginBtn = document.getElementById('backToLogin');
  const authTitle = document.getElementById('authTitle');
  const authHint = document.getElementById('authHint');
  const adminConfirmDialog = document.getElementById('adminConfirmDialog');

  // Dynamic roles on signup: if no admin exists -> show Admin/Instructor/Student, else Instructor/Student only
  async function populateRoles() {
    const sel = document.getElementById('regRole');
    const hint = document.getElementById('regRoleHint');
    if (!sel) return;
    sel.innerHTML = '';
    try {
      const { exists } = await api('api/auth.php?action=adminExists');
      const opts = [];
      if (!exists) {
        opts.push(['admin', 'Admin']);
        if (hint) hint.textContent = 'No admin exists yet. Creating an admin grants full control.';
      } else {
        if (hint) hint.textContent = 'An admin already exists. Choose Instructor or Student.';
      }
      opts.push(['instructor', 'Instructor']);
      opts.push(['student', 'Student']);
      sel.innerHTML = opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
      sel.value = 'student';
    } catch {
      // Fallback: local roles
      sel.innerHTML = ['student','instructor','admin'].map(r => `<option value="${r}">${r[0].toUpperCase()+r.slice(1)}</option>`).join('');
      sel.value = 'student';
    }
  }

  // Admin confirm flow when selecting admin
  function setupAdminConfirm() {
    const sel = document.getElementById('regRole');
    if (!sel || !adminConfirmDialog) return;
    sel.addEventListener('change', async () => {
      if (sel.value !== 'admin') return;
      // Check again in real-time
      try {
        const { exists } = await api('api/auth.php?action=adminExists');
        if (exists) {
          alert('An admin already exists. Choose Instructor or Student.');
          sel.value = 'student';
          return;
        }
      } catch {}
      // Show modal confirm
      const res = await new Promise(resolve => {
        adminConfirmDialog.addEventListener('close', function onClose() { adminConfirmDialog.removeEventListener('close', onClose); resolve(adminConfirmDialog.returnValue); });
        adminConfirmDialog.showModal();
      });
      if (res !== 'confirm') sel.value = 'student';
    });
  }

  // Email availability check with debounce
  function setupEmailAvailability() {
    const emailEl = document.getElementById('regEmail');
    const hint = document.getElementById('regEmailHint');
    if (!emailEl) return;
    let t = 0;
    emailEl.addEventListener('input', () => {
      window.clearTimeout(t);
      const email = emailEl.value.trim();
      if (!email) { if (hint) hint.textContent=''; return; }
      t = window.setTimeout(async () => {
        try {
          const q = encodeURIComponent(email);
          const { available } = await api(`api/auth.php?action=emailAvailable&email=${q}`);
          if (available) { hint && (hint.textContent = 'Email is available'); }
          else { hint && (hint.textContent = 'Email already registered'); }
        } catch { hint && (hint.textContent = ''); }
      }, 400);
    });
  }

  // Password strength
  function setupPasswordStrength() {
    const passEl = document.getElementById('regPassword');
    const confirmEl = document.getElementById('regConfirm');
    const passHint = document.getElementById('regPassHint');
    const confirmHint = document.getElementById('regConfirmHint');
    if (passEl) passEl.addEventListener('input', () => {
      const v = passEl.value;
      const strong = v.length >= 8 && /\d/.test(v);
      passHint && (passHint.textContent = strong ? 'Strong enough' : 'At least 8 chars, include a number');
    });
    function syncMatch() {
      if (!passEl || !confirmEl) return;
      confirmHint && (confirmHint.textContent = passEl.value === confirmEl.value ? '' : 'Passwords do not match');
    }
    passEl?.addEventListener('input', syncMatch);
    confirmEl?.addEventListener('input', syncMatch);
  }

  function showLogin() {
    loginForm?.classList.remove('hidden');
    signupForm?.classList.add('hidden');
    if (authTitle) authTitle.textContent = 'Login';
    if (authHint) authHint.textContent = 'Log in to load and save your details.';
    if (toggleBtn) toggleBtn.textContent = 'Sign Up';
  }
  function showSignup() {
    loginForm?.classList.add('hidden');
    signupForm?.classList.remove('hidden');
    if (authTitle) authTitle.textContent = 'Create Account';
    if (authHint) authHint.textContent = 'Sign up to start managing your classes and payments.';
    populateRoles();
    setupAdminConfirm();
    setupEmailAvailability();
    setupPasswordStrength();
  }

  if (toggleBtn) toggleBtn.addEventListener('click', showSignup);
  if (backToLoginBtn) backToLoginBtn.addEventListener('click', showLogin);

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!loginForm.checkValidity()) { loginForm.reportValidity(); return; }
      const email = document.getElementById('loginEmail').value.trim().toLowerCase();
      const password = document.getElementById('loginPassword').value;
      const role = document.getElementById('loginRole').value;
      // Try backend first
      try {
        const token = getCsrfTokenFromCookie();
        const res = await api('api/auth.php?action=login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token },
          body: JSON.stringify({ email, password })
        });
        const user = res.user || (await api('api/auth.php?action=me')).user;
        if (!user) throw new Error('Login failed');
        setCurrentUser(user);
        try { sessionStorage.setItem('rrda_role', user.role); } catch {}
        if (user.role === 'admin') window.location.href = 'manage-users.html';
        else window.location.href = 'index.html#home';
        return;
      } catch {
        // Fallback to local store
        const users = readUsers();
        const user = users.find(u => u.email === email && u.role === role && u.password === password);
        if (!user) { alert('Invalid login'); return; }
        setCurrentUser({ email: user.email, name: user.name, role: user.role, phone: user.phone });
        try { sessionStorage.setItem('rrda_role', role); } catch {}
        window.location.href = 'index.html#home';
      }
    });
  }

  if (signupForm) {
    signupForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!signupForm.checkValidity()) { signupForm.reportValidity(); return; }
      const name = document.getElementById('regName').value.trim();
      const phone = document.getElementById('regPhone').value.trim();
      const email = document.getElementById('regEmail').value.trim().toLowerCase();
      const password = document.getElementById('regPassword').value;
      const confirm = document.getElementById('regConfirm').value;
      const role = document.getElementById('regRole').value;
      const strong = password.length >= 8 && /\d/.test(password);
      if (!strong) { alert('Password must be at least 8 characters and include a number'); return; }
      if (password !== confirm) { alert('Passwords do not match'); return; }
      // If admin selected, verify modal and re-check that no admin exists
      if (role === 'admin') {
        try {
          const { exists } = await api('api/auth.php?action=adminExists');
          if (exists) { alert('An admin already exists. Choose a different role.'); return; }
        } catch {}
      }
      // Backend registration
      try {
        const token = getCsrfTokenFromCookie();
        await api('api/auth.php?action=register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token },
          body: JSON.stringify({ name, phone, email, password, role })
        });
        alert('Registration successful. Please log in.');
        document.getElementById('loginEmail').value = email;
        document.getElementById('loginRole').value = role === 'admin' ? 'student' : role;
        showLogin();
        return;
      } catch (err) {
        // Fallback local (for offline demo)
        const users = readUsers();
        if (users.some(u => u.email === email)) { alert('Email already registered'); return; }
        users.push({ name, phone, email, password, role });
        writeUsers(users);
        alert('Registration successful (local). Please log in.');
        document.getElementById('loginEmail').value = email;
        document.getElementById('loginRole').value = role;
        showLogin();
      }
    });
  }

  // Utility to scope keys per user
  const withUserKey = (base) => {
    const u = getCurrentUser();
    if (u?.email) return `${base}__${u.email}`;
    return base;
  };

  // Page gating: require login on certain pages
  const path = (window.location.pathname || '').toLowerCase();
  const requiresLogin = ['me.html', 'status.html', 'payments.html', 'payment.html'];
  if (requiresLogin.some(p => path.endsWith('/' + p))) {
    const u = getCurrentUser();
    if (!u) {
      // Not logged in: go to login
      window.location.href = 'login.html';
      return; // stop further logic
    }
  }

  // Role-based access for Admin / Teacher pages
  const adminPages = ['manage-students.html', 'manage-teachers.html', 'manage-batches.html', 'manage-users.html'];
  const instructorPages = ['take-attendance.html', 'assigned-batches.html'];
  if (adminPages.some(p => path.endsWith('/' + p))) {
    const u = getCurrentUser();
    if (!u || (u.role !== 'student' && u.role !== 'admin' && u.role !== 'instructor')) {
      window.location.href = 'login.html';
      return;
    }
    if (u.role !== 'admin') {
      alert('Admins only');
      window.location.href = 'index.html';
      return;
    }
  }
  if (instructorPages.some(p => path.endsWith('/' + p))) {
    const u = getCurrentUser();
    if (!u) { window.location.href = 'login.html'; return; }
    if (u.role !== 'instructor' && u.role !== 'admin') {
      alert('Instructors only');
      window.location.href = 'index.html';
      return;
    }
  }

  // Build role-based navigation in header
  (function buildRoleNav() {
    const nav = document.getElementById('primary-nav');
    if (!nav) return;
    // Navigation links are now defined in HTML. We only ensure visibility classes where needed.
    // Student-only links already use the .student-only class handled elsewhere.
  })();

  // Role from current user; default to 'guest'
  const getRole = () => getCurrentUser()?.role || sessionStorage.getItem('rrda_role') || localStorage.getItem('rrda_role') || 'guest';
  function applyRoleVisibility() {
    const role = getRole();
    const isStudent = role === 'student';
    const isAdmin = role === 'admin';
    document.querySelectorAll('.student-only').forEach(el => el.classList.toggle('hidden', !isStudent));
    document.querySelectorAll('.admin-only').forEach(el => el.classList.toggle('hidden', !isAdmin));
  }
  applyRoleVisibility();

  // Tabs switching
  // (if any)

  // If legacy in-page tabs exist, wire them (kept for backward compatibility)
  const tabButtons = document.querySelectorAll('.tab-btn[data-tab]');
  const pages = document.querySelectorAll('.page[data-page]');
  if (tabButtons.length && pages.length) {
    tabButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        tabButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const tab = btn.getAttribute('data-tab');
        pages.forEach(p => p.classList.toggle('hidden', p.getAttribute('data-page') !== tab));
      });
    });
    pages.forEach(p => p.classList.toggle('hidden', p.getAttribute('data-page') !== 'batches'));
  }

  // Batch info data
  const BATCHES = {
    'zumba': { title: 'Zumba', desc: 'High-energy dance fitness class.', meta: ['Schedule: Mon–Wed–Fri', 'Time: 6:00–7:00 AM', 'Teacher: Priya', 'Level: All'] },
    'tue-thu': { title: 'Tue–Thu', desc: 'Hip‑Hop and freestyle foundations.', meta: ['Schedule: Tue–Thu', 'Time: 7:00–8:00 PM', 'Teacher: Karan', 'Level: Beginner+'] },
    'wed-fri-kids': { title: 'Wed–Fri Kids', desc: 'Fun routines and basics for kids.', meta: ['Schedule: Wed–Fri', 'Time: 5:00–6:00 PM', 'Teacher: Aarti', 'Age: 6–12'] },
    'wed-fri-preteens': { title: 'Wed–Fri Preteens', desc: 'Technique and choreography.', meta: ['Schedule: Wed–Fri', 'Time: 6:00–7:00 PM', 'Teacher: Aarti', 'Age: 10–14'] },
    'sat-ladies': { title: 'Sat Ladies', desc: 'Weekend batch for women.', meta: ['Schedule: Saturday', 'Time: 5:00–6:30 PM', 'Teacher: Neha', 'Level: All'] },
    'sat-sun-kids': { title: 'Sat–Sun Kids', desc: 'Weekend kids batch.', meta: ['Schedule: Sat–Sun', 'Time: 10:00–11:00 AM', 'Teacher: Rahul', 'Age: 6–12'] },
  };

  const batchInfo = {
    card: document.getElementById('batchInfo'),
    title: document.getElementById('batchTitle'),
    desc: document.getElementById('batchDesc'),
    meta: document.getElementById('batchMeta'),
  };

  document.querySelectorAll('.batch-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-batch');
      const data = BATCHES[key];
      if (!data) return;
      batchInfo.title.textContent = data.title;
      batchInfo.desc.textContent = data.desc;
      batchInfo.meta.innerHTML = data.meta.map(m => `<li>${m}</li>`).join('');
      batchInfo.card.classList.remove('hidden');
    });
  });

  // Own Details form persistence (API with local fallback) + edit mode + conditional fields
  const PROFILE_KEY = withUserKey('rrda_profile');
  const profileForm = document.getElementById('profileForm');
  const profile = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}');
  const stateWrap = document.getElementById('profileState');
  const stateLoading = document.getElementById('profileLoading');
  const stateError = document.getElementById('profileError');
  const editBtn = document.getElementById('editProfile');
  const cancelBtn = document.getElementById('cancelEdit');
  const saveBtn = document.getElementById('saveProfile');
  const admissionSel = document.getElementById('userAdmissionStatus');
  const admissionOnlyNodes = document.querySelectorAll('.admission-only');
  const userBatchSel = document.getElementById('userBatch');

  function setState({ loading = false, error = '' } = {}) {
    if (!stateWrap) return;
    stateWrap.hidden = !(loading || error);
    if (stateLoading) stateLoading.classList.toggle('hidden', !loading);
    if (stateError) {
      stateError.textContent = error || '';
      stateError.classList.toggle('hidden', !error);
    }
  }

  function setEditMode(on) {
    if (!profileForm) return;
    const inputs = profileForm.querySelectorAll('input, select, textarea, button[type="submit"]');
    inputs.forEach(el => {
      if (el.type === 'submit') {
        el.classList.toggle('hidden', !on);
      } else {
        el.disabled = !on;
      }
    });
    editBtn?.classList.toggle('hidden', on);
    cancelBtn?.classList.toggle('hidden', !on);
    saveBtn?.classList.toggle('hidden', !on);
  }

  function applyAdmissionVisibility(value) {
    const admitted = value === 'admitted';
    admissionOnlyNodes.forEach(n => n.classList.toggle('hidden', !admitted));
  }

  function renderBatchOptionsForProfile() {
    if (!userBatchSel) return;
    try {
      const batches = JSON.parse(localStorage.getItem('rrda_batches_store') || '[]');
      const options = ['<option value="">Select a batch…</option>']
        .concat(batches.map(b => `<option value="${b.id}">${b.name}</option>`));
      userBatchSel.innerHTML = options.join('');
    } catch {}
  }

  async function fetchProfileFromApi() {
    try {
      const token = getCsrfTokenFromCookie();
      const res = await api('api/profile.php?action=get', { headers: { 'X-CSRF-Token': token } });
      return res.profile || res.data || {};
    } catch (e) {
      throw e;
    }
  }

  async function saveProfileToApi(data) {
    const token = getCsrfTokenFromCookie();
    const res = await api('api/profile.php?action=update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token },
      body: JSON.stringify(data)
    });
    return res.profile || data;
  }

  function fillForm(p) {
    if (!profileForm) return;
    profileForm.userName.value = p.name || '';
    profileForm.userEmail.value = p.email || '';
    profileForm.userAge.value = p.age ?? '';
    profileForm.userPhone.value = p.phone || '';
    if (admissionSel) admissionSel.value = p.admissionStatus || 'enquiry';
    renderBatchOptionsForProfile();
    if (userBatchSel) userBatchSel.value = p.batchId || '';
    const ad = document.getElementById('userAdmissionDate');
    if (ad) ad.value = p.admissionDate || '';
    const g = document.getElementById('guardianName');
    if (g) g.value = p.guardianName || '';
    const addr = document.getElementById('address');
    if (addr) addr.value = p.address || '';
    applyAdmissionVisibility(admissionSel?.value || 'enquiry');
  }

  async function loadProfile() {
    if (!profileForm) return;
    setState({ loading: true, error: '' });
    try {
      // Try API
      const apiProfile = await fetchProfileFromApi().catch(() => null);
      const merged = { ...profile, ...(apiProfile || {}) };
      localStorage.setItem(PROFILE_KEY, JSON.stringify(merged));
      fillForm(merged);
      setState({ loading: false });
    } catch (e) {
      // Fallback to local only
      fillForm(profile);
      setState({ loading: false, error: 'Offline mode: using local profile' });
    }
  }

  // Prefetch hook
  window.addEventListener('rrda:prefetch-profile', () => {
    // Do not block UI; fire and forget
    if (!getCurrentUser()) return;
    fetchProfileFromApi().then(p => {
      const merged = { ...profile, ...(p || {}) };
      localStorage.setItem(PROFILE_KEY, JSON.stringify(merged));
    }).catch(() => {});
  });
  if (profileForm) {
    // If not logged in here, redirect (defense-in-depth)
    if (!getCurrentUser()) { window.location.href = 'login.html'; return; }

    // Default to view mode
    setEditMode(false);
    fillForm(profile);
    loadProfile();

    // Admission visibility
    admissionSel?.addEventListener('change', () => applyAdmissionVisibility(admissionSel.value));

    // Edit controls
    editBtn?.addEventListener('click', () => setEditMode(true));
    cancelBtn?.addEventListener('click', () => { fillForm(JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}')); setEditMode(false); setState({}); });
    saveBtn?.addEventListener('click', () => profileForm.requestSubmit());

    profileForm.addEventListener('submit', async e => {
      e.preventDefault();
      if (!profileForm.checkValidity()) {
        profileForm.reportValidity();
        return;
      }
      const data = {
        name: profileForm.userName.value.trim(),
        email: profileForm.userEmail.value.trim(),
        age: Number(profileForm.userAge.value),
        phone: profileForm.userPhone.value.trim(),
        admissionStatus: admissionSel?.value || 'enquiry',
        batchId: userBatchSel?.value || '',
        admissionDate: document.getElementById('userAdmissionDate')?.value || '',
        guardianName: document.getElementById('guardianName')?.value || '',
        address: document.getElementById('address')?.value || '',
      };

      setState({ loading: true, error: '' });
      // Optimistic local save
      localStorage.setItem(PROFILE_KEY, JSON.stringify(data));
      try {
        await saveProfileToApi(data);
        setState({ loading: false });
        setEditMode(false);
        alert('Profile saved');
      } catch (err) {
        setState({ loading: false, error: 'Could not save online. Saved locally.' });
        setEditMode(false);
        alert('Saved locally. Will sync when online.');
      }

      // Reflect name on Payment History
      const phName = document.getElementById('phName');
      if (phName) phName.textContent = data.name || '—';
    });
  }

  // Status / Attendance logic (localStorage simulation)
  const ATTEND_KEY = withUserKey('rrda_attendance');
  const att = JSON.parse(localStorage.getItem(ATTEND_KEY) || '{"attended":0,"conducted":0}');
  const attendedEl = document.getElementById('attended');
  const conductedEl = document.getElementById('conducted');
  const simulateBtn = document.getElementById('simulateSession');

  function renderAttendance() {
    if (attendedEl) attendedEl.textContent = String(att.attended || 0);
    if (conductedEl) conductedEl.textContent = String(att.conducted || 0);
    const isStudent = getRole() === 'student';
    if (isStudent && (att.attended || 0) < 4 && (att.conducted || 0) >= 4) {
      alert('Apply for cover up.');
    }
  }
  renderAttendance();
  if (simulateBtn) {
    simulateBtn.addEventListener('click', () => {
      att.attended = (att.attended || 0) + 1;
      att.conducted = (att.conducted || 0) + 1; // demo; in real app conducted comes from schedule
      localStorage.setItem(ATTEND_KEY, JSON.stringify(att));
      renderAttendance();
    });
  }

  // Payment history + dialog (localStorage simulation)
  const phName = document.getElementById('phName');
  const phLastDate = document.getElementById('phLastDate');
  const phLastAmount = document.getElementById('phLastAmount');
  const phNextDate = document.getElementById('phNextDate');
  const phFine = document.getElementById('phFine');
  const openPayment = document.getElementById('openPayment');
  const backToBatches = document.getElementById('backToBatches');
  const paymentDialog = document.getElementById('paymentDialog');
  const paymentForm = document.getElementById('paymentForm');
  const PAYMENT_KEY = withUserKey('rrda_payments');
  const payments = JSON.parse(localStorage.getItem(PAYMENT_KEY) || '[]');

  function renderPaymentSummary() {
    const profile = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}');
    if (phName) phName.textContent = profile.name || '—';
    if (!payments.length) return;
    const last = payments[payments.length - 1];
    if (phLastDate) phLastDate.textContent = last.date || '—';
    if (phLastAmount) phLastAmount.textContent = last.amount ? `₹${last.amount}` : '—';
    if (phNextDate) {
      const next = new Date(last.date || Date.now());
      next.setMonth(next.getMonth() + 1);
      phNextDate.textContent = next.toISOString().substring(0, 10);
    }
    if (phFine) phFine.textContent = `₹${payments.reduce((s, p) => s + (p.fine || 0), 0)}`;
  }
  renderPaymentSummary();

  if (openPayment && paymentDialog) {
    openPayment.addEventListener('click', () => {
      paymentDialog.showModal();
    });
  }
  const cancelPayment = document.getElementById('cancelPayment');
  if (cancelPayment && paymentDialog) {
    cancelPayment.addEventListener('click', () => paymentDialog.close());
  }

  if (paymentForm) {
    // If on separate payment.html, ensure user is logged in
    if (!getCurrentUser()) { window.location.href = 'login.html'; return; }
    paymentForm.addEventListener('submit', e => {
      e.preventDefault();
      if (!paymentForm.checkValidity()) {
        paymentForm.reportValidity();
        return;
      }
      const entry = {
        date: document.getElementById('payDate').value,
        amount: Number(document.getElementById('payAmount').value),
        txLast4: document.getElementById('txLast4').value,
        receiptName: document.getElementById('payReceipt').files?.[0]?.name || null,
        fine: 0,
      };
      payments.push(entry);
      localStorage.setItem(PAYMENT_KEY, JSON.stringify(payments));
      paymentDialog?.close();
      renderPaymentSummary();
      alert('Payment saved');
      // If on separate page, go back to payments summary
      if (!paymentDialog) window.location.href = 'payments.html';
    });
  }

  // Back button to batches
  if (backToBatches) {
    backToBatches.addEventListener('click', () => {
      // Navigate to batches page in new multi-page setup
      window.location.href = 'batches.html';
    });
  }
})();

// ----- Admin & Teacher Pages Logic (localStorage CRUD scaffolding) -----
(function () {
  const CURRENT_USER_KEY = 'rrda_current_user';
  const getCurrentUser = () => {
    try { return JSON.parse(localStorage.getItem(CURRENT_USER_KEY) || 'null'); } catch { return null; }
  };

  // Basic stores
  const KEYS = {
    batches: 'rrda_batches_store',
    students: 'rrda_students_store',
    teachers: 'rrda_teachers_store',
  };
  const readStore = (k, def = []) => {
    try { return JSON.parse(localStorage.getItem(k) || JSON.stringify(def)); } catch { return def; }
  };
  const writeStore = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  // Ensure some seed batches exist for selection
  (function seedBatches() {
    const batches = readStore(KEYS.batches);
    if (!batches.length) {
      const seed = [
        { id: 'zumba', name: 'Zumba' },
        { id: 'tue-thu', name: 'Tue–Thu' },
        { id: 'wed-fri-kids', name: 'Wed–Fri Kids' },
        { id: 'wed-fri-preteens', name: 'Wed–Fri Preteens' },
        { id: 'sat-ladies', name: 'Sat Ladies' },
        { id: 'sat-sun-kids', name: 'Sat–Sun Kids' },
      ];
      writeStore(KEYS.batches, seed);
    }
  })();

  // Manage Students page wiring
  const studentForm = document.getElementById('studentForm');
  const studentsTable = document.getElementById('studentsTable');
  const studentBatchSel = document.getElementById('studentBatch');
  const resetStudentBtn = document.getElementById('resetStudent');

  function renderBatchOptions() {
    if (!studentBatchSel) return;
    const batches = readStore(KEYS.batches);
    studentBatchSel.innerHTML = batches.map(b => `<option value="${b.id}">${b.name}</option>`).join('');
  }

  function renderStudents() {
    if (!studentsTable) return;
    const tbody = studentsTable.querySelector('tbody');
    const students = readStore(KEYS.students);
    const batches = readStore(KEYS.batches);
    const batchName = id => (batches.find(b => b.id === id)?.name || '—');
    tbody.innerHTML = students.map((s, idx) => `
      <tr>
        <td>${s.name}</td>
        <td>${s.email}</td>
        <td>${s.phone}</td>
        <td>${batchName(s.batchId)}</td>
        <td>
          <button data-action="edit" data-index="${idx}" class="btn btn-small">Edit</button>
          <button data-action="del" data-index="${idx}" class="btn btn-small btn-ghost">Delete</button>
        </td>
      </tr>
    `).join('');
  }

  function resetStudentForm() {
    if (!studentForm) return;
    studentForm.studentId.value = '';
    studentForm.studentName.value = '';
    studentForm.studentEmail.value = '';
    studentForm.studentPhone.value = '';
    if (studentBatchSel?.options?.length) studentBatchSel.selectedIndex = 0;
  }

  if (studentForm && studentsTable && studentBatchSel) {
    // Gate: admin only
    const u = getCurrentUser();
    if (!u) { window.location.href = 'login.html'; return; }
    if (u.role !== 'admin') { alert('Admins only'); window.location.href = 'index.html'; return; }

    renderBatchOptions();
    renderStudents();

    studentForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!studentForm.checkValidity()) { studentForm.reportValidity(); return; }
      const store = readStore(KEYS.students);
      const item = {
        name: studentForm.studentName.value.trim(),
        email: studentForm.studentEmail.value.trim().toLowerCase(),
        phone: studentForm.studentPhone.value.trim(),
        batchId: studentBatchSel.value,
      };
      const id = studentForm.studentId.value;
      if (id) {
        store[Number(id)] = item;
      } else {
        store.push(item);
      }
      writeStore(KEYS.students, store);
      renderStudents();
      resetStudentForm();
    });

    if (resetStudentBtn) resetStudentBtn.addEventListener('click', resetStudentForm);

    studentsTable.addEventListener('click', (e) => {
      const t = e.target;
      if (!(t instanceof Element)) return;
      const action = t.getAttribute('data-action');
      const idxStr = t.getAttribute('data-index');
      if (!action || idxStr == null) return;
      const idx = Number(idxStr);
      const store = readStore(KEYS.students);
      if (action === 'edit') {
        const s = store[idx];
        if (!s) return;
        studentForm.studentId.value = String(idx);
        studentForm.studentName.value = s.name;
        studentForm.studentEmail.value = s.email;
        studentForm.studentPhone.value = s.phone;
        studentBatchSel.value = s.batchId;
      } else if (action === 'del') {
        if (confirm('Delete this student?')) {
          store.splice(idx, 1);
          writeStore(KEYS.students, store);
          renderStudents();
        }
      }
    });
  }

  // Scaffolds for other pages can hook into these stores similarly
})();
