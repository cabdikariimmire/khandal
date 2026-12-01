// API Helper for Khandal Multi-Tenant System

export const getToken = () => localStorage.getItem('khandal_token');

export const getOfflineAuthUsers = () => {
  try {
    const raw = localStorage.getItem('khandal_offline_users');
    return raw ? JSON.parse(raw) : {};
  } catch (_) {
    return {};
  }
};

export const setAuthData = (token, user, qandal) => {
  localStorage.setItem('khandal_token', token);
  localStorage.setItem('khandal_user', JSON.stringify(user));
  if (qandal) {
    localStorage.setItem('khandal_qandal', JSON.stringify(qandal));
  } else {
    localStorage.removeItem('khandal_qandal');
  }
  // Store offline credential cache for offline login
  if (user?.username) {
    const cachedUsers = getOfflineAuthUsers();
    cachedUsers[user.username.toLowerCase()] = {
      user,
      qandal,
      token,
      cachedAt: Date.now(),
    };
    localStorage.setItem('khandal_offline_users', JSON.stringify(cachedUsers));
  }
  const color = user?.themeColor || 'blue';
  applyThemeColor(color);
};

export const clearAuthData = () => {
  localStorage.removeItem('khandal_token');
  localStorage.removeItem('khandal_user');
  localStorage.removeItem('khandal_qandal');
  localStorage.removeItem('khandal_theme_color');
  applyThemeColor('blue');
};

export const getUser = () => {
  try {
    const user = localStorage.getItem('khandal_user');
    if (!user || user === 'undefined' || user === 'null') return null;
    return JSON.parse(user);
  } catch (err) {
    console.error('Error parsing khandal_user from localStorage:', err);
    localStorage.removeItem('khandal_user');
    return null;
  }
};

export const getQandal = () => {
  try {
    const qandal = localStorage.getItem('khandal_qandal');
    if (!qandal || qandal === 'undefined' || qandal === 'null') return null;
    return JSON.parse(qandal);
  } catch (err) {
    console.error('Error parsing khandal_qandal from localStorage:', err);
    localStorage.removeItem('khandal_qandal');
    return null;
  }
};

export const apiFetch = async (endpoint, options = {}) => {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(endpoint, {
    ...options,
    headers,
  });

  // Some proxy/server failures return an empty body or HTML instead of JSON.
  // Parse defensively so login and other requests show the real error instead
  // of exposing `Unexpected end of JSON input`.
  const rawBody = await response.text();
  let data = {};
  if (rawBody.trim()) {
    try {
      data = JSON.parse(rawBody);
    } catch {
      data = { message: `Server-ku wuxuu soo celiyey jawaab aan sax ahayn (${response.status}).` };
    }
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      if (data.message && data.message.includes('xannibay')) {
        // User or Qandal suspended
        alert(data.message);
        clearAuthData();
        window.location.reload();
      }
    }
    throw new Error(data.message || `Request-ku wuu fashilmay (${response.status}).`);
  }

  if (!rawBody.trim()) {
    throw new Error('Server-ku jawaab madhan ayuu soo celiyey. Hubi in backend-ku shaqaynayo.');
  }

  return data;
};

