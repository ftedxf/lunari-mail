(() => {
  'use strict';

  const STORAGE_KEYS = {
    API_URL: 'lunari_mail_api_url',
    AUTH_TOKEN: 'lunari_mail_auth_token',
    ADMIN_KEY: 'lunari_mail_admin_key',
    ADMIN_MODE: 'lunari_mail_admin_mode',
    SAVED_INBOXES: 'lunari_mail_saved_inboxes',
    ACTIVE_ADDRESS: 'lunari_mail_active_address',
  };

  const WORDS_A = [
    'luna', 'nova', 'star', 'neon', 'aero', 'echo', 'flux', 'zen', 'void', 'sol',
    'rayo', 'nube', 'alfa', 'vega', 'orion', 'koda', 'milo', 'lyra', 'coda', 'pico',
  ];
  const WORDS_B = [
    'mail', 'box', 'hub', 'drop', 'dev', 'net', 'lab', 'sky', 'fox', 'bit',
    'core', 'wave', 'byte', 'link', 'zone', 'grid', 'spark', 'pulse',
  ];

  const config = window.LUNARI_MAIL_CONFIG || {};
  const state = {
    apiBaseUrl: '',
    domain: (config.DEFAULT_DOMAIN || 'lunarihcf.cc').toLowerCase(),
    authRequired: false,
    usernameRequired: false,
    authHeaderValue: '',
    adminKeyRequired: false,
    adminKey: '',
    adminMode: false,
    pollIntervalMs: Number(config.POLL_INTERVAL_MS || 5000),
    pollTimer: null,
    activeAddress: '',
    selectedFilter: '', // '' = activeAddress, 'all' = todas las casillas
    savedInboxes: [],
    serverInboxes: [],
    emails: [],
    selectedEmailId: null,
    selectedEmail: null,
    viewMode: 'html', // 'html' | 'text'
    searchQuery: '',
    isFetching: false,
  };

  // DOM refs
  const els = {
    domainPill: document.getElementById('domainPill'),
    domainSuffix: document.getElementById('domainSuffix'),
    statusDot: document.getElementById('statusDot'),
    statusText: document.getElementById('statusText'),
    autoRefreshToggle: document.getElementById('autoRefreshToggle'),
    refreshBtn: document.getElementById('refreshBtn'),
    adminToggleBtn: document.getElementById('adminToggleBtn'),
    adminToggleLabel: document.getElementById('adminToggleLabel'),
    testEmailBtn: document.getElementById('testEmailBtn'),
    settingsBtn: document.getElementById('settingsBtn'),
    logoutBtn: document.getElementById('logoutBtn'),

    activeAddressDisplay: document.getElementById('activeAddressDisplay'),
    copyAddressBtn: document.getElementById('copyAddressBtn'),
    randomAddressBtn: document.getElementById('randomAddressBtn'),
    customAddressForm: document.getElementById('customAddressForm'),
    customPrefixInput: document.getElementById('customPrefixInput'),

    inboxCountBadge: document.getElementById('inboxCountBadge'),
    inboxList: document.getElementById('inboxList'),

    messagesHeaderTitle: document.getElementById('messagesHeaderTitle'),
    messagesCountBadge: document.getElementById('messagesCountBadge'),
    clearInboxBtn: document.getElementById('clearInboxBtn'),
    searchInput: document.getElementById('searchInput'),
    messageList: document.getElementById('messageList'),

    readerPanel: document.getElementById('readerPanel'),
    readerEmpty: document.getElementById('readerEmpty'),
    readerContent: document.getElementById('readerContent'),
    backToListBtn: document.getElementById('backToListBtn'),
    viewHtmlBtn: document.getElementById('viewHtmlBtn'),
    viewTextBtn: document.getElementById('viewTextBtn'),
    deleteEmailBtn: document.getElementById('deleteEmailBtn'),
    readerSubject: document.getElementById('readerSubject'),
    readerFrom: document.getElementById('readerFrom'),
    readerTo: document.getElementById('readerTo'),
    readerDate: document.getElementById('readerDate'),
    readerOtpBanner: document.getElementById('readerOtpBanner'),
    readerOtpValue: document.getElementById('readerOtpValue'),
    copyOtpBtn: document.getElementById('copyOtpBtn'),
    readerAttachments: document.getElementById('readerAttachments'),
    emailHtmlFrame: document.getElementById('emailHtmlFrame'),
    emailTextPre: document.getElementById('emailTextPre'),

    settingsModal: document.getElementById('settingsModal'),
    settingsForm: document.getElementById('settingsForm'),
    apiUrlInput: document.getElementById('apiUrlInput'),
    settingsError: document.getElementById('settingsError'),
    closeSettingsBtn: document.getElementById('closeSettingsBtn'),
    cancelSettingsBtn: document.getElementById('cancelSettingsBtn'),

    authModal: document.getElementById('authModal'),
    authForm: document.getElementById('authForm'),
    authUsernameField: document.getElementById('authUsernameField'),
    authUsernameInput: document.getElementById('authUsernameInput'),
    authPasswordInput: document.getElementById('authPasswordInput'),
    rememberAuthCheckbox: document.getElementById('rememberAuthCheckbox'),
    authError: document.getElementById('authError'),
    authSettingsBtn: document.getElementById('authSettingsBtn'),
    authSubmitBtn: document.getElementById('authSubmitBtn'),

    adminModal: document.getElementById('adminModal'),
    adminForm: document.getElementById('adminForm'),
    adminKeyInput: document.getElementById('adminKeyInput'),
    adminError: document.getElementById('adminError'),
    closeAdminModalBtn: document.getElementById('closeAdminModalBtn'),
    cancelAdminModalBtn: document.getElementById('cancelAdminModalBtn'),
    adminSubmitBtn: document.getElementById('adminSubmitBtn'),

    toastContainer: document.getElementById('toastContainer'),
  };

  function showToast(message, type = 'success') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    els.toastContainer.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 2800);
  }

  async function copyText(text, label = 'Copiado al portapapeles') {
    try {
      await navigator.clipboard.writeText(text);
      showToast(label, 'success');
    } catch {
      const tmp = document.createElement('textarea');
      tmp.value = text;
      tmp.style.position = 'fixed';
      tmp.style.opacity = '0';
      document.body.appendChild(tmp);
      tmp.select();
      document.execCommand('copy');
      tmp.remove();
      showToast(label, 'success');
    }
  }

  function sanitizePrefix(raw) {
    return (raw || '')
      .trim()
      .toLowerCase()
      .replace(/@.*$/, '')
      .replace(/[^a-z0-9._+-]/g, '')
      .replace(/^\.+|\.+$/g, '')
      .slice(0, 64);
  }

  function generateRandomAddress() {
    const a = WORDS_A[Math.floor(Math.random() * WORDS_A.length)];
    const b = WORDS_B[Math.floor(Math.random() * WORDS_B.length)];
    const num = Math.floor(100 + Math.random() * 900);
    return `${a}.${b}${num}@${state.domain}`;
  }

  function loadLocalState() {
    const savedApi = localStorage.getItem(STORAGE_KEYS.API_URL) || '';
    state.apiBaseUrl = (savedApi || config.API_BASE_URL || '').trim().replace(/\/+$/, '');

    const storedAuth =
      localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN) ||
      sessionStorage.getItem(STORAGE_KEYS.AUTH_TOKEN) ||
      '';
    state.authHeaderValue = storedAuth;
    state.adminKey = localStorage.getItem(STORAGE_KEYS.ADMIN_KEY) || '';
    state.adminMode = localStorage.getItem(STORAGE_KEYS.ADMIN_MODE) === '1';

    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.SAVED_INBOXES) || '[]');
      if (Array.isArray(parsed)) {
        state.savedInboxes = parsed.filter((x) => typeof x === 'string' && x.includes('@'));
      }
    } catch {
      state.savedInboxes = [];
    }

    const storedActive = localStorage.getItem(STORAGE_KEYS.ACTIVE_ADDRESS) || '';
    if (storedActive && storedActive.includes('@')) {
      state.activeAddress = storedActive;
    } else {
      state.activeAddress = generateRandomAddress();
    }

    ensureSavedInbox(state.activeAddress);
    state.selectedFilter = state.activeAddress;
  }

  function persistLocalState() {
    localStorage.setItem(STORAGE_KEYS.SAVED_INBOXES, JSON.stringify(state.savedInboxes));
    localStorage.setItem(STORAGE_KEYS.ACTIVE_ADDRESS, state.activeAddress);
  }

  function ensureSavedInbox(address) {
    const normalized = (address || '').trim().toLowerCase();
    if (!normalized || normalized === 'all') return;
    if (!state.savedInboxes.includes(normalized)) {
      state.savedInboxes.unshift(normalized);
      state.savedInboxes = state.savedInboxes.slice(0, 40);
      persistLocalState();
    }
  }

  function updateDomainUI() {
    els.domainPill.textContent = `@${state.domain}`;
    els.domainSuffix.textContent = `@${state.domain}`;
    els.activeAddressDisplay.textContent = state.activeAddress;
    els.adminToggleBtn.classList.toggle('btn-admin-active', state.adminMode);
    els.adminToggleLabel.textContent = state.adminMode
      ? 'Historial Admin (ON)'
      : 'Historial Admin';
    els.deleteEmailBtn.textContent = state.adminMode ? 'Borrar definitivo' : 'Eliminar';
  }

  function setConnectionStatus(kind, text) {
    els.statusDot.className = `status-dot ${kind}`;
    els.statusText.textContent = text;
  }

  function encodeBasicAuth(username, password) {
    const raw = `${username}:${password}`;
    const bytes = new TextEncoder().encode(raw);
    let binary = '';
    for (const b of bytes) binary += String.fromCharCode(b);
    return `Basic ${btoa(binary)}`;
  }

  function authHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    if (state.authHeaderValue) {
      headers.Authorization = state.authHeaderValue;
    }
    if (state.adminKey) {
      headers['X-Admin-Key'] = state.adminKey;
    }
    return headers;
  }

  async function apiFetch(path, options = {}) {
    if (!state.apiBaseUrl) {
      throw new Error('NO_API_URL');
    }
    const res = await fetch(`${state.apiBaseUrl}${path}`, {
      ...options,
      headers: {
        ...authHeaders(),
        ...(options.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      openAuthModal();
      throw new Error('UNAUTHORIZED');
    }
    if (!res.ok) {
      throw new Error(data.error || `Error HTTP ${res.status}`);
    }
    return data;
  }

  function openSettingsModal(showError = '') {
    els.apiUrlInput.value = state.apiBaseUrl;
    if (showError) {
      els.settingsError.textContent = showError;
      els.settingsError.classList.remove('hidden');
    } else {
      els.settingsError.classList.add('hidden');
    }
    els.settingsModal.classList.remove('hidden');
    setTimeout(() => els.apiUrlInput.focus(), 50);
  }

  function closeSettingsModal() {
    els.settingsModal.classList.add('hidden');
  }

  function openAuthModal(errorMessage = '') {
    els.authUsernameField.classList.toggle('hidden', !state.usernameRequired);
    els.authUsernameInput.required = state.usernameRequired;
    if (errorMessage) {
      els.authError.textContent = errorMessage;
      els.authError.classList.remove('hidden');
    } else {
      els.authError.classList.add('hidden');
    }
    els.authModal.classList.remove('hidden');
    setTimeout(() => {
      if (state.usernameRequired) {
        els.authUsernameInput.focus();
      } else {
        els.authPasswordInput.focus();
      }
    }, 50);
  }

  function closeAuthModal() {
    els.authModal.classList.add('hidden');
    els.authPasswordInput.value = '';
  }

  async function connectAndBootstrap() {
    if (!state.apiBaseUrl) {
      setConnectionStatus('error', 'Falta configurar URL del Worker');
      openSettingsModal();
      return;
    }

    setConnectionStatus('', 'Conectando a Cloudflare...');
    try {
      const cfg = await fetch(`${state.apiBaseUrl}/api/config`).then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      });

      if (cfg.domain) {
        const previousDomain = state.domain;
        state.domain = cfg.domain.toLowerCase();
        if (state.activeAddress.endsWith(`@${previousDomain}`) && previousDomain !== state.domain) {
          state.activeAddress = state.activeAddress.replace(`@${previousDomain}`, `@${state.domain}`);
          state.selectedFilter = state.activeAddress;
          persistLocalState();
        }
      }

      state.authRequired = Boolean(cfg.authRequired);
      state.usernameRequired = Boolean(cfg.usernameRequired);
      state.adminKeyRequired = Boolean(cfg.adminKeyRequired);
      if (state.adminMode && state.adminKeyRequired && !state.adminKey) {
        state.adminMode = false;
        localStorage.setItem(STORAGE_KEYS.ADMIN_MODE, '0');
      }
      els.logoutBtn.classList.toggle('hidden', !state.authRequired);
      updateDomainUI();

      if (state.authRequired) {
        if (!state.authHeaderValue) {
          setConnectionStatus('', 'Requiere inicio de sesión');
          openAuthModal();
          return;
        }
        const verifyRes = await fetch(`${state.apiBaseUrl}/api/auth/verify`, {
          method: 'POST',
          headers: authHeaders(),
        });
        if (!verifyRes.ok) {
          state.authHeaderValue = '';
          localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
          sessionStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
          setConnectionStatus('', 'Requiere inicio de sesión');
          openAuthModal('Iniciá sesión con tu usuario y contraseña.');
          return;
        }
      }

      closeAuthModal();
      setConnectionStatus('online', `Conectado · ${state.domain}`);
      await refreshAll(true);
      startPolling();
    } catch (err) {
      setConnectionStatus('error', 'No se pudo conectar al Worker');
      showToast(`Error al conectar: ${err.message}`, 'error');
    }
  }

  function startPolling() {
    stopPolling();
    if (!els.autoRefreshToggle.checked) return;
    state.pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible' && !state.isFetching && state.apiBaseUrl) {
        refreshAll(false);
      }
    }, state.pollIntervalMs);
  }

  function stopPolling() {
    if (state.pollTimer) {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
    }
  }

  async function refreshAll(showSpinner = false) {
    if (!state.apiBaseUrl || state.isFetching) return;
    state.isFetching = true;
    if (showSpinner) {
      els.refreshBtn.disabled = true;
    }

    try {
      const addressQuery =
        state.selectedFilter === 'all'
          ? 'all'
          : encodeURIComponent(state.selectedFilter || state.activeAddress);
      const archiveParam = state.adminMode ? '&includeArchived=1' : '';
      const inboxArchiveParam = state.adminMode ? '?includeArchived=1' : '';

      const [inboxesRes, emailsRes] = await Promise.all([
        apiFetch(`/api/inboxes${inboxArchiveParam}`),
        apiFetch(`/api/emails?address=${addressQuery}&limit=${state.adminMode ? 150 : 60}${archiveParam}`),
      ]);

      state.serverInboxes = Array.isArray(inboxesRes.inboxes) ? inboxesRes.inboxes : [];
      state.emails = Array.isArray(emailsRes.emails) ? emailsRes.emails : [];

      setConnectionStatus('online', `Conectado · ${state.domain}`);
      renderInboxes();
      renderMessages();
    } catch (err) {
      if (err.message !== 'UNAUTHORIZED' && err.message !== 'NO_API_URL') {
        setConnectionStatus('error', 'Error de sincronización');
      }
    } finally {
      state.isFetching = false;
      els.refreshBtn.disabled = false;
    }
  }

  function renderInboxes() {
    const countsByAddr = new Map();
    let totalMessages = 0;

    for (const item of state.serverInboxes) {
      const addr = (item.recipient || '').toLowerCase();
      const cnt = Number(item.count || 0);
      countsByAddr.set(addr, cnt);
      totalMessages += cnt;
    }

    const merged = new Set([...state.savedInboxes, ...countsByAddr.keys()]);
    const allAddresses = Array.from(merged);

    els.inboxCountBadge.textContent = String(allAddresses.length);
    els.inboxList.innerHTML = '';

    // 1. "Todas las casillas" (Catch-All)
    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = `inbox-item ${state.selectedFilter === 'all' ? 'active' : ''}`;
    allBtn.innerHTML = `
      <span class="inbox-item-name is-all">Todas (*@${escapeHtml(state.domain)})</span>
      <span class="inbox-item-actions">
        <span class="badge">${totalMessages}</span>
      </span>
    `;
    allBtn.addEventListener('click', () => {
      state.selectedFilter = 'all';
      state.selectedEmailId = null;
      renderReaderEmpty();
      renderInboxes();
      refreshAll(true);
    });
    els.inboxList.appendChild(allBtn);

    // 2. Individual inboxes
    for (const addr of allAddresses) {
      const count = countsByAddr.get(addr) || 0;
      const isSelected = state.selectedFilter === addr;

      const row = document.createElement('div');
      row.className = `inbox-item ${isSelected ? 'active' : ''}`;
      row.setAttribute('role', 'button');
      row.tabIndex = 0;

      const nameEl = document.createElement('span');
      nameEl.className = 'inbox-item-name';
      nameEl.title = addr;
      nameEl.textContent = addr.replace(`@${state.domain}`, '');

      const actionsEl = document.createElement('span');
      actionsEl.className = 'inbox-item-actions';

      const countBadge = document.createElement('span');
      countBadge.className = 'badge';
      countBadge.textContent = String(count);
      actionsEl.appendChild(countBadge);

      if (state.savedInboxes.includes(addr) && allAddresses.length > 1) {
        const rmBtn = document.createElement('button');
        rmBtn.type = 'button';
        rmBtn.className = 'inbox-remove';
        rmBtn.title = 'Quitar de la lista local';
        rmBtn.textContent = '×';
        rmBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          state.savedInboxes = state.savedInboxes.filter((x) => x !== addr);
          if (state.activeAddress === addr) {
            state.activeAddress = state.savedInboxes[0] || generateRandomAddress();
            ensureSavedInbox(state.activeAddress);
          }
          if (state.selectedFilter === addr) {
            state.selectedFilter = state.activeAddress;
          }
          persistLocalState();
          updateDomainUI();
          renderInboxes();
          refreshAll(true);
        });
        actionsEl.appendChild(rmBtn);
      }

      row.appendChild(nameEl);
      row.appendChild(actionsEl);

      const selectThis = () => {
        state.activeAddress = addr;
        state.selectedFilter = addr;
        persistLocalState();
        updateDomainUI();
        renderInboxes();
        refreshAll(true);
      };

      row.addEventListener('click', selectThis);
      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectThis();
        }
      });

      els.inboxList.appendChild(row);
    }
  }

  function renderMessages() {
    const isAll = state.selectedFilter === 'all';
    els.messagesHeaderTitle.textContent = isAll
      ? 'Todos los correos'
      : state.selectedFilter.replace(`@${state.domain}`, '');
    els.clearInboxBtn.classList.toggle('hidden', isAll || state.emails.length === 0);

    const q = state.searchQuery.trim().toLowerCase();
    const filtered = q
      ? state.emails.filter((m) => {
          const hay = `${m.subject} ${m.sender} ${m.sender_name} ${m.snippet} ${m.otp_code} ${m.recipient}`.toLowerCase();
          return hay.includes(q);
        })
      : state.emails;

    els.messagesCountBadge.textContent = String(filtered.length);
    els.messageList.innerHTML = '';

    if (filtered.length === 0) {
      els.messageList.innerHTML = `
        <div class="empty-state">
          <p>${q ? 'Ningún correo coincide con tu búsqueda.' : 'Todavía no hay correos en esta casilla.'}</p>
          <span>${q ? 'Probá con otro término.' : 'Enviá un correo a tu dirección arriba o tocá "Prueba".'}</span>
        </div>
      `;
      return;
    }

    for (const email of filtered) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `msg-card ${state.selectedEmailId === email.id ? 'active' : ''}`;

      const senderLabel = email.sender_name ? `${email.sender_name}` : email.sender;

      const tags = [];
      if (state.adminMode && email.is_expired) {
        tags.push('<span class="tag-archived">Expirado</span>');
      }
      if (state.adminMode && email.user_deleted) {
        tags.push('<span class="tag-deleted">Borrado vista normal</span>');
      }

      card.innerHTML = `
        <div class="msg-top">
          <span class="msg-sender">${escapeHtml(senderLabel)}</span>
          <span class="msg-time">${escapeHtml(formatRelativeTime(email.received_at))}</span>
        </div>
        <div class="msg-subject">${escapeHtml(email.subject || '(Sin asunto)')}</div>
        <div class="msg-snippet">${escapeHtml(email.snippet || '(Sin vista previa)')}</div>
        <div class="msg-footer">
          <span class="msg-to-pill">${isAll ? `→ ${escapeHtml(email.recipient)}` : escapeHtml(email.sender)}</span>
          <span class="status-tags">
            ${tags.join('')}
            ${
              email.otp_code
                ? `<span class="otp-pill" data-otp="${escapeHtml(email.otp_code)}" title="Copiar código">🔑 ${escapeHtml(email.otp_code)}</span>`
                : ''
            }
          </span>
        </div>
      `;

      const otpBadge = card.querySelector('.otp-pill');
      if (otpBadge) {
        otpBadge.addEventListener('click', (e) => {
          e.stopPropagation();
          copyText(email.otp_code, `Código ${email.otp_code} copiado`);
        });
      }

      card.addEventListener('click', () => openEmail(email.id));
      els.messageList.appendChild(card);
    }
  }

  async function openEmail(id) {
    state.selectedEmailId = id;
    renderMessages();

    try {
      const archiveSuffix = state.adminMode ? '?includeArchived=1' : '';
      const data = await apiFetch(`/api/emails/${encodeURIComponent(id)}${archiveSuffix}`);
      state.selectedEmail = data.email;
      renderReader(state.selectedEmail);
    } catch (err) {
      if (err.message !== 'UNAUTHORIZED') {
        showToast(`No se pudo abrir el correo: ${err.message}`, 'error');
      }
    }
  }

  function renderReaderEmpty() {
    state.selectedEmail = null;
    els.readerContent.classList.add('hidden');
    els.readerEmpty.classList.remove('hidden');
  }

  function renderReader(email) {
    if (!email) {
      renderReaderEmpty();
      return;
    }

    els.readerEmpty.classList.add('hidden');
    els.readerContent.classList.remove('hidden');

    els.readerSubject.textContent = email.subject || '(Sin asunto)';
    els.readerFrom.textContent = email.sender_name
      ? `${email.sender_name} <${email.sender}>`
      : email.sender;
    els.readerTo.textContent = email.recipient;
    els.readerDate.textContent = new Date(email.received_at).toLocaleString('es-AR', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    if (email.otp_code) {
      els.readerOtpValue.textContent = email.otp_code;
      els.readerOtpBanner.classList.remove('hidden');
    } else {
      els.readerOtpBanner.classList.add('hidden');
    }

    const attachments = Array.isArray(email.attachments) ? email.attachments : [];
    if (attachments.length > 0) {
      els.readerAttachments.innerHTML = attachments
        .map((a) => `<span class="att-chip">📎 ${escapeHtml(a.filename)} (${formatBytes(a.size)})</span>`)
        .join('');
      els.readerAttachments.classList.remove('hidden');
    } else {
      els.readerAttachments.classList.add('hidden');
    }

    const hasHtml = Boolean((email.html_body || '').trim());
    state.viewMode = hasHtml ? 'html' : 'text';
    applyReaderViewMode();
  }

  function applyReaderViewMode() {
    const email = state.selectedEmail;
    if (!email) return;

    const showHtml = state.viewMode === 'html' && Boolean((email.html_body || '').trim());
    els.viewHtmlBtn.classList.toggle('active', showHtml);
    els.viewTextBtn.classList.toggle('active', !showHtml);

    if (showHtml) {
      els.emailTextPre.classList.add('hidden');
      els.emailHtmlFrame.classList.remove('hidden');
      const wrappedHtml = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<base target="_blank" />
<style>
  body {
    margin: 0;
    padding: 16px;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    color: #0f172a;
    background: #ffffff;
    line-height: 1.5;
    word-break: break-word;
  }
  img { max-width: 100%; height: auto; }
  a { color: #4f46e5; }
</style>
</head>
<body>${email.html_body}</body>
</html>`;
      els.emailHtmlFrame.srcdoc = wrappedHtml;
    } else {
      els.emailHtmlFrame.classList.add('hidden');
      els.emailTextPre.classList.remove('hidden');
      els.emailTextPre.textContent = email.text_body || '(Este correo no tiene versión en texto plano)';
    }
  }

  function formatRelativeTime(timestamp) {
    const diffSec = Math.max(0, Math.floor((Date.now() - Number(timestamp)) / 1000));
    if (diffSec < 15) return 'ahora';
    if (diffSec < 60) return `hace ${diffSec}s`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `hace ${diffMin} min`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `hace ${diffHr} h`;
    const diffDay = Math.floor(diffHr / 24);
    return `hace ${diffDay} d`;
  }

  function formatBytes(bytes) {
    const n = Number(bytes || 0);
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Event bindings
  function bindEvents() {
    els.copyAddressBtn.addEventListener('click', () => {
      copyText(state.activeAddress, `Copiado: ${state.activeAddress}`);
    });

    els.randomAddressBtn.addEventListener('click', () => {
      const next = generateRandomAddress();
      state.activeAddress = next;
      state.selectedFilter = next;
      ensureSavedInbox(next);
      persistLocalState();
      updateDomainUI();
      renderInboxes();
      renderReaderEmpty();
      refreshAll(true);
      showToast(`Nueva casilla: ${next}`);
    });

    els.customAddressForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const prefix = sanitizePrefix(els.customPrefixInput.value);
      if (!prefix) {
        showToast('Escribí un nombre válido (letras, números, punto o guion)', 'error');
        return;
      }
      const next = `${prefix}@${state.domain}`;
      state.activeAddress = next;
      state.selectedFilter = next;
      ensureSavedInbox(next);
      persistLocalState();
      els.customPrefixInput.value = '';
      updateDomainUI();
      renderInboxes();
      renderReaderEmpty();
      refreshAll(true);
      showToast(`Casilla activa: ${next}`);
    });

    els.autoRefreshToggle.addEventListener('change', () => {
      if (els.autoRefreshToggle.checked) {
        startPolling();
        showToast('Actualización automática activada');
      } else {
        stopPolling();
        showToast('Actualización automática pausada');
      }
    });

    els.refreshBtn.addEventListener('click', () => refreshAll(true));

    els.testEmailBtn.addEventListener('click', async () => {
      try {
        els.testEmailBtn.disabled = true;
        const target = state.activeAddress;
        const res = await apiFetch('/api/emails/test', {
          method: 'POST',
          body: JSON.stringify({ address: target }),
        });
        showToast(`Correo de prueba enviado a ${res.recipient}`);
        await refreshAll(true);
        if (res.id) {
          await openEmail(res.id);
        }
      } catch (err) {
        if (err.message !== 'UNAUTHORIZED') {
          showToast(`Error: ${err.message}`, 'error');
        }
      } finally {
        els.testEmailBtn.disabled = false;
      }
    });

    els.searchInput.addEventListener('input', () => {
      state.searchQuery = els.searchInput.value;
      renderMessages();
    });

    els.viewHtmlBtn.addEventListener('click', () => {
      state.viewMode = 'html';
      applyReaderViewMode();
    });

    els.viewTextBtn.addEventListener('click', () => {
      state.viewMode = 'text';
      applyReaderViewMode();
    });

    els.copyOtpBtn.addEventListener('click', () => {
      if (state.selectedEmail?.otp_code) {
        copyText(state.selectedEmail.otp_code, `Código ${state.selectedEmail.otp_code} copiado`);
      }
    });

    els.deleteEmailBtn.addEventListener('click', async () => {
      if (!state.selectedEmailId) return;
      const isHard = state.adminMode;
      if (isHard && !confirm('¿Eliminar este correo DEFINITIVAMENTE del historial permanente?')) {
        return;
      }
      try {
        const suffix = isHard ? '?hard=1' : '';
        await apiFetch(`/api/emails/${encodeURIComponent(state.selectedEmailId)}${suffix}`, {
          method: 'DELETE',
        });
        showToast(
          isHard
            ? 'Correo eliminado definitivamente'
            : 'Oculto en vista temporal (conservado en Historial Admin)'
        );
        state.selectedEmailId = null;
        renderReaderEmpty();
        await refreshAll(true);
      } catch (err) {
        showToast(`Error al eliminar: ${err.message}`, 'error');
      }
    });

    els.adminToggleBtn.addEventListener('click', async () => {
      if (state.adminMode) {
        state.adminMode = false;
        localStorage.setItem(STORAGE_KEYS.ADMIN_MODE, '0');
        updateDomainUI();
        renderReaderEmpty();
        await refreshAll(true);
        showToast('Vista temporal normal (24h)');
        return;
      }

      if (state.adminKeyRequired && !state.adminKey) {
        els.adminError.classList.add('hidden');
        els.adminModal.classList.remove('hidden');
        setTimeout(() => els.adminKeyInput.focus(), 50);
        return;
      }

      state.adminMode = true;
      localStorage.setItem(STORAGE_KEYS.ADMIN_MODE, '1');
      state.selectedFilter = 'all';
      updateDomainUI();
      renderInboxes();
      await refreshAll(true);
      showToast('Historial Admin activado (todos los correos permanentes)');
    });

    const closeAdminModal = () => {
      els.adminModal.classList.add('hidden');
      els.adminKeyInput.value = '';
    };
    els.closeAdminModalBtn.addEventListener('click', closeAdminModal);
    els.cancelAdminModalBtn.addEventListener('click', closeAdminModal);

    els.adminForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const key = els.adminKeyInput.value.trim();
      if (!key) return;
      els.adminSubmitBtn.disabled = true;
      els.adminError.classList.add('hidden');
      try {
        const res = await fetch(`${state.apiBaseUrl}/api/admin/verify`, {
          method: 'POST',
          headers: {
            ...authHeaders(),
            'X-Admin-Key': key,
          },
        });
        if (!res.ok) {
          els.adminError.textContent = 'Clave de administrador incorrecta.';
          els.adminError.classList.remove('hidden');
          return;
        }
        state.adminKey = key;
        state.adminMode = true;
        localStorage.setItem(STORAGE_KEYS.ADMIN_KEY, key);
        localStorage.setItem(STORAGE_KEYS.ADMIN_MODE, '1');
        state.selectedFilter = 'all';
        closeAdminModal();
        updateDomainUI();
        renderInboxes();
        await refreshAll(true);
        showToast('Historial Admin activado');
      } catch (err) {
        els.adminError.textContent = `Error de red: ${err.message}`;
        els.adminError.classList.remove('hidden');
      } finally {
        els.adminSubmitBtn.disabled = false;
      }
    });

    els.clearInboxBtn.addEventListener('click', async () => {
      if (state.selectedFilter === 'all') return;
      if (!confirm(`¿Borrar todos los correos de ${state.selectedFilter}?`)) return;
      try {
        await apiFetch(`/api/emails?address=${encodeURIComponent(state.selectedFilter)}`, {
          method: 'DELETE',
        });
        showToast('Casilla vaciada');
        state.selectedEmailId = null;
        renderReaderEmpty();
        await refreshAll(true);
      } catch (err) {
        showToast(`Error al vaciar: ${err.message}`, 'error');
      }
    });

    els.backToListBtn.addEventListener('click', () => {
      renderReaderEmpty();
    });

    // Settings modal
    els.settingsBtn.addEventListener('click', () => openSettingsModal());
    els.closeSettingsBtn.addEventListener('click', closeSettingsModal);
    els.cancelSettingsBtn.addEventListener('click', closeSettingsModal);
    els.settingsForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const rawUrl = els.apiUrlInput.value.trim().replace(/\/+$/, '');
      if (!/^https?:\/\/.+/i.test(rawUrl)) {
        els.settingsError.textContent = 'Ingresá una URL válida que empiece con https://';
        els.settingsError.classList.remove('hidden');
        return;
      }
      state.apiBaseUrl = rawUrl;
      localStorage.setItem(STORAGE_KEYS.API_URL, rawUrl);
      closeSettingsModal();
      await connectAndBootstrap();
    });

    // Auth modal
    els.authSettingsBtn.addEventListener('click', () => {
      closeAuthModal();
      openSettingsModal();
    });

    els.authForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const user = els.authUsernameInput.value.trim();
      const pwd = els.authPasswordInput.value.trim();
      if (!pwd || (state.usernameRequired && !user)) return;

      const headerVal = state.usernameRequired
        ? encodeBasicAuth(user, pwd)
        : `Bearer ${pwd}`;

      els.authSubmitBtn.disabled = true;
      els.authError.classList.add('hidden');
      try {
        const res = await fetch(`${state.apiBaseUrl}/api/auth/verify`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: headerVal,
          },
        });
        if (!res.ok) {
          els.authError.textContent = 'Usuario o contraseña incorrectos.';
          els.authError.classList.remove('hidden');
          return;
        }
        state.authHeaderValue = headerVal;
        if (els.rememberAuthCheckbox.checked) {
          localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, headerVal);
          sessionStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
        } else {
          sessionStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, headerVal);
          localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
        }
        closeAuthModal();
        showToast('Acceso concedido');
        setConnectionStatus('online', `Conectado · ${state.domain}`);
        await refreshAll(true);
        startPolling();
      } catch (err) {
        els.authError.textContent = `Error de red: ${err.message}`;
        els.authError.classList.remove('hidden');
      } finally {
        els.authSubmitBtn.disabled = false;
      }
    });

    els.logoutBtn.addEventListener('click', () => {
      state.authHeaderValue = '';
      localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
      sessionStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
      stopPolling();
      state.emails = [];
      state.serverInboxes = [];
      renderInboxes();
      renderMessages();
      renderReaderEmpty();
      openAuthModal();
      showToast('Sesión cerrada');
    });
  }

  // Boot
  loadLocalState();
  updateDomainUI();
  bindEvents();
  renderInboxes();
  connectAndBootstrap();
})();
