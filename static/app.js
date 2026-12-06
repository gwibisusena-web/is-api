(() => {
  'use strict';

  // ---------------------------
  // State
  // ---------------------------
  const TOKEN_KEY = 'isp_token';
  const USER_KEY = 'isp_user';
  let token = localStorage.getItem(TOKEN_KEY) || '';
  let currentUser = null;
  try { currentUser = JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch { currentUser = null; }

  // ---------------------------
  // Resource schema (untuk form CRUD)
  // type: text|number|decimal|date|datetime|bool|select
  // ---------------------------
  const RESOURCES = {
    customers: {
      label: 'Customers',
      path: '/customers',
      fields: [
        { name: 'id', type: 'number', readonly: true },
        { name: 'full_name', type: 'text', required: true },
        { name: 'email', type: 'text', required: true },
        { name: 'phone', type: 'text' },
        { name: 'id_card_number', type: 'text' },
        { name: 'created_at', type: 'datetime' },
      ]
    },
    addresses: {
      label: 'Addresses',
      path: '/addresses',
      fields: [
        { name: 'id', type: 'number', readonly: true },
        { name: 'customer_id', type: 'number', required: true },
        { name: 'street', type: 'text', required: true },
        { name: 'city', type: 'text', required: true },
        { name: 'postal_code', type: 'text' },
        { name: 'coordinates', type: 'text' },
      ]
    },
    plans: {
      label: 'Plans',
      path: '/plans',
      fields: [
        { name: 'id', type: 'number', readonly: true },
        { name: 'name', type: 'text', required: true },
        { name: 'speed_mbps', type: 'number', required: true },
        { name: 'quota_gb', type: 'number' },
        { name: 'monthly_price', type: 'decimal', required: true },
      ]
    },
    subscriptions: {
      label: 'Subscriptions',
      path: '/subscriptions',
      fields: [
        { name: 'id', type: 'number', readonly: true },
        { name: 'customer_id', type: 'number', required: true },
        { name: 'plan_id', type: 'number', required: true },
        { name: 'address_id', type: 'number', required: true },
        { name: 'status', type: 'text', placeholder: 'active' },
        { name: 'start_date', type: 'date' },
        { name: 'end_date', type: 'date' },
      ]
    },
    devices: {
      label: 'Devices',
      path: '/devices',
      fields: [
        { name: 'id', type: 'number', readonly: true },
        { name: 'subscription_id', type: 'number', required: true },
        { name: 'serial_number', type: 'text', required: true },
        { name: 'model', type: 'text' },
        { name: 'ip_address', type: 'text' },
        { name: 'mac_address', type: 'text' },
        { name: 'status', type: 'text' },
      ]
    },
    invoices: {
      label: 'Invoices',
      path: '/invoices',
      fields: [
        { name: 'id', type: 'number', readonly: true },
        { name: 'subscription_id', type: 'number', required: true },
        { name: 'amount', type: 'decimal', required: true },
        { name: 'due_date', type: 'date', required: true },
        { name: 'status', type: 'text', placeholder: 'unpaid' },
        { name: 'issued_at', type: 'datetime' },
      ]
    },
    payments: {
      label: 'Payments',
      path: '/payments',
      fields: [
        { name: 'id', type: 'number', readonly: true },
        { name: 'invoice_id', type: 'number', required: true, note: 'readonly saat update' },
        { name: 'amount', type: 'decimal', required: true },
        { name: 'method', type: 'text' },
        { name: 'reference_no', type: 'text' },
        { name: 'paid_at', type: 'datetime' },
      ]
    },
    technicians: {
      label: 'Technicians',
      path: '/technicians',
      fields: [
        { name: 'id', type: 'number', readonly: true },
        { name: 'full_name', type: 'text', required: true },
        { name: 'phone', type: 'text' },
        { name: 'specialty', type: 'text' },
        { name: 'region', type: 'text' },
      ]
    },
    tickets: {
      label: 'Tickets',
      path: '/tickets',
      fields: [
        { name: 'id', type: 'number', readonly: true },
        { name: 'subscription_id', type: 'number', required: true },
        { name: 'technician_id', type: 'number' },
        { name: 'title', type: 'text', required: true },
        { name: 'priority', type: 'text' },
        { name: 'status', type: 'text', placeholder: 'open' },
        { name: 'reported_at', type: 'datetime' },
        { name: 'resolved_at', type: 'datetime' },
      ]
    },
    'usage-records': {
      label: 'Usage Records',
      path: '/usage-records',
      fields: [
        { name: 'id', type: 'number', readonly: true },
        { name: 'subscription_id', type: 'number', required: true },
        { name: 'record_date', type: 'date', required: true },
        { name: 'download_gb', type: 'decimal' },
        { name: 'upload_gb', type: 'decimal' },
      ]
    },
  };

  // ---------------------------
  // Helpers
  // ---------------------------
  const $ = (id) => document.getElementById(id);
  const qsa = (sel, el = document) => Array.from(el.querySelectorAll(sel));

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function show(el, on = true) { el.classList.toggle('hidden', !on); }
  function setText(el, text) { el.textContent = text; }

  function setAlert(message, type = 'error') {
    const el = $('globalAlert');
    if (!message) { show(el, false); el.textContent = ''; el.className = 'alert hidden'; return; }
    el.className = `alert ${type}`;
    el.textContent = message;
    show(el, true);
  }

  function fmtJson(data) {
    try { return JSON.stringify(data, null, 2); } catch { return String(data); }
  }

  function metaLine(status, requestId, extra = '') {
    const ok = status >= 200 && status < 300;
    const parts = [`status: ${status}`];
    if (requestId) parts.push(`request-id: ${requestId}`);
    if (extra) parts.push(extra);
    return { text: parts.join(' | '), ok };
  }

  function setOutput(preEl, metaEl, result, label = '') {
    const m = metaLine(result.status, result.requestId, label);
    metaEl.textContent = m.text;
    metaEl.style.color = m.ok ? '#1f6a50' : '#a33b2f';
    preEl.textContent = fmtJson(result.data);
  }

  function saveSession(t, user) {
    token = t || '';
    currentUser = user || null;
    if (token) localStorage.setItem(TOKEN_KEY, token); else localStorage.removeItem(TOKEN_KEY);
    if (currentUser) localStorage.setItem(USER_KEY, JSON.stringify(currentUser)); else localStorage.removeItem(USER_KEY);
  }

  function clearSession() { saveSession('', null); }

  function isAdmin() { return currentUser && currentUser.role === 'admin'; }

  function authHeaders(extra = {}) {
    const h = { ...extra };
    if (token) h['Authorization'] = `Bearer ${token}`;
    return h;
  }

  async function apiFetch(path, options = {}) {
    const opts = { ...options };
    opts.headers = opts.headers || {};
    if (token && opts.auth !== false) {
      opts.headers['Authorization'] = `Bearer ${token}`;
    }
    if (opts.body && !opts.headers['Content-Type']) {
      opts.headers['Content-Type'] = 'application/json';
    }
    delete opts.auth;

    let res;
    try {
      res = await fetch(path, opts);
    } catch (e) {
      return { ok: false, status: 0, data: { error: 'Gagal menghubungi server', detail: String(e) }, requestId: '' };
    }
    const requestId = res.headers.get('X-Request-ID') || '';
    let data;
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      try { data = await res.json(); } catch { data = { error: 'Response JSON tidak valid' }; }
    } else {
      const text = await res.text();
      data = text ? { raw: text } : null;
    }
    return { ok: res.ok, status: res.status, data, requestId };
  }

  function handleAuthFailure(result) {
    if (result.status === 401) {
      clearSession();
      showLogin('Sesi habis / token tidak valid. Silakan login ulang.');
      return true;
    }
    return false;
  }

  // ---------------------------
  // View switching
  // ---------------------------
  function showLogin(message = '') {
    show($('loginView'), true);
    show($('appView'), false);
    $('loginError').textContent = message;
    show($('loginError'), !!message);
  }

  function showApp() {
    show($('loginView'), false);
    show($('appView'), true);
    renderUser();
    applyRoleUI();
    navigate('dashboard');
  }

  function renderUser() {
    const email = currentUser?.email || '-';
    const role = currentUser?.role || '-';
    setText($('userEmail'), email);
    setText($('userRole'), role);
    setText($('userAvatar'), (email[0] || 'U').toUpperCase());
    const badge = $('roleBadge');
    badge.textContent = role;
    badge.className = 'badge ' + (role === 'viewer' ? 'viewer' : '');
    setText($('tokenHint'), token ? 'Token aktif' : 'Tanpa token');
  }

  function applyRoleUI() {
    const admin = isAdmin();
    qsa('.admin-only').forEach((el) => {
      el.disabled = !admin;
      el.title = admin ? '' : 'Hanya admin';
      // keep visible but mark; for nav buttons also allow click but show message
      el.style.opacity = admin ? '' : '0.6';
    });
  }

  function navigate(page) {
    const admin = isAdmin();
    if ((page === 'apiLogs' || page === 'registerUser') && !admin) {
      setAlert('Halaman ini khusus admin.', 'error');
      // still allow viewing the page shell? better block
      page = 'dashboard';
    }
    qsa('.nav-item').forEach((btn) => btn.classList.toggle('active', btn.dataset.page === page));
    qsa('.page').forEach((p) => show(p, false));
    const target = $(`page-${page}`);
    if (target) show(target, true);

    const titles = {
      dashboard: ['Overview', 'Dashboard'],
      resources: ['Data Master', 'CRUD Resource'],
      customerTools: ['Relasi', 'Tools Pelanggan'],
      subscriptionTools: ['Relasi', 'Tools Subscription'],
      invoiceTools: ['Billing', 'Tools Invoice'],
      technicianTools: ['Operasional', 'Tools Teknisi'],
      registerUser: ['Admin', 'Register User'],
      apiLogs: ['Admin', 'API Logs'],
      apiConsole: ['Testing', 'API Console'],
    };
    const [eyebrow, title] = titles[page] || ['Overview', page];
    setText($('pageEyebrow'), eyebrow);
    setText($('pageTitle'), title);
    setAlert('');
  }

  // ---------------------------
  // Login / logout / me
  // ---------------------------
  async function doLogin(email, password) {
    const btn = $('loginBtn');
    btn.disabled = true;
    btn.textContent = 'Memproses...';
    show($('loginError'), false);
    const result = await apiFetch('/auth/login', {
      method: 'POST',
      auth: false,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    btn.disabled = false;
    btn.textContent = 'Login';
    if (!result.ok) {
      $('loginError').textContent = result.data?.error || 'Login gagal';
      show($('loginError'), true);
      return;
    }
    saveSession(result.data.access_token, result.data.user);
    $('loginForm').reset();
    showApp();
    await refreshMe();
  }

  async function refreshMe() {
    const result = await apiFetch('/auth/me');
    if (handleAuthFailure(result)) return;
    if (result.ok) {
      currentUser = result.data;
      saveSession(token, currentUser);
      renderUser();
      applyRoleUI();
      renderMeInfo(result.data);
    } else {
      renderMeInfo({ error: result.data?.error || 'Gagal memuat profil' });
    }
  }

  function renderMeInfo(data) {
    const el = $('meInfo');
    if (!data || data.error) {
      el.innerHTML = `<div class="k">Status</div><div class="v">${esc(data?.error || 'Tidak ada data')}</div>`;
      return;
    }
    const rows = [
      ['ID', data.id],
      ['Email', data.email],
      ['Role', data.role],
      ['Aktif', data.is_active],
      ['Dibuat', data.created_at],
    ];
    el.innerHTML = rows.map(([k, v]) => `<div class="k">${esc(k)}</div><div class="v">${esc(v ?? '-')}</div>`).join('');
  }

  function logout() {
    clearSession();
    showLogin('Anda sudah logout.');
  }
  // ---------------------------
  // Resource CRUD
  // ---------------------------
  let currentResourceKey = 'customers';
  let currentRows = [];

  function initResourceUI() {
    const sel = $('resourceSelect');
    sel.innerHTML = Object.entries(RESOURCES).map(([k, v]) => `<option value="${esc(k)}">${esc(v.label)} (${esc(k)})</option>`).join('');
    sel.value = currentResourceKey;
    sel.addEventListener('change', () => {
      currentResourceKey = sel.value;
      renderResourceForm();
      clearResourceTable();
    });
    $('loadResourceBtn').addEventListener('click', loadResourceList);
    $('createBtn').addEventListener('click', () => submitResource('POST'));
    $('putBtn').addEventListener('click', () => submitResource('PUT'));
    $('patchBtn').addEventListener('click', () => submitResource('PATCH'));
    $('deleteBtn').addEventListener('click', deleteResource);
    $('resetFormBtn').addEventListener('click', () => renderResourceForm());
    renderResourceForm();
  }

  function getResource() { return RESOURCES[currentResourceKey]; }

  function clearResourceTable() {
    $('resourceHead').innerHTML = '';
    $('resourceBody').innerHTML = '<tr><td class="muted">Pilih resource lalu klik "Muat data".</td></tr>';
    $('resourceCount').textContent = '';
    $('resourceListTitle').textContent = 'Data';
  }

  function renderResourceForm(values = {}) {
    const r = getResource();
    $('formTitle').textContent = `Buat / Edit: ${r.label}`;
    $('formHint').textContent = `Endpoint: ${r.path}  (POST body tanpa id; PUT/PATCH/DELETE pakai id)`;
    const form = $('resourceForm');
    form.innerHTML = r.fields.map(f => {
      const val = values[f.name] ?? '';
      const label = `${f.name}${f.required ? ' *' : ''}${f.note ? ` (${f.note})` : ''}`;
      const type = (f.type === 'number' || f.type === 'decimal') ? 'number' : (f.type === 'date' ? 'date' : (f.type === 'datetime' ? 'datetime-local' : 'text'));
      const step = f.type === 'decimal' ? 'step="0.01"' : (f.type === 'number' ? 'step="1"' : '');
      const placeholder = f.placeholder ? `placeholder="${esc(f.placeholder)}"` : '';
      const hint = f.type === 'datetime' ? '<div class="small muted">Format dikirim sebagai ISO (YYYY-MM-DDTHH:MM:SS)</div>' : '';
      return `
        <label>
          <span>${esc(label)}</span>
          <input type="${type}" name="${esc(f.name)}" ${step} ${placeholder} value="${esc(formatInputValue(f, val))}" />
          ${hint}
        </label>`;
    }).join('');
  }

  function formatInputValue(field, val) {
    if (val === null || val === undefined) return '';
    if (field.type === 'datetime' && typeof val === 'string') {
      // "2026-01-01T10:00:00" or "2026-01-01 10:00:00" -> datetime-local needs "YYYY-MM-DDTHH:MM"
      return val.replace(' ', 'T').slice(0, 16);
    }
    return val;
  }

  function collectFormBody({ forPatch = false } = {}) {
    const r = getResource();
    const form = $('resourceForm');
    const body = {};
    for (const f of r.fields) {
      if (f.name === 'id') continue;
      const input = form.querySelector(`[name="${CSS.escape(f.name)}"]`);
      if (!input) continue;
      const raw = input.value;
      if (forPatch && raw === '') continue; // PATCH: kirim hanya field yang diisi
      if (raw === '') {
        // untuk POST/PUT, kirim null? Lebih aman: jangan kirim field kosong opsional pada POST,
        // tapi PUT butuh lengkap. Kita kirim null untuk kosong agar eksplisit.
        body[f.name] = null;
        continue;
      }
      if (f.type === 'number') {
        const n = Number(raw);
        if (Number.isNaN(n)) throw new Error(`Field ${f.name} harus angka`);
        body[f.name] = n;
      } else if (f.type === 'decimal') {
        const n = Number(raw);
        if (Number.isNaN(n)) throw new Error(`Field ${f.name} harus angka`);
        body[f.name] = n;
      } else if (f.type === 'datetime') {
        // datetime-local gives "YYYY-MM-DDTHH:MM" (or with seconds) - API accepts ISO
        body[f.name] = raw.length === 16 ? raw + ':00' : raw;
      } else {
        body[f.name] = raw;
      }
    }
    return body;
  }

  function getFormId() {
    const form = $('resourceForm');
    const idInput = form.querySelector('[name="id"]');
    const v = idInput ? idInput.value.trim() : '';
    return v ? Number(v) : null;
  }

  async function loadResourceList() {
    const r = getResource();
    setAlert('');
    $('resourceListTitle').textContent = `Data: ${r.label}`;
    $('resourceBody').innerHTML = '<tr><td class="muted">Memuat...</td></tr>';
    const result = await apiFetch(r.path);
    if (handleAuthFailure(result)) return;
    if (!result.ok) {
      $('resourceBody').innerHTML = `<tr><td class="muted">Gagal memuat (${esc(result.status)})</td></tr>`;
      setAlert(result.data?.error || 'Gagal memuat data', 'error');
      return;
    }
    currentRows = Array.isArray(result.data) ? result.data : [];
    renderResourceTable(currentRows);
  }

  function renderResourceTable(rows) {
    const r = getResource();
    $('resourceCount').textContent = `${rows.length} baris`;
    if (!rows.length) {
      $('resourceHead').innerHTML = '<tr><th>Info</th></tr>';
      $('resourceBody').innerHTML = '<tr><td class="muted">Tidak ada data.</td></tr>';
      return;
    }
    const cols = Object.keys(rows[0]);
    $('resourceHead').innerHTML = `<tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}<th>Aksi</th></tr>`;
    $('resourceBody').innerHTML = rows.map((row, idx) => {
      const tds = cols.map(c => `<td>${esc(cellValue(row[c]))}</td>`).join('');
      return `<tr>${tds}<td class="actions"><button class="link-btn" data-act="edit" data-idx="${idx}">Edit</button><button class="link-btn danger" data-act="del" data-idx="${idx}">Hapus</button></td></tr>`;
    }).join('');

    qsa('[data-act="edit"]', $('resourceBody')).forEach(btn => {
      btn.addEventListener('click', () => {
        const row = currentRows[Number(btn.dataset.idx)];
        if (row) { renderResourceForm(row); setAlert(`Form diisi dari ${r.label} id=${row.id}.`, 'success'); }
      });
    });
    qsa('[data-act="del"]', $('resourceBody')).forEach(btn => {
      btn.addEventListener('click', async () => {
        const row = currentRows[Number(btn.dataset.idx)];
        if (!row) return;
        if (!confirm(`Hapus ${r.label} id=${row.id}?`)) return;
        await doDeleteResource(row.id);
      });
    });
  }

  function cellValue(v) {
    if (v === null || v === undefined) return '';
    if (typeof v === 'object') return JSON.stringify(v);
    return String(v);
  }

  async function submitResource(method) {
    const r = getResource();
    setAlert('');
    const id = getFormId();

    if ((method === 'PUT' || method === 'PATCH' || method === 'DELETE') && !id) {
      setAlert('Isi ID untuk PUT/PATCH/DELETE.', 'error');
      return;
    }
    if (method !== 'POST' && !isAdmin() && false) { /* viewer may GET only; server enforces */ }

    let body;
    try {
      body = collectFormBody({ forPatch: method === 'PATCH' });
    } catch (e) {
      setAlert(e.message, 'error');
      return;
    }

    // Untuk POST, jangan kirim id. Untuk PUT, juga jangan kirim id.
    // PATCH: hanya field terisi.
    // Untuk POST/PUT: hapus field yang null? Biarkan null agar bisa clear nullable via PUT; server handles.
    // Tapi untuk POST, null pada required akan error - itu memang feedback bagus.
    // Khusus POST: buang null agar field optional yang kosong tidak dikirim (lebih bersih).
    if (method === 'POST') {
      Object.keys(body).forEach(k => { if (body[k] === null) delete body[k]; });
    }

    const path = method === 'POST' ? r.path : `${r.path}/${id}`;
    const result = await apiFetch(path, { method, body: JSON.stringify(body) });
    if (handleAuthFailure(result)) return;
    if (result.ok) {
      setAlert(`${method} ${path} berhasil (status ${result.status}).`, 'success');
      await loadResourceList();
      if (method === 'POST' && result.data && result.data.id) {
        renderResourceForm(result.data);
      }
    } else {
      setAlert(result.data?.error || `${method} gagal (status ${result.status})`, 'error');
      // tampilkan detail error di console-like area lewat global alert + juga console
      $('consoleMeta').textContent = metaLine(result.status, result.requestId, `${method} ${path}`).text;
      $('consoleOut').textContent = fmtJson(result.data);
    }
  }

  async function deleteResource() {
    const r = getResource();
    const id = getFormId();
    if (!id) { setAlert('Isi ID untuk delete.', 'error'); return; }
    if (!confirm(`Hapus ${r.label} id=${id}?`)) return;
    await doDeleteResource(id);
  }

  async function doDeleteResource(id) {
    const r = getResource();
    const result = await apiFetch(`${r.path}/${id}`, { method: 'DELETE' });
    if (handleAuthFailure(result)) return;
    if (result.ok) {
      setAlert(`DELETE ${r.path}/${id} berhasil.`, 'success');
      renderResourceForm();
      await loadResourceList();
    } else {
      setAlert(result.data?.error || `Gagal hapus (status ${result.status})`, 'error');
    }
  }
  // ---------------------------
  // Customer tools
  // ---------------------------
  function initCustomerTools() {
    $('custAddressesBtn').addEventListener('click', async () => {
      const id = $('custToolId').value;
      if (!id) return setAlert('Isi Customer ID.', 'error');
      const r = await apiFetch(`/customers/${id}/addresses`);
      if (handleAuthFailure(r)) return;
      setOutput($('custToolOut'), $('custToolMeta'), r, `GET /customers/${id}/addresses`);
    });
    $('custSubsBtn').addEventListener('click', async () => {
      const id = $('custToolId').value;
      if (!id) return setAlert('Isi Customer ID.', 'error');
      const r = await apiFetch(`/customers/${id}/subscriptions`);
      if (handleAuthFailure(r)) return;
      setOutput($('custToolOut'), $('custToolMeta'), r, `GET /customers/${id}/subscriptions`);
    });
  }

  // ---------------------------
  // Subscription tools
  // ---------------------------
  function initSubscriptionTools() {
    $('subDetailBtn').addEventListener('click', async () => {
      const id = $('subToolId').value;
      if (!id) return setAlert('Isi Subscription ID.', 'error');
      const r = await apiFetch(`/subscriptions/${id}/detail`);
      if (handleAuthFailure(r)) return;
      setOutput($('subToolOut'), $('subToolMeta'), r, `GET /subscriptions/${id}/detail`);
    });
    $('usageSummaryBtn').addEventListener('click', async () => {
      const id = $('subToolId').value;
      if (!id) return setAlert('Isi Subscription ID.', 'error');
      const params = new URLSearchParams();
      const start = $('usageStart').value;
      const end = $('usageEnd').value;
      if (start) params.set('start', start);
      if (end) params.set('end', end);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const r = await apiFetch(`/subscriptions/${id}/usage-summary${qs}`);
      if (handleAuthFailure(r)) return;
      setOutput($('subToolOut'), $('subToolMeta'), r, `GET /subscriptions/${id}/usage-summary${qs}`);
    });
  }

  // ---------------------------
  // Invoice tools
  // ---------------------------
  function initInvoiceTools() {
    $('invPaymentsBtn').addEventListener('click', async () => {
      const id = $('invToolId').value;
      if (!id) return setAlert('Isi Invoice ID.', 'error');
      const r = await apiFetch(`/invoices/${id}/payments`);
      if (handleAuthFailure(r)) return;
      setOutput($('invToolOut'), $('invToolMeta'), r, `GET /invoices/${id}/payments`);
    });

    $('payForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      setAlert('');
      const id = $('payInvoiceId').value;
      const amount = Number($('payAmount').value);
      const method = $('payMethod').value.trim();
      const reference_no = $('payRef').value.trim();
      if (!id || !method || Number.isNaN(amount)) { setAlert('Isi invoice id, amount, dan method.', 'error'); return; }
      const body = { amount, method };
      if (reference_no) body.reference_no = reference_no;
      const r = await apiFetch(`/invoices/${id}/pay`, { method: 'POST', body: JSON.stringify(body) });
      if (handleAuthFailure(r)) return;
      setOutput($('invToolOut'), $('invToolMeta'), r, `POST /invoices/${id}/pay`);
      if (r.ok) setAlert('Pembayaran berhasil dicatat.', 'success');
      else setAlert(r.data?.error || 'Gagal mencatat pembayaran.', 'error');
    });
  }

  // ---------------------------
  // Technician tools
  // ---------------------------
  function initTechnicianTools() {
    $('techTicketsBtn').addEventListener('click', async () => {
      const id = $('techToolId').value;
      if (!id) return setAlert('Isi Technician ID.', 'error');
      const r = await apiFetch(`/technicians/${id}/tickets`);
      if (handleAuthFailure(r)) return;
      setOutput($('techToolOut'), $('techToolMeta'), r, `GET /technicians/${id}/tickets`);
    });
  }

  // ---------------------------
  // Register user (admin)
  // ---------------------------
  function initRegister() {
    $('registerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      setAlert('');
      if (!isAdmin()) {
        setAlert('Hanya admin yang bisa register user.', 'error');
        return;
      }
      const email = $('regEmail').value.trim();
      const password = $('regPassword').value;
      const role = $('regRole').value;
      const r = await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, role })
      });
      if (handleAuthFailure(r)) return;
      $('registerOut').textContent = fmtJson(r.data);
      if (r.ok) {
        setAlert(`User ${email} berhasil dibuat (role: ${role}).`, 'success');
        $('registerForm').reset();
        $('regRole').value = role;
      } else {
        setAlert(r.data?.error || 'Gagal register user.', 'error');
      }
    });
  }
  // ---------------------------
  // API Logs (admin)
  // ---------------------------
  function initLogs() {
    $('loadLogsBtn').addEventListener('click', loadLogs);
  }

  async function loadLogs() {
    setAlert('');
    if (!isAdmin()) { setAlert('Hanya admin yang bisa melihat API logs.', 'error'); return; }
    const params = new URLSearchParams();
    const status = $('logStatus').value.trim();
    const userId = $('logUserId').value.trim();
    const start = $('logStart').value;
    const end = $('logEnd').value;
    const limit = $('logLimit').value.trim();
    if (status) params.set('status', status);
    if (userId) params.set('user_id', userId);
    if (start) params.set('start', start);
    if (end) params.set('end', end);
    if (limit) params.set('limit', limit);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const r = await apiFetch(`/api-logs${qs}`);
    if (handleAuthFailure(r)) return;
    if (!r.ok) {
      setAlert(r.data?.error || 'Gagal memuat log.', 'error');
      $('logsBody').innerHTML = '<tr><td class="muted" colspan="7">Gagal memuat.</td></tr>';
      return;
    }
    const rows = Array.isArray(r.data) ? r.data : [];
    $('logsCount').textContent = `${rows.length} baris`;
    if (!rows.length) {
      $('logsBody').innerHTML = '<tr><td class="muted" colspan="7">Tidak ada log.</td></tr>';
      return;
    }
    $('logsBody').innerHTML = rows.map(row => `
      <tr>
        <td>${esc(row.id)}</td>
        <td>${esc(row.created_at || '')}</td>
        <td>${esc(row.method || '')}</td>
        <td>${esc(row.path || '')}</td>
        <td>${esc(row.status_code)}</td>
        <td>${esc(row.user_email || row.user_id || '-')}</td>
        <td><button class="link-btn" data-log-id="${esc(row.id)}">Detail</button></td>
      </tr>
    `).join('');
    qsa('[data-log-id]', $('logsBody')).forEach(btn => {
      btn.addEventListener('click', () => loadLogDetail(btn.dataset.logId));
    });
  }

  async function loadLogDetail(id) {
    const r = await apiFetch(`/api-logs/${id}`);
    if (handleAuthFailure(r)) return;
    $('logDetailOut').textContent = fmtJson(r.data);
    if (!r.ok) setAlert(r.data?.error || 'Gagal memuat detail log.', 'error');
  }

  // ---------------------------
  // API Console
  // ---------------------------
  function initConsole() {
    $('consoleSendBtn').addEventListener('click', sendConsole);
  }

  async function sendConsole() {
    setAlert('');
    const method = $('consoleMethod').value.toUpperCase();
    let path = $('consolePath').value.trim();
    if (!path) { setAlert('Path wajib diisi.', 'error'); return; }
    if (!path.startsWith('/')) path = '/' + path;
    const useAuth = $('consoleAuth').checked;
    const rawBody = $('consoleBody').value.trim();

    const opts = { method, auth: useAuth };
    if (['POST', 'PUT', 'PATCH'].includes(method) && rawBody) {
      try {
        JSON.parse(rawBody); // validate
      } catch (e) {
        setAlert('Body bukan JSON valid.', 'error');
        return;
      }
      opts.headers = { 'Content-Type': 'application/json' };
      opts.body = rawBody;
    }

    $('consoleMeta').textContent = 'Mengirim...';
    const r = await apiFetch(path, opts);
    if (useAuth && handleAuthFailure(r)) return;
    setOutput($('consoleOut'), $('consoleMeta'), r, `${method} ${path}`);
    if (!r.ok) setAlert(r.data?.error || `Request gagal (status ${r.status})`, 'error');
  }

  // ---------------------------
  // Quick endpoints (dashboard)
  // ---------------------------
  function initQuickEndpoints() {
    const items = [
      { label: 'GET /customers', method: 'GET', path: '/customers' },
      { label: 'GET /plans', method: 'GET', path: '/plans' },
      { label: 'GET /subscriptions', method: 'GET', path: '/subscriptions' },
      { label: 'GET /invoices', method: 'GET', path: '/invoices' },
      { label: 'GET /tickets', method: 'GET', path: '/tickets' },
      { label: 'GET /auth/me', method: 'GET', path: '/auth/me' },
    ];
    const wrap = $('quickEndpoints');
    wrap.innerHTML = items.map((it, i) => `<button class="chip" data-q="${i}">${esc(it.label)}</button>`).join('');
    qsa('[data-q]', wrap).forEach(btn => {
      btn.addEventListener('click', () => {
        const it = items[Number(btn.dataset.q)];
        $('consoleMethod').value = it.method;
        $('consolePath').value = it.path;
        $('consoleBody').value = '';
        navigate('apiConsole');
        sendConsole();
      });
    });
  }

  // ---------------------------
  // Init
  // ---------------------------
  function bindNav() {
    qsa('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => navigate(btn.dataset.page));
    });
  }

  function init() {
    bindNav();
    initResourceUI();
    initCustomerTools();
    initSubscriptionTools();
    initInvoiceTools();
    initTechnicianTools();
    initRegister();
    initLogs();
    initConsole();
    initQuickEndpoints();

    $('loginForm').addEventListener('submit', (e) => {
      e.preventDefault();
      doLogin($('loginEmail').value.trim(), $('loginPassword').value);
    });
    $('logoutBtn').addEventListener('click', logout);
    $('refreshMeBtn').addEventListener('click', refreshMe);

    if (token) {
      showApp();
      refreshMe(); // validate token
    } else {
      showLogin();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
