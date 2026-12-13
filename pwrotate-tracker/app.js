(() => {
  'use strict';

  const STORAGE_KEYS = {
    accounts: 'pwrotate_accounts_v1',
    prefs: 'pwrotate_prefs_v1',
  };

  const DUE_SOON_DAYS = 14;
  const MS_PER_DAY = 86_400_000;

  const CRITICAL_DOMAINS = [
    'google.com',
    'apple.com',
    'amazon.com',
    'amazon.com.au',
    'facebook.com',
    'instagram.com',
    'microsoft.com',
    'github.com',
    'cloudflare.com',
    'commbank.com.au',
    'westpac.com.au',
    'anz.com.au',
    'nab.com.au',
    'ing.com.au',
    'macquarie.com.au',
    'ubank.com.au',
  ];

  const AUTH_STRENGTH = {
    unknown: 0,
    password_only: 1,
    totp: 2,
    passkey: 3,
  };

  const VALID_TIERS = new Set(['critical', 'standard', 'event_driven']);
  const VALID_AUTH = new Set(['passkey', 'totp', 'password_only', 'unknown']);
  const VALID_STATUS = new Set(['ok', 'due_soon', 'overdue', 'breach_flagged', 'to_delete']);

  /**
   * Swappable persistence adapter.
   * Currently backed by localStorage; can later be replaced by an async FastAPI/SQLite client.
   */
  const StorageAdapter = {
    loadAccounts() {
      try {
        const raw = localStorage.getItem(STORAGE_KEYS.accounts);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.map(sanitizeAccount).filter(Boolean);
      } catch {
        return [];
      }
    },
    saveAccounts(accounts) {
      const sanitized = accounts.map(sanitizeAccount).filter(Boolean);
      localStorage.setItem(STORAGE_KEYS.accounts, JSON.stringify(sanitized));
    },
    loadPrefs() {
      try {
        const raw = localStorage.getItem(STORAGE_KEYS.prefs);
        if (!raw) return { privacyMode: false };
        const parsed = JSON.parse(raw);
        return { privacyMode: Boolean(parsed?.privacyMode) };
      } catch {
        return { privacyMode: false };
      }
    },
    savePrefs(prefs) {
      localStorage.setItem(
        STORAGE_KEYS.prefs,
        JSON.stringify({ privacyMode: Boolean(prefs?.privacyMode) })
      );
    },
  };

  /* -------------------- State -------------------- */
  const state = {
    accounts: [],
    filter: 'all',
    sort: 'urgency',
    search: '',
    privacyMode: false,
  };

  /* -------------------- DOM Refs -------------------- */
  const els = {
    privacyToggleBtn: document.getElementById('privacyToggleBtn'),
    privacyToggleLabel: document.getElementById('privacyToggleLabel'),
    privacyIconOpen: document.getElementById('privacyIconOpen'),
    privacyIconClosed: document.getElementById('privacyIconClosed'),
    importBwBtn: document.getElementById('importBwBtn'),
    bwFileInput: document.getElementById('bwFileInput'),
    addAccountBtn: document.getElementById('addAccountBtn'),
    loadDemoBtn: document.getElementById('loadDemoBtn'),
    exportBackupBtn: document.getElementById('exportBackupBtn'),
    restoreBackupBtn: document.getElementById('restoreBackupBtn'),
    backupFileInput: document.getElementById('backupFileInput'),

    kpiTotal: document.getElementById('kpiTotal'),
    kpiTotalSub: document.getElementById('kpiTotalSub'),
    kpiCriticalDue: document.getElementById('kpiCriticalDue'),
    kpiCriticalDueSub: document.getElementById('kpiCriticalDueSub'),
    kpiBreach: document.getElementById('kpiBreach'),
    kpiAuthStats: document.getElementById('kpiAuthStats'),
    authBarPasskey: document.getElementById('authBarPasskey'),
    authBarTotp: document.getElementById('authBarTotp'),
    authBarPw: document.getElementById('authBarPw'),
    kpiDeleteCard: document.getElementById('kpiDeleteCard'),
    kpiToDelete: document.getElementById('kpiToDelete'),

    focusQueue: document.getElementById('focusQueue'),
    focusCountPill: document.getElementById('focusCountPill'),

    searchInput: document.getElementById('searchInput'),
    sortSelect: document.getElementById('sortSelect'),
    filterPills: document.getElementById('filterPills'),
    resultsSummary: document.getElementById('resultsSummary'),
    clearAllBtn: document.getElementById('clearAllBtn'),
    tableWrap: document.getElementById('tableWrap'),
    accountsTbody: document.getElementById('accountsTbody'),
    emptyState: document.getElementById('emptyState'),
    emptyTitle: document.getElementById('emptyTitle'),
    emptyDesc: document.getElementById('emptyDesc'),
    emptyImportBtn: document.getElementById('emptyImportBtn'),
    emptyDemoBtn: document.getElementById('emptyDemoBtn'),
    emptyResetFiltersBtn: document.getElementById('emptyResetFiltersBtn'),

    accountModal: document.getElementById('accountModal'),
    accountForm: document.getElementById('accountForm'),
    modalTitle: document.getElementById('modalTitle'),
    closeModalBtn: document.getElementById('closeModalBtn'),
    cancelModalBtn: document.getElementById('cancelModalBtn'),
    deleteAccountBtn: document.getElementById('deleteAccountBtn'),
    fieldId: document.getElementById('fieldId'),
    fieldName: document.getElementById('fieldName'),
    fieldUrl: document.getElementById('fieldUrl'),
    fieldUsernameHint: document.getElementById('fieldUsernameHint'),
    fieldAuthMethod: document.getElementById('fieldAuthMethod'),
    fieldTier: document.getElementById('fieldTier'),
    fieldCadence: document.getElementById('fieldCadence'),
    fieldLastRotated: document.getElementById('fieldLastRotated'),
    fieldBreachFlagged: document.getElementById('fieldBreachFlagged'),
    fieldToDelete: document.getElementById('fieldToDelete'),
    fieldNotes: document.getElementById('fieldNotes'),

    toastContainer: document.getElementById('toastContainer'),
  };

  /* -------------------- Utilities -------------------- */
  function generateId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'acc-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseUriInfo(rawUri) {
    const trimmed = String(rawUri || '').trim();
    if (!trimmed) return { url: '', domain: '' };

    if (/^androidapp:\/\//i.test(trimmed)) {
      const pkg = trimmed.replace(/^androidapp:\/\//i, '').split('/')[0];
      return { url: '', domain: pkg || 'android-app' };
    }

    if (/^iosapp:\/\//i.test(trimmed)) {
      const appId = trimmed.replace(/^iosapp:\/\//i, '').split('/')[0];
      return { url: '', domain: appId || 'ios-app' };
    }

    const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { url: '', domain: parsed.hostname || '' };
      }
      return {
        url: parsed.href,
        domain: parsed.hostname.toLowerCase(),
      };
    } catch {
      return { url: '', domain: '' };
    }
  }

  function isSafeWebUrl(url) {
    if (!url) return false;
    try {
      const parsed = new URL(url);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  function isCriticalDomain(domain) {
    if (!domain) return false;
    const d = domain.toLowerCase();
    return CRITICAL_DOMAINS.some((root) => d === root || d.endsWith('.' + root));
  }

  function normalizeIsoDate(value) {
    if (!value) return new Date().toISOString();
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return new Date().toISOString();
    return d.toISOString();
  }

  function toDateInputValue(isoString) {
    const d = new Date(isoString || Date.now());
    if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  function daysSince(isoString) {
    const t = new Date(isoString).getTime();
    if (Number.isNaN(t)) return 0;
    return Math.floor((Date.now() - t) / MS_PER_DAY);
  }

  function getDaysRemaining(acc) {
    if (acc.tier === 'event_driven' || !acc.cadenceDays) return null;
    return acc.cadenceDays - daysSince(acc.lastRotated);
  }

  function computeAccountStatus(acc) {
    if (acc.status === 'to_delete') return 'to_delete';
    if (acc.status === 'breach_flagged') return 'breach_flagged';
    if (acc.tier === 'event_driven' || !acc.cadenceDays) return 'ok';
    const remaining = getDaysRemaining(acc);
    if (remaining < 0) return 'overdue';
    if (remaining <= DUE_SOON_DAYS) return 'due_soon';
    return 'ok';
  }

  /**
   * Strict schema whitelist: guarantees zero secrets can ever enter state or localStorage.
   */
  function sanitizeAccount(raw) {
    if (!raw || typeof raw !== 'object') return null;

    const tier = VALID_TIERS.has(raw.tier) ? raw.tier : 'event_driven';
    let cadenceDays = null;
    if (tier !== 'event_driven') {
      const n = Number(raw.cadenceDays);
      cadenceDays = Number.isFinite(n) && n > 0 ? Math.round(n) : tier === 'critical' ? 180 : 365;
    }

    const authMethod = VALID_AUTH.has(raw.authMethod) ? raw.authMethod : 'unknown';
    const uriInfo = parseUriInfo(raw.url || raw.domain || '');
    const domain = String(raw.domain || uriInfo.domain || '').trim().toLowerCase();
    const url = uriInfo.url && isSafeWebUrl(uriInfo.url) ? uriInfo.url : '';
    const lastRotated = normalizeIsoDate(raw.lastRotated);

    const base = {
      id: String(raw.id || generateId()),
      name: String(raw.name || domain || 'Unnamed Account').trim().slice(0, 120),
      domain,
      url,
      usernameHint: String(raw.usernameHint || '').trim().slice(0, 160),
      tier,
      cadenceDays,
      authMethod,
      lastRotated,
      status: VALID_STATUS.has(raw.status) ? raw.status : 'ok',
      notes: String(raw.notes || '').trim().slice(0, 300),
    };

    base.status = computeAccountStatus(base);
    return base;
  }

  function maskUsernameHint(hint) {
    if (!hint) return '—';
    if (!state.privacyMode) return hint;
    const atIdx = hint.indexOf('@');
    if (atIdx > 0) {
      const local = hint.slice(0, atIdx);
      const dom = hint.slice(atIdx);
      const visible = local.slice(0, Math.min(2, local.length));
      return `${visible}•••${dom}`;
    }
    if (hint.length <= 3) return '•••';
    return `${hint.slice(0, 2)}•••${hint.slice(-1)}`;
  }

  function showToast(message, variant = 'ok') {
    const toast = document.createElement('div');
    toast.className = 'toast' + (variant === 'warn' ? ' toast--warn' : variant === 'error' ? ' toast--error' : '');
    toast.textContent = message;
    els.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 4200);
  }

  /* -------------------- Bitwarden JSON Importer -------------------- */
  function importBitwardenJson(jsonText) {
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      showToast('Invalid JSON file. Could not parse Bitwarden export.', 'error');
      return;
    }

    if (parsed && parsed.encrypted === true) {
      showToast('Encrypted Bitwarden exports are not supported. Export an unencrypted .json file and delete it right after import.', 'error');
      return;
    }

    if (!parsed || !Array.isArray(parsed.items)) {
      showToast('Unrecognized Bitwarden format: missing "items" array.', 'error');
      return;
    }

    const existingMap = new Map(state.accounts.map((a) => [a.id, a]));
    let addedCount = 0;
    let updatedCount = 0;
    let skippedNonLogin = 0;

    for (const item of parsed.items) {
      if (!item || item.type !== 1) {
        skippedNonLogin += 1;
        continue;
      }

      // Immediate in-memory extraction of ONLY non-secret metadata.
      // item.login.password, item.login.totp secret value, item.notes, item.fields, and passwordHistory are never copied.
      const login = item.login && typeof item.login === 'object' ? item.login : {};
      const firstUri = Array.isArray(login.uris) && login.uris[0] ? login.uris[0].uri : '';
      const hasPasskey = Array.isArray(login.fido2Credentials) && login.fido2Credentials.length > 0;
      const hasTotp = Boolean(login.totp);

      const detectedAuth = hasPasskey ? 'passkey' : hasTotp ? 'totp' : 'password_only';
      const uriInfo = parseUriInfo(firstUri);
      const itemId = String(item.id || generateId());
      const itemName = String(item.name || uriInfo.domain || 'Unnamed Account').trim();
      const itemUsername = String(login.username || '').trim();
      const itemRevDate = normalizeIsoDate(item.revisionDate);

      // Explicitly drop references to raw Bitwarden item fields
      const existing = existingMap.get(itemId);

      if (!existing) {
        const autoCritical = isCriticalDomain(uriInfo.domain);
        const created = sanitizeAccount({
          id: itemId,
          name: itemName,
          domain: uriInfo.domain,
          url: uriInfo.url,
          usernameHint: itemUsername,
          tier: autoCritical ? 'critical' : 'event_driven',
          cadenceDays: autoCritical ? 180 : null,
          authMethod: detectedAuth,
          lastRotated: itemRevDate,
          status: 'ok',
          notes: '',
        });
        if (created) {
          existingMap.set(created.id, created);
          addedCount += 1;
        }
      } else {
        // Non-destructive re-sync: preserve custom tier, cadenceDays, notes, and breach/delete flags.
        const incomingTime = new Date(itemRevDate).getTime();
        const existingTime = new Date(existing.lastRotated).getTime();
        const isNewer = incomingTime > existingTime;
        const authUpgraded = AUTH_STRENGTH[detectedAuth] > AUTH_STRENGTH[existing.authMethod];

        const merged = sanitizeAccount({
          ...existing,
          name: itemName || existing.name,
          domain: uriInfo.domain || existing.domain,
          url: uriInfo.url || existing.url,
          usernameHint: itemUsername || existing.usernameHint,
          lastRotated: isNewer ? itemRevDate : existing.lastRotated,
          authMethod: authUpgraded || (isNewer && detectedAuth !== 'unknown') ? detectedAuth : existing.authMethod,
        });

        if (merged) {
          existingMap.set(merged.id, merged);
          updatedCount += 1;
        }
      }
    }

    state.accounts = Array.from(existingMap.values());
    persistAndRender();
    showToast(
      `Bitwarden sync complete: ${addedCount} added, ${updatedCount} synced (${skippedNonLogin} non-login items skipped). Delete your plaintext export file now.`,
      'ok'
    );
  }

  /* -------------------- Backup Export / Restore -------------------- */
  function exportBackup() {
    if (state.accounts.length === 0) {
      showToast('No accounts to export.', 'warn');
      return;
    }
    const payload = {
      schema: 'pwrotate-backup-v1',
      exportedAt: new Date().toISOString(),
      accounts: state.accounts.map(sanitizeAccount).filter(Boolean),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pwrotate-backup-${toDateInputValue(new Date().toISOString())}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${payload.accounts.length} sanitized accounts.`);
  }

  function restoreBackup(jsonText) {
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      showToast('Invalid backup JSON file.', 'error');
      return;
    }

    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.accounts) ? parsed.accounts : null;
    if (!list) {
      showToast('Unrecognized backup format: expected accounts array.', 'error');
      return;
    }

    const restored = list.map(sanitizeAccount).filter(Boolean);
    state.accounts = restored;
    persistAndRender();
    showToast(`Restored ${restored.length} sanitized accounts from backup.`);
  }

  /* -------------------- Demo Dataset -------------------- */
  function daysAgoIso(days) {
    return new Date(Date.now() - days * MS_PER_DAY).toISOString();
  }

  function loadDemoDataset() {
    const demoRaw = [
      {
        id: 'demo-commbank',
        name: 'CommBank (NetBank)',
        url: 'https://www.my.commbank.com.au/netbank/Logon/Logon.aspx',
        usernameHint: 'client-482190',
        tier: 'critical',
        cadenceDays: 90,
        authMethod: 'totp',
        lastRotated: daysAgoIso(114),
        status: 'ok',
        notes: 'Primary AU banking — rotate quarterly',
      },
      {
        id: 'demo-google',
        name: 'Google',
        url: 'https://accounts.google.com',
        usernameHint: 'nicolas.primary@gmail.com',
        tier: 'critical',
        cadenceDays: 180,
        authMethod: 'passkey',
        lastRotated: daysAgoIso(172),
        status: 'ok',
        notes: 'Hardware YubiKey + Passkey enrolled',
      },
      {
        id: 'demo-westpac',
        name: 'Westpac',
        url: 'https://banking.westpac.com.au',
        usernameHint: 'cust-991042',
        tier: 'critical',
        cadenceDays: 90,
        authMethod: 'password_only',
        lastRotated: daysAgoIso(102),
        status: 'ok',
        notes: 'App push 2FA only — high priority rotation',
      },
      {
        id: 'demo-apple',
        name: 'Apple Account',
        url: 'https://account.apple.com',
        usernameHint: 'nicolas.primary@icloud.com',
        tier: 'critical',
        cadenceDays: 180,
        authMethod: 'passkey',
        lastRotated: daysAgoIso(45),
        status: 'ok',
        notes: 'Security keys enabled',
      },
      {
        id: 'demo-anz',
        name: 'ANZ Internet Banking',
        url: 'https://www.anz.com.au/personal/',
        usernameHint: 'crn-774120',
        tier: 'critical',
        cadenceDays: 180,
        authMethod: 'totp',
        lastRotated: daysAgoIso(169),
        status: 'ok',
        notes: 'Due within 2 weeks',
      },
      {
        id: 'demo-nab',
        name: 'NAB Internet Banking',
        url: 'https://ib.nab.com.au',
        usernameHint: 'nab-330192',
        tier: 'critical',
        cadenceDays: 180,
        authMethod: 'password_only',
        lastRotated: daysAgoIso(60),
        status: 'ok',
        notes: 'Mortgage offset account',
      },
      {
        id: 'demo-ing',
        name: 'ING Australia',
        url: 'https://www.ing.com.au/securebanking/',
        usernameHint: 'ing-612049',
        tier: 'critical',
        cadenceDays: 180,
        authMethod: 'password_only',
        lastRotated: daysAgoIso(195),
        status: 'ok',
        notes: 'Savings maximiser — overdue rotation',
      },
      {
        id: 'demo-macquarie',
        name: 'Macquarie Banking',
        url: 'https://online.macquarie.com.au',
        usernameHint: 'macq-2190',
        tier: 'critical',
        cadenceDays: 180,
        authMethod: 'passkey',
        lastRotated: daysAgoIso(32),
        status: 'ok',
        notes: 'Authenticator app + passkey',
      },
      {
        id: 'demo-amazon',
        name: 'Amazon AU',
        url: 'https://www.amazon.com.au',
        usernameHint: 'nicolas.shop@gmail.com',
        tier: 'critical',
        cadenceDays: 180,
        authMethod: 'passkey',
        lastRotated: daysAgoIso(88),
        status: 'ok',
        notes: 'Passkey enabled',
      },
      {
        id: 'demo-facebook',
        name: 'Facebook (Meta)',
        url: 'https://www.facebook.com',
        usernameHint: 'nicolas.social@gmail.com',
        tier: 'critical',
        cadenceDays: 180,
        authMethod: 'totp',
        lastRotated: daysAgoIso(174),
        status: 'ok',
        notes: 'Verify active sessions on rotation',
      },
      {
        id: 'demo-instagram',
        name: 'Instagram',
        url: 'https://www.instagram.com',
        usernameHint: 'nicolas.social@gmail.com',
        tier: 'critical',
        cadenceDays: 180,
        authMethod: 'totp',
        lastRotated: daysAgoIso(70),
        status: 'ok',
        notes: 'Linked to Meta Accounts Center',
      },
      {
        id: 'demo-github',
        name: 'GitHub',
        url: 'https://github.com/login',
        usernameHint: 'gunnhil25',
        tier: 'critical',
        cadenceDays: 180,
        authMethod: 'passkey',
        lastRotated: daysAgoIso(25),
        status: 'ok',
        notes: 'Passkey + hardware key + TOTP',
      },
      {
        id: 'demo-cloudflare',
        name: 'Cloudflare',
        url: 'https://dash.cloudflare.com/login',
        usernameHint: 'infra@homelab.local',
        tier: 'critical',
        cadenceDays: 180,
        authMethod: 'passkey',
        lastRotated: daysAgoIso(120),
        status: 'ok',
        notes: 'DNS registrar & tunnel zero-trust',
      },
      {
        id: 'demo-microsoft',
        name: 'Microsoft Account',
        url: 'https://login.live.com',
        usernameHint: 'nicolas.ms@outlook.com',
        tier: 'critical',
        cadenceDays: 180,
        authMethod: 'passkey',
        lastRotated: daysAgoIso(52),
        status: 'ok',
        notes: 'Passwordless sign-in active',
      },
      {
        id: 'demo-netflix',
        name: 'Netflix',
        url: 'https://www.netflix.com/login',
        usernameHint: 'media@example.com',
        tier: 'standard',
        cadenceDays: 365,
        authMethod: 'password_only',
        lastRotated: daysAgoIso(240),
        status: 'ok',
        notes: 'Candidate for long unique passphrase',
      },
      {
        id: 'demo-reddit',
        name: 'Reddit',
        url: 'https://www.reddit.com/login',
        usernameHint: 'u/homelab_nic',
        tier: 'standard',
        cadenceDays: 365,
        authMethod: 'totp',
        lastRotated: daysAgoIso(370),
        status: 'ok',
        notes: 'Annual rotation due',
      },
      {
        id: 'demo-ebay',
        name: 'eBay Australia',
        url: 'https://www.ebay.com.au',
        usernameHint: 'nicolas.shop@gmail.com',
        tier: 'event_driven',
        cadenceDays: null,
        authMethod: 'passkey',
        lastRotated: daysAgoIso(210),
        status: 'breach_flagged',
        notes: 'Flagged for immediate rotation drill',
      },
      {
        id: 'demo-legacy-forum',
        name: 'Old Tech Forum (2018)',
        url: 'https://forum.example.org/login',
        usernameHint: 'nic_old99',
        tier: 'event_driven',
        cadenceDays: null,
        authMethod: 'password_only',
        lastRotated: daysAgoIso(1420),
        status: 'to_delete',
        notes: 'Unused since 2021 — request GDPR/account deletion',
      },
    ];

    state.accounts = demoRaw.map(sanitizeAccount).filter(Boolean);
    state.filter = 'all';
    state.search = '';
    els.searchInput.value = '';
    persistAndRender();
    showToast(`Loaded ${state.accounts.length} demo accounts.`);
  }

  /* -------------------- Urgency & Sorting -------------------- */
  function getUrgencyScore(acc) {
    if (acc.status === 'to_delete') return 50000;
    if (acc.status === 'breach_flagged') return -100000;
    const remaining = getDaysRemaining(acc);
    if (remaining === null) return 20000 + daysSince(acc.lastRotated) * -0.01;
    const tierBoost = acc.tier === 'critical' ? 0 : 1000;
    return remaining + tierBoost;
  }

  function matchesFilter(acc, filterKey) {
    switch (filterKey) {
      case 'action_needed':
        return acc.status === 'overdue' || acc.status === 'due_soon' || acc.status === 'breach_flagged';
      case 'critical':
        return acc.tier === 'critical' && acc.status !== 'to_delete';
      case 'standard':
        return acc.tier === 'standard' && acc.status !== 'to_delete';
      case 'event_driven':
        return acc.tier === 'event_driven' && acc.status !== 'to_delete';
      case 'password_only':
        return acc.authMethod === 'password_only' && acc.status !== 'to_delete';
      case 'to_delete':
        return acc.status === 'to_delete';
      case 'all':
      default:
        return true;
    }
  }

  function getFilteredAndSortedAccounts() {
    const q = state.search.trim().toLowerCase();
    const filtered = state.accounts.filter((acc) => {
      if (!matchesFilter(acc, state.filter)) return false;
      if (!q) return true;
      return (
        acc.name.toLowerCase().includes(q) ||
        acc.domain.toLowerCase().includes(q) ||
        acc.usernameHint.toLowerCase().includes(q) ||
        acc.notes.toLowerCase().includes(q)
      );
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      switch (state.sort) {
        case 'lastRotatedAsc':
          return new Date(a.lastRotated).getTime() - new Date(b.lastRotated).getTime();
        case 'lastRotatedDesc':
          return new Date(b.lastRotated).getTime() - new Date(a.lastRotated).getTime();
        case 'name':
          return a.name.localeCompare(b.name);
        case 'auth': {
          const diff = AUTH_STRENGTH[a.authMethod] - AUTH_STRENGTH[b.authMethod];
          return diff !== 0 ? diff : a.name.localeCompare(b.name);
        }
        case 'urgency':
        default: {
          const diff = getUrgencyScore(a) - getUrgencyScore(b);
          return diff !== 0 ? diff : a.name.localeCompare(b.name);
        }
      }
    });

    return sorted;
  }

  /* -------------------- Rendering -------------------- */
  function renderAuthBadge(authMethod) {
    switch (authMethod) {
      case 'passkey':
        return '<span class="badge badge--emerald">Passkey</span>';
      case 'totp':
        return '<span class="badge badge--sky">TOTP 2FA</span>';
      case 'password_only':
        return '<span class="badge badge--amber">Password-Only</span>';
      default:
        return '<span class="badge badge--slate">Unknown</span>';
    }
  }

  function renderStatusBadge(acc) {
    if (acc.status === 'to_delete') {
      return '<span class="badge badge--violet">Marked to Delete</span>';
    }
    if (acc.status === 'breach_flagged') {
      return '<span class="badge badge--rose">Breach Flagged</span>';
    }
    if (acc.tier === 'event_driven' || !acc.cadenceDays) {
      return '<span class="badge badge--slate">Event-Driven</span>';
    }
    const rem = getDaysRemaining(acc);
    if (rem < 0) {
      return `<span class="badge badge--rose">Overdue by ${Math.abs(rem)}d</span>`;
    }
    if (rem <= DUE_SOON_DAYS) {
      return `<span class="badge badge--amber">Due in ${rem}d</span>`;
    }
    return `<span class="badge badge--emerald">OK · ${rem}d left</span>`;
  }

  function getTierPresetValue(acc) {
    if (acc.status === 'to_delete') return 'to_delete';
    if (acc.tier === 'critical') return acc.cadenceDays === 90 ? 'critical_90' : 'critical_180';
    if (acc.tier === 'standard') return 'standard_365';
    return 'event_driven';
  }

  function renderKPIs() {
    const accounts = state.accounts.map((a) => ({ ...a, status: computeAccountStatus(a) }));
    const total = accounts.length;

    const criticalCount = accounts.filter((a) => a.tier === 'critical' && a.status !== 'to_delete').length;
    const standardCount = accounts.filter((a) => a.tier === 'standard' && a.status !== 'to_delete').length;
    const eventCount = accounts.filter((a) => a.tier === 'event_driven' && a.status !== 'to_delete').length;

    const critOverdue = accounts.filter((a) => a.tier === 'critical' && a.status === 'overdue').length;
    const critDueSoon = accounts.filter((a) => a.tier === 'critical' && a.status === 'due_soon').length;
    const breachCount = accounts.filter((a) => a.status === 'breach_flagged').length;
    const toDeleteCount = accounts.filter((a) => a.status === 'to_delete').length;

    const active = accounts.filter((a) => a.status !== 'to_delete');
    const activeTotal = active.length;
    const passkeyCount = active.filter((a) => a.authMethod === 'passkey').length;
    const totpCount = active.filter((a) => a.authMethod === 'totp').length;
    const pwCount = active.filter((a) => a.authMethod === 'password_only' || a.authMethod === 'unknown').length;

    const pct = (n) => (activeTotal > 0 ? Math.round((n / activeTotal) * 100) : 0);
    const pPasskey = pct(passkeyCount);
    const pTotp = pct(totpCount);
    const pPw = activeTotal > 0 ? Math.max(0, 100 - pPasskey - pTotp) : 0;

    els.kpiTotal.textContent = String(total);
    els.kpiTotalSub.textContent = `${criticalCount} critical · ${standardCount} standard · ${eventCount} event`;

    els.kpiCriticalDue.textContent = String(critOverdue + critDueSoon);
    els.kpiCriticalDueSub.textContent = `${critOverdue} overdue · ${critDueSoon} due ≤${DUE_SOON_DAYS}d`;

    els.kpiBreach.textContent = String(breachCount);
    els.kpiToDelete.textContent = String(toDeleteCount);

    els.kpiAuthStats.innerHTML = `
      <span class="auth-stat auth-stat--passkey">${pPasskey}% Passkey</span>
      <span class="auth-stat auth-stat--totp">${pTotp}% TOTP</span>
      <span class="auth-stat auth-stat--pw">${pPw}% Pw-Only</span>
    `;
    els.authBarPasskey.style.width = `${pPasskey}%`;
    els.authBarTotp.style.width = `${pTotp}%`;
    els.authBarPw.style.width = `${pPw}%`;
  }

  function renderFocusQueue() {
    const urgent = state.accounts
      .filter((acc) => {
        if (acc.status === 'to_delete') return false;
        if (acc.status === 'breach_flagged') return true;
        return acc.tier === 'critical' && (acc.status === 'overdue' || acc.status === 'due_soon');
      })
      .sort((a, b) => getUrgencyScore(a) - getUrgencyScore(b));

    const top5 = urgent.slice(0, 5);
    els.focusCountPill.textContent = `${urgent.length} urgent`;
    els.focusCountPill.classList.toggle('has-urgent', urgent.length > 0);

    if (top5.length === 0) {
      els.focusQueue.innerHTML = `
        <div class="focus-clear">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
            <polyline points="22 4 12 14.01 9 11.01"/>
          </svg>
          <span>All clear! No critical accounts overdue or breach-flagged right now.</span>
        </div>
      `;
      return;
    }

    els.focusQueue.innerHTML = top5
      .map((acc) => {
        const isDanger = acc.status === 'breach_flagged' || acc.status === 'overdue';
        const cardClass = isDanger ? 'focus-card focus-card--danger' : 'focus-card focus-card--warn';
        const safeLaunch = isSafeWebUrl(acc.url)
          ? `<a href="${escapeHtml(acc.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">Launch</a>`
          : '';
        return `
          <article class="${cardClass}" data-id="${escapeHtml(acc.id)}">
            <div class="focus-card-top">
              <div style="min-width:0">
                <div class="focus-card-title" title="${escapeHtml(acc.name)}">${escapeHtml(acc.name)}</div>
                <div class="focus-card-domain">${escapeHtml(acc.domain || 'manual entry')}</div>
              </div>
              ${renderAuthBadge(acc.authMethod)}
            </div>
            <div class="focus-card-meta">
              ${renderStatusBadge(acc)}
              <span class="account-hint">${escapeHtml(maskUsernameHint(acc.usernameHint))}</span>
            </div>
            <div class="focus-card-actions">
              ${safeLaunch}
              <button type="button" class="btn btn-primary" data-action="rotate" data-id="${escapeHtml(acc.id)}">Mark Rotated</button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderFilterCounts() {
    const keys = ['all', 'action_needed', 'critical', 'standard', 'event_driven', 'password_only', 'to_delete'];
    for (const key of keys) {
      const count = state.accounts.filter((a) => matchesFilter(a, key)).length;
      const badge = els.filterPills.querySelector(`[data-count-for="${key}"]`);
      if (badge) badge.textContent = String(count);
    }

    els.filterPills.querySelectorAll('.filter-pill').forEach((btn) => {
      const active = btn.dataset.filter === state.filter;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  function renderTable() {
    const rows = getFilteredAndSortedAccounts();
    const total = state.accounts.length;

    els.resultsSummary.textContent =
      total === 0
        ? 'No accounts in local storage'
        : `Showing ${rows.length} of ${total} account${total === 1 ? '' : 's'}`;
    els.clearAllBtn.classList.toggle('hidden', total === 0);

    if (rows.length === 0) {
      els.tableWrap.classList.add('hidden');
      els.emptyState.classList.remove('hidden');

      if (total === 0) {
        els.emptyTitle.textContent = 'No accounts tracked yet';
        els.emptyDesc.textContent =
          'Import an unencrypted Bitwarden JSON vault export (secrets are discarded immediately in memory), add an account manually, or load the demo dataset.';
        els.emptyImportBtn.classList.remove('hidden');
        els.emptyDemoBtn.classList.remove('hidden');
        els.emptyResetFiltersBtn.classList.add('hidden');
      } else {
        els.emptyTitle.textContent = 'No matching accounts';
        els.emptyDesc.textContent = 'Try clearing your search query or switching filter tabs.';
        els.emptyImportBtn.classList.add('hidden');
        els.emptyDemoBtn.classList.add('hidden');
        els.emptyResetFiltersBtn.classList.remove('hidden');
      }
      els.accountsTbody.innerHTML = '';
      return;
    }

    els.tableWrap.classList.remove('hidden');
    els.emptyState.classList.add('hidden');

    els.accountsTbody.innerHTML = rows
      .map((acc) => {
        const tierPreset = getTierPresetValue(acc);
        const daysAgo = daysSince(acc.lastRotated);
        const rowClass =
          acc.status === 'breach_flagged'
            ? 'row--breach'
            : acc.status === 'to_delete'
              ? 'row--delete'
              : '';
        const launchHtml = isSafeWebUrl(acc.url)
          ? `<a href="${escapeHtml(acc.url)}" target="_blank" rel="noopener noreferrer" class="icon-btn" title="Open login URL in new tab" aria-label="Launch ${escapeHtml(acc.name)}">
               <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                 <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                 <polyline points="15 3 21 3 21 9"/>
                 <line x1="10" y1="14" x2="21" y2="3"/>
               </svg>
             </a>`
          : '';

        return `
          <tr class="${rowClass}" data-id="${escapeHtml(acc.id)}">
            <td>
              <div class="account-cell">
                <div class="account-name-row">${escapeHtml(acc.name)}</div>
                <div class="account-domain">${escapeHtml(acc.domain || '—')}</div>
                <div class="account-hint">${escapeHtml(maskUsernameHint(acc.usernameHint))}</div>
                ${acc.notes ? `<div class="account-note" title="${escapeHtml(acc.notes)}">${escapeHtml(acc.notes)}</div>` : ''}
              </div>
            </td>
            <td data-label="Tier / Cadence">
              <select class="inline-tier-select" data-action="tier" data-id="${escapeHtml(acc.id)}" aria-label="Tier and cadence for ${escapeHtml(acc.name)}">
                <option value="critical_90" ${tierPreset === 'critical_90' ? 'selected' : ''}>Critical (90d)</option>
                <option value="critical_180" ${tierPreset === 'critical_180' ? 'selected' : ''}>Critical (180d)</option>
                <option value="standard_365" ${tierPreset === 'standard_365' ? 'selected' : ''}>Standard (365d)</option>
                <option value="event_driven" ${tierPreset === 'event_driven' ? 'selected' : ''}>Event-Driven</option>
                <option value="to_delete" ${tierPreset === 'to_delete' ? 'selected' : ''}>Mark to Delete</option>
              </select>
            </td>
            <td data-label="Auth Method">${renderAuthBadge(acc.authMethod)}</td>
            <td data-label="Last Rotated" class="date-cell">
              ${escapeHtml(toDateInputValue(acc.lastRotated))}
              <span class="date-sub">${daysAgo === 0 ? 'today' : `${daysAgo}d ago`}</span>
            </td>
            <td data-label="Status / Due">${renderStatusBadge(acc)}</td>
            <td class="col-actions">
              <div class="row-actions">
                ${launchHtml}
                <button type="button" class="icon-btn icon-btn--ok" data-action="rotate" data-id="${escapeHtml(acc.id)}" title="Mark Rotated Today" aria-label="Mark ${escapeHtml(acc.name)} rotated today">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                </button>
                <button type="button" class="icon-btn icon-btn--breach ${acc.status === 'breach_flagged' ? 'is-active' : ''}" data-action="breach" data-id="${escapeHtml(acc.id)}" title="${acc.status === 'breach_flagged' ? 'Clear breach flag' : 'Flag breach'}" aria-label="Toggle breach flag for ${escapeHtml(acc.name)}">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                    <line x1="12" y1="9" x2="12" y2="13"/>
                    <line x1="12" y1="17" x2="12.01" y2="17"/>
                  </svg>
                </button>
                <button type="button" class="icon-btn" data-action="edit" data-id="${escapeHtml(acc.id)}" title="Edit account details" aria-label="Edit ${escapeHtml(acc.name)}">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 20h9"/>
                    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"/>
                  </svg>
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderPrivacyButton() {
    els.privacyToggleBtn.setAttribute('aria-pressed', state.privacyMode ? 'true' : 'false');
    els.privacyToggleLabel.textContent = state.privacyMode ? 'Privacy: On' : 'Privacy: Off';
    els.privacyIconOpen.classList.toggle('hidden', state.privacyMode);
    els.privacyIconClosed.classList.toggle('hidden', !state.privacyMode);
  }

  function renderAll() {
    state.accounts = state.accounts.map((acc) => ({
      ...acc,
      status: computeAccountStatus(acc),
    }));
    renderPrivacyButton();
    renderKPIs();
    renderFocusQueue();
    renderFilterCounts();
    renderTable();
  }

  function persistAndRender() {
    state.accounts = state.accounts.map(sanitizeAccount).filter(Boolean);
    StorageAdapter.saveAccounts(state.accounts);
    renderAll();
  }

  /* -------------------- Account Actions -------------------- */
  function markRotatedToday(id) {
    const idx = state.accounts.findIndex((a) => a.id === id);
    if (idx === -1) return;
    const target = state.accounts[idx];
    const nextStatus = target.status === 'to_delete' ? 'to_delete' : 'ok';
    state.accounts[idx] = sanitizeAccount({
      ...target,
      lastRotated: new Date().toISOString(),
      status: nextStatus,
    });
    persistAndRender();
    showToast(`Marked "${target.name}" as rotated today.`);
  }

  function toggleBreachFlag(id) {
    const idx = state.accounts.findIndex((a) => a.id === id);
    if (idx === -1) return;
    const target = state.accounts[idx];
    const flagging = target.status !== 'breach_flagged';
    state.accounts[idx] = sanitizeAccount({
      ...target,
      status: flagging ? 'breach_flagged' : 'ok',
    });
    persistAndRender();
    showToast(
      flagging ? `Breach flagged on "${target.name}" — moved to urgent queue.` : `Cleared breach flag on "${target.name}".`,
      flagging ? 'warn' : 'ok'
    );
  }

  function updateTierPreset(id, preset) {
    const idx = state.accounts.findIndex((a) => a.id === id);
    if (idx === -1) return;
    const target = state.accounts[idx];
    const patch = { ...target };

    switch (preset) {
      case 'critical_90':
        patch.tier = 'critical';
        patch.cadenceDays = 90;
        if (patch.status === 'to_delete') patch.status = 'ok';
        break;
      case 'critical_180':
        patch.tier = 'critical';
        patch.cadenceDays = 180;
        if (patch.status === 'to_delete') patch.status = 'ok';
        break;
      case 'standard_365':
        patch.tier = 'standard';
        patch.cadenceDays = 365;
        if (patch.status === 'to_delete') patch.status = 'ok';
        break;
      case 'event_driven':
        patch.tier = 'event_driven';
        patch.cadenceDays = null;
        if (patch.status === 'to_delete') patch.status = 'ok';
        break;
      case 'to_delete':
        patch.status = 'to_delete';
        break;
    }

    state.accounts[idx] = sanitizeAccount(patch);
    persistAndRender();
  }

  /* -------------------- Modal Logic -------------------- */
  function syncModalCadenceInput() {
    const tier = els.fieldTier.value;
    if (tier === 'event_driven') {
      els.fieldCadence.value = '';
      els.fieldCadence.disabled = true;
      els.fieldCadence.placeholder = 'No timer (event-driven)';
    } else {
      els.fieldCadence.disabled = false;
      if (!els.fieldCadence.value) {
        els.fieldCadence.value = tier === 'critical' ? '180' : '365';
      }
      els.fieldCadence.placeholder = tier === 'critical' ? '180' : '365';
    }
  }

  function openAccountModal(accountId = null) {
    const existing = accountId ? state.accounts.find((a) => a.id === accountId) : null;

    if (existing) {
      els.modalTitle.textContent = `Edit Account — ${existing.name}`;
      els.fieldId.value = existing.id;
      els.fieldName.value = existing.name;
      els.fieldUrl.value = existing.url || existing.domain || '';
      els.fieldUsernameHint.value = existing.usernameHint || '';
      els.fieldAuthMethod.value = existing.authMethod;
      els.fieldTier.value = existing.tier;
      els.fieldCadence.value = existing.cadenceDays ? String(existing.cadenceDays) : '';
      els.fieldLastRotated.value = toDateInputValue(existing.lastRotated);
      els.fieldBreachFlagged.checked = existing.status === 'breach_flagged';
      els.fieldToDelete.checked = existing.status === 'to_delete';
      els.fieldNotes.value = existing.notes || '';
      els.deleteAccountBtn.classList.remove('hidden');
    } else {
      els.modalTitle.textContent = 'Add Account';
      els.fieldId.value = '';
      els.fieldName.value = '';
      els.fieldUrl.value = '';
      els.fieldUsernameHint.value = '';
      els.fieldAuthMethod.value = 'password_only';
      els.fieldTier.value = 'critical';
      els.fieldCadence.value = '180';
      els.fieldLastRotated.value = toDateInputValue(new Date().toISOString());
      els.fieldBreachFlagged.checked = false;
      els.fieldToDelete.checked = false;
      els.fieldNotes.value = '';
      els.deleteAccountBtn.classList.add('hidden');
    }

    syncModalCadenceInput();
    els.accountModal.showModal();
    els.fieldName.focus();
  }

  function closeAccountModal() {
    if (els.accountModal.open) els.accountModal.close();
  }

  function handleSaveAccount(e) {
    e.preventDefault();
    const id = els.fieldId.value.trim() || generateId();
    const tier = els.fieldTier.value;
    const cadenceRaw = Number(els.fieldCadence.value);
    const cadenceDays =
      tier === 'event_driven'
        ? null
        : Number.isFinite(cadenceRaw) && cadenceRaw > 0
          ? Math.round(cadenceRaw)
          : tier === 'critical'
            ? 180
            : 365;

    let status = 'ok';
    if (els.fieldToDelete.checked) {
      status = 'to_delete';
    } else if (els.fieldBreachFlagged.checked) {
      status = 'breach_flagged';
    }

    const uriInfo = parseUriInfo(els.fieldUrl.value);
    const dateVal = els.fieldLastRotated.value
      ? new Date(`${els.fieldLastRotated.value}T12:00:00`).toISOString()
      : new Date().toISOString();

    const next = sanitizeAccount({
      id,
      name: els.fieldName.value.trim(),
      domain: uriInfo.domain,
      url: uriInfo.url,
      usernameHint: els.fieldUsernameHint.value.trim(),
      tier,
      cadenceDays,
      authMethod: els.fieldAuthMethod.value,
      lastRotated: dateVal,
      status,
      notes: els.fieldNotes.value.trim(),
    });

    const existingIdx = state.accounts.findIndex((a) => a.id === id);
    if (existingIdx >= 0) {
      state.accounts[existingIdx] = next;
      showToast(`Updated "${next.name}".`);
    } else {
      state.accounts.unshift(next);
      showToast(`Added "${next.name}".`);
    }

    closeAccountModal();
    persistAndRender();
  }

  /* -------------------- Event Listeners -------------------- */
  function bindEvents() {
    els.privacyToggleBtn.addEventListener('click', () => {
      state.privacyMode = !state.privacyMode;
      StorageAdapter.savePrefs({ privacyMode: state.privacyMode });
      renderPrivacyButton();
      renderFocusQueue();
      renderTable();
    });

    const triggerBwPicker = () => {
      els.bwFileInput.value = '';
      els.bwFileInput.click();
    };
    els.importBwBtn.addEventListener('click', triggerBwPicker);
    els.emptyImportBtn.addEventListener('click', triggerBwPicker);

    els.bwFileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => importBitwardenJson(String(reader.result || ''));
      reader.onerror = () => showToast('Failed to read selected file.', 'error');
      reader.readAsText(file);
    });

    els.restoreBackupBtn.addEventListener('click', () => {
      els.backupFileInput.value = '';
      els.backupFileInput.click();
    });

    els.backupFileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => restoreBackup(String(reader.result || ''));
      reader.onerror = () => showToast('Failed to read backup file.', 'error');
      reader.readAsText(file);
    });

    els.exportBackupBtn.addEventListener('click', exportBackup);
    els.addAccountBtn.addEventListener('click', () => openAccountModal(null));
    els.loadDemoBtn.addEventListener('click', loadDemoDataset);
    els.emptyDemoBtn.addEventListener('click', loadDemoDataset);

    els.kpiDeleteCard.addEventListener('click', () => {
      state.filter = 'to_delete';
      renderFilterCounts();
      renderTable();
    });

    els.searchInput.addEventListener('input', (e) => {
      state.search = e.target.value;
      renderTable();
    });

    els.sortSelect.addEventListener('change', (e) => {
      state.sort = e.target.value;
      renderTable();
    });

    els.filterPills.addEventListener('click', (e) => {
      const pill = e.target.closest('.filter-pill');
      if (!pill) return;
      state.filter = pill.dataset.filter || 'all';
      renderFilterCounts();
      renderTable();
    });

    els.emptyResetFiltersBtn.addEventListener('click', () => {
      state.filter = 'all';
      state.search = '';
      els.searchInput.value = '';
      renderFilterCounts();
      renderTable();
    });

    els.clearAllBtn.addEventListener('click', () => {
      if (!confirm('Remove all tracked metadata from localStorage? This cannot be undone unless you exported a backup.')) {
        return;
      }
      state.accounts = [];
      persistAndRender();
      showToast('Cleared all local tracker data.', 'warn');
    });

    // Event delegation for Focus Queue & Accounts Table
    const handleActionClick = (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn || btn.tagName === 'SELECT') return;
      const { action, id } = btn.dataset;
      if (!id) return;
      if (action === 'rotate') markRotatedToday(id);
      else if (action === 'breach') toggleBreachFlag(id);
      else if (action === 'edit') openAccountModal(id);
    };

    els.focusQueue.addEventListener('click', handleActionClick);
    els.accountsTbody.addEventListener('click', handleActionClick);
    els.accountsTbody.addEventListener('change', (e) => {
      const select = e.target.closest('select[data-action="tier"]');
      if (!select) return;
      updateTierPreset(select.dataset.id, select.value);
    });

    // Modal controls
    els.fieldTier.addEventListener('change', syncModalCadenceInput);
    els.fieldToDelete.addEventListener('change', () => {
      if (els.fieldToDelete.checked) els.fieldBreachFlagged.checked = false;
    });
    els.fieldBreachFlagged.addEventListener('change', () => {
      if (els.fieldBreachFlagged.checked) els.fieldToDelete.checked = false;
    });

    els.accountForm.addEventListener('submit', handleSaveAccount);
    els.closeModalBtn.addEventListener('click', closeAccountModal);
    els.cancelModalBtn.addEventListener('click', closeAccountModal);

    els.deleteAccountBtn.addEventListener('click', () => {
      const id = els.fieldId.value;
      if (!id) return;
      const target = state.accounts.find((a) => a.id === id);
      state.accounts = state.accounts.filter((a) => a.id !== id);
      closeAccountModal();
      persistAndRender();
      showToast(`Removed "${target?.name || 'account'}" from tracker.`);
    });

    // Light-dismiss modal on backdrop click
    els.accountModal.addEventListener('click', (e) => {
      if (e.target === els.accountModal) closeAccountModal();
    });

    // Keyboard shortcuts: '/' focuses search, 'Escape' clears search when focused
    document.addEventListener('keydown', (e) => {
      if (els.accountModal.open) return;
      const tag = document.activeElement?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (e.key === '/' && !isTyping) {
        e.preventDefault();
        els.searchInput.focus();
      } else if (e.key === 'Escape' && document.activeElement === els.searchInput && els.searchInput.value) {
        state.search = '';
        els.searchInput.value = '';
        renderTable();
      }
    });
  }

  /* -------------------- Bootstrap -------------------- */
  function init() {
    const prefs = StorageAdapter.loadPrefs();
    state.privacyMode = prefs.privacyMode;
    state.accounts = StorageAdapter.loadAccounts();
    bindEvents();
    renderAll();
  }

  init();
})();