export const THEME_PALETTES = {
  blue: {
    key: 'blue',
    name: 'Royal Blue (Default)',
    primary: '#2563eb',
    primaryHover: '#1d4ed8',
    primaryLight: '#eff6ff',
    primaryBorder: '#bfdbfe',
    sidebarBg: '#09101f',
    sidebarCard: '#131e36',
    sidebarActive: '#2563eb',
    bannerBg: 'linear-gradient(135deg, #09142b 0%, #152952 50%, #081124 100%)',
    glow: 'rgba(37, 99, 235, 0.28)',
    badgeColor: '#2563eb',
  },
  amber: {
    key: 'amber',
    name: 'Amber Bronze (Cawiye Style)',
    primary: '#ea580c',
    primaryHover: '#c2410c',
    primaryLight: '#fff7ed',
    primaryBorder: '#fed7aa',
    sidebarBg: '#241006',
    sidebarCard: '#381c0c',
    sidebarActive: '#ea580c',
    bannerBg: 'linear-gradient(135deg, #2b1306 0%, #461f08 50%, #1f0d04 100%)',
    glow: 'rgba(234, 88, 12, 0.3)',
    badgeColor: '#ea580c',
  },
  emerald: {
    key: 'emerald',
    name: 'Emerald Green',
    primary: '#059669',
    primaryHover: '#047857',
    primaryLight: '#ecfdf5',
    primaryBorder: '#a7f3d0',
    sidebarBg: '#041611',
    sidebarCard: '#0d2820',
    sidebarActive: '#059669',
    bannerBg: 'linear-gradient(135deg, #031e17 0%, #064e3b 50%, #021a14 100%)',
    glow: 'rgba(5, 150, 105, 0.28)',
    badgeColor: '#059669',
  },
  violet: {
    key: 'violet',
    name: 'Imperial Violet',
    primary: '#7c3aed',
    primaryHover: '#6d28d9',
    primaryLight: '#f5f3ff',
    primaryBorder: '#ddd6fe',
    sidebarBg: '#130926',
    sidebarCard: '#241344',
    sidebarActive: '#7c3aed',
    bannerBg: 'linear-gradient(135deg, #1b0c36 0%, #4c1d95 50%, #180930 100%)',
    glow: 'rgba(124, 58, 237, 0.28)',
    badgeColor: '#7c3aed',
  },
  rose: {
    key: 'rose',
    name: 'Ruby Crimson',
    primary: '#e11d48',
    primaryHover: '#be123c',
    primaryLight: '#fff1f2',
    primaryBorder: '#fecdd3',
    sidebarBg: '#200810',
    sidebarCard: '#38131f',
    sidebarActive: '#e11d48',
    bannerBg: 'linear-gradient(135deg, #290812 0%, #881337 50%, #1f070e 100%)',
    glow: 'rgba(225, 29, 72, 0.28)',
    badgeColor: '#e11d48',
  },
  teal: {
    key: 'teal',
    name: 'Nordic Teal',
    primary: '#0d9488',
    primaryHover: '#0f766e',
    primaryLight: '#f0fdfa',
    primaryBorder: '#99f6e4',
    sidebarBg: '#041718',
    sidebarCard: '#0b2b2d',
    sidebarActive: '#0d9488',
    bannerBg: 'linear-gradient(135deg, #042426 0%, #134e4a 50%, #031f21 100%)',
    glow: 'rgba(13, 148, 136, 0.28)',
    badgeColor: '#0d9488',
  },
  indigo: {
    key: 'indigo',
    name: 'Deep Indigo',
    primary: '#4f46e5',
    primaryHover: '#4338ca',
    primaryLight: '#eef2ff',
    primaryBorder: '#c7d2fe',
    sidebarBg: '#0a0d24',
    sidebarCard: '#151b44',
    sidebarActive: '#4f46e5',
    bannerBg: 'linear-gradient(135deg, #0e123b 0%, #312e81 50%, #0b0e2e 100%)',
    glow: 'rgba(79, 70, 229, 0.28)',
    badgeColor: '#4f46e5',
  },
  slate: {
    key: 'slate',
    name: 'Charcoal Dark',
    primary: '#334155',
    primaryHover: '#1e293b',
    primaryLight: '#f8fafc',
    primaryBorder: '#cbd5e1',
    sidebarBg: '#0f172a',
    sidebarCard: '#1e293b',
    sidebarActive: '#334155',
    bannerBg: 'linear-gradient(135deg, #0f172a 0%, #334155 50%, #0b1120 100%)',
    glow: 'rgba(51, 65, 85, 0.28)',
    badgeColor: '#334155',
  },
};

export const applyThemeColor = (colorKey = 'blue') => {
  const palette = THEME_PALETTES[colorKey] || THEME_PALETTES.blue;
  const root = document.documentElement;
  root.style.setProperty('--primary', palette.primary);
  root.style.setProperty('--primary-hover', palette.primaryHover);
  root.style.setProperty('--primary-light', palette.primaryLight);
  root.style.setProperty('--primary-border', palette.primaryBorder);
  root.style.setProperty('--bg-sidebar', palette.sidebarBg);
  root.style.setProperty('--bg-sidebar-card', palette.sidebarCard);
  root.style.setProperty('--bg-sidebar-active', palette.sidebarActive);
  root.style.setProperty('--hero-banner-bg', palette.bannerBg);
  root.style.setProperty('--primary-glow', palette.glow);
  localStorage.setItem('khandal_theme_color', palette.key);
};

export const updateUserProfile = async (payload) => {
  const data = await apiFetch('/api/auth/profile', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  if (data.success && data.user) {
    const existing = getUser() || {};
    const updated = { ...existing, ...data.user };
    localStorage.setItem('khandal_user', JSON.stringify(updated));
    if (data.user.themeColor) {
      applyThemeColor(data.user.themeColor);
    }
    if (data.qandal) {
      localStorage.setItem('khandal_qandal', JSON.stringify(data.qandal));
    }
  }
  return data;
};

