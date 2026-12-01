import React, { useState, useEffect } from 'react';
import {
  Building2,
  Users,
  Plus,
  Shield,
  CheckCircle2,
  XCircle,
  Sliders,
  Power,
  X,
  Search,
  Check,
  Building,
  Settings,
  Palette,
  ChevronDown,
  User as UserIcon,
  ClipboardList,
  Download,
  Trash2,
  AlertTriangle,
  Database,
} from 'lucide-react';
import { apiFetch, getToken, THEME_PALETTES, applyThemeColor } from '../api';
import SettingsView from '../components/SettingsView';
import AuditLogsView from '../components/AuditLogsView';
import TopHeader from '../components/TopHeader';
import { useLanguage } from '../utils/i18n';

const AVAILABLE_MODULES = [
  { key: 'inventory', label: 'Alaabta & Stock-ga (Products & Inventory)', desc: 'Maamulka bakhaarka, alaabta dhismaha, iyo tirada stock-ga' },
  { key: 'sales', label: 'Iibka & Invoices (Sales & Billing)', desc: 'Point of sale, rasiidhyada, iyo xisaabinta iibka tooska ah' },
  { key: 'debts', label: 'Deymaha & Bixinta (Debts & Credit)', desc: 'Diiwaanka deynta macaamiisha iyo suppliers-ka' },
  { key: 'customers', label: 'Macaamiisha (Customers)', desc: 'Diiwaanka xiriirka macaamiisha qandalka' },
  { key: 'suppliers', label: 'Alaab-qeybiyeyaasha (Suppliers)', desc: 'Shirkadaha alaabta laga keensado' },
  { key: 'expenses', label: 'Kharashaadka (Expenses)', desc: 'Kharashaadka maalinlaha ah sida kirada, shidaalka, mushaarka' },
  { key: 'reports', label: 'Warbixinnada (Reports)', desc: 'Xisaabaadka dakhliga, macaashka, iyo warbixinnada qandalka' },
  { key: 'users', label: 'Maamulka Shaqaalaha (Staff Management)', desc: 'Awood u siinta Admin-ka qandalka inuu shaqaale abuuro' },
];

export default function SuperAdminDashboard({
  user,
  navTargetTab,
  onClearNavTargetTab,
  onUserUpdated,
  onLogout,
  onOpenSettings,
  mobileMenuOpen,
  setMobileMenuOpen,
}) {
  const { lang, setLang, t } = useLanguage();
  const [activeTab, setActiveTab] = useState('qandals');

  useEffect(() => {
    if (navTargetTab) {
      setActiveTab(navTargetTab);
      if (onClearNavTargetTab) onClearNavTargetTab();
    }
  }, [navTargetTab]);
  const [qandals, setQandals] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [successMsg, setSuccessMsg] = useState('');

  // Modals state
  const [showAddQandal, setShowAddQandal] = useState(false);
  const [showModulesModal, setShowModulesModal] = useState(null);
  const [showColorModal, setShowColorModal] = useState(null);
  const [resetPasswordModal, setResetPasswordModal] = useState(null);
  const [resetPassword, setResetPassword] = useState('');
  const [resettingPassword, setResettingPassword] = useState(false);
  const [showAddUser, setShowAddUser] = useState(false);
  const [downloadingQandalId, setDownloadingQandalId] = useState(null);
  const [deleteQandalModal, setDeleteQandalModal] = useState(null);
  const [deleteBackupDownloaded, setDeleteBackupDownloaded] = useState(false);
  const [deleteConfirmCode, setDeleteConfirmCode] = useState('');
  const [deletingQandal, setDeletingQandal] = useState(false);

  // New Qandal Form
  const [newQandal, setNewQandal] = useState({
    name: '',
    code: '',
    ownerName: '',
    phone: '',
    address: '',
    adminFullName: '',
    adminUsername: '',
    adminPassword: '',
    themeColor: 'blue',
    modules: AVAILABLE_MODULES.map((m) => m.key),
  });

  // New User Form
  const [newUser, setNewUser] = useState({
    fullName: '',
    username: '',
    password: '',
    role: 'qandal_admin',
    qandalId: '',
    phone: '',
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const qRes = await apiFetch('/api/superadmin/qandals');
      if (qRes.success) setQandals(qRes.data);

      const uRes = await apiFetch('/api/superadmin/users');
      if (uRes.success) setUsersList(uRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    applyThemeColor('blue');
    fetchData();
  }, []);

  const showNotification = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  // Toggle Qandal status
  const handleToggleQandalStatus = async (qandal) => {
    const nextStatus = qandal.status === 'active' ? 'suspended' : 'active';
    const confirmAction = window.confirm(
      `Ma hubtaa inaad rabto inaad ${nextStatus === 'suspended' ? 'xannibto' : 'dib u hawlgeliso'} qandalka '${qandal.name}'?`
    );
    if (!confirmAction) return;

    try {
      const res = await apiFetch(`/api/superadmin/qandals/${qandal._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.success) {
        showNotification(res.message);
        fetchData();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  // Toggle User status
  const handleToggleUserStatus = async (user) => {
    const nextStatus = user.status === 'active' ? 'suspended' : 'active';
    const confirmAction = window.confirm(
      `Ma hubtaa inaad rabto inaad ${nextStatus === 'suspended' ? 'xannibto' : 'dib u hawlgeliso'} user-ka '${user.fullName}'?`
    );
    if (!confirmAction) return;

    try {
      const res = await apiFetch(`/api/superadmin/users/${user._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.success) {
        showNotification(res.message);
        fetchData();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  // Save Modules
  const handleSaveModules = async () => {
    if (!showModulesModal) return;
    try {
      const res = await apiFetch(`/api/superadmin/qandals/${showModulesModal._id}/modules`, {
        method: 'PATCH',
        body: JSON.stringify({ modules: showModulesModal.modules }),
      });
      if (res.success) {
        showNotification(res.message);
        setShowModulesModal(null);
        fetchData();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  // Create Qandal
  const handleCreateQandalSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/superadmin/qandals', {
        method: 'POST',
        body: JSON.stringify(newQandal),
      });
      if (res.success) {
        showNotification(res.message);
        setShowAddQandal(false);
        setNewQandal({
          name: '',
          code: '',
          ownerName: '',
          phone: '',
          address: '',
          adminFullName: '',
          adminUsername: '',
          adminPassword: '',
          themeColor: 'blue',
          modules: AVAILABLE_MODULES.map((m) => m.key),
        });
        fetchData();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  // Update Qandal Theme Color
  const handleSaveQandalColor = async (qandalId, themeColor) => {
    try {
      const res = await apiFetch(`/api/superadmin/qandals/${qandalId}`, {
        method: 'PUT',
        body: JSON.stringify({ themeColor }),
      });
      if (res.success) {
        showNotification(res.message || 'Midabka qandalka si guul leh ayaa loo cusbooneysiiyey.');
        setShowColorModal(null);
        fetchData();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const handleResetQandalPassword = async (e) => {
    e.preventDefault();
    if (!resetPasswordModal || resetPassword.length < 6) {
      alert('Password-ka cusub waa inuu ugu yaraan 6 xaraf noqdaa.');
      return;
    }

    setResettingPassword(true);
    try {
      const res = await apiFetch(`/api/superadmin/qandals/${resetPasswordModal._id}/admin-password`, {
        method: 'PATCH',
        body: JSON.stringify({ newPassword: resetPassword }),
      });
      if (res.success) {
        showNotification(`${res.message} Username: ${res.data?.username || 'Admin'}`);
        setResetPasswordModal(null);
        setResetPassword('');
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setResettingPassword(false);
    }
  };

  // Download full database JSON backup for a specific Qandal
  const handleDownloadQandalDatabase = async (qandal) => {
    if (!qandal?._id) return false;
    setDownloadingQandalId(qandal._id);
    try {
      const token = getToken();
      const response = await fetch(`/api/superadmin/qandals/${qandal._id}/export`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.message || 'Soo dejinta database-ku way fashilantay.');
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `khandal-${qandal.code || 'qandal'}-backup-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showNotification(`Database-ka '${qandal.name}' si guul leh ayaa loo soo dejiyay!`);
      return true;
    } catch (err) {
      alert(err.message);
      return false;
    } finally {
      setDownloadingQandalId(null);
    }
  };

  const openDeleteQandalModal = (qandal) => {
    setDeleteQandalModal(qandal);
    setDeleteBackupDownloaded(false);
    setDeleteConfirmCode('');
  };

  const handleConfirmDeleteQandal = async (e) => {
    e.preventDefault();
    if (!deleteQandalModal) return;
    if (!deleteBackupDownloaded) {
      alert('Fadlan marka hore soo deji (Download) database-ka dukaanka ka hor intaadan tirtirin!');
      return;
    }
    if (deleteConfirmCode.trim().toLowerCase() !== String(deleteQandalModal.code || '').toLowerCase()) {
      alert(`Fadlan ku qor koodhka saxda ah ee dukaanka (${deleteQandalModal.code}) si aad u xaqiijiso tirtirista.`);
      return;
    }

    setDeletingQandal(true);
    try {
      const res = await apiFetch(`/api/superadmin/qandals/${deleteQandalModal._id}`, {
        method: 'DELETE',
      });
      if (res.success) {
        showNotification(res.message);
        setDeleteQandalModal(null);
        setDeleteBackupDownloaded(false);
        setDeleteConfirmCode('');
        fetchData();
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setDeletingQandal(false);
    }
  };

  // Create User
  const handleCreateUserSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/superadmin/users', {
        method: 'POST',
        body: JSON.stringify(newUser),
      });
      if (res.success) {
        showNotification(res.message);
        setShowAddUser(false);
        setNewUser({
          fullName: '',
          username: '',
          password: '',
          role: 'qandal_admin',
          qandalId: '',
          phone: '',
        });
        fetchData();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const filteredQandals = qandals.filter(
    (q) =>
      q.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      q.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activeQandalsCount = qandals.filter((q) => q.status === 'active').length;
  const suspendedQandalsCount = qandals.filter((q) => q.status === 'suspended').length;

  return (
    <div className="dashboard-layout superadmin-shell">
      {/* Backdrop for mobile drawer */}
      {mobileMenuOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileMenuOpen && setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar - Qandal Super Admin Style */}
      <aside className={`sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        {/* Brand header */}
        <div className="sidebar-brand">
          <div className="sidebar-logo-box">
            <Building2 size={22} color="#2563eb" />
          </div>
          <div className="sidebar-brand-text">
            <div className="sidebar-brand-name">QANDAL ERP</div>
            <div className="sidebar-brand-sub">Platform</div>
          </div>
        </div>

        {/* Section title */}
        <div className="sidebar-section-title">
          <span>{t('superadminMenu')}</span>
          <span className="sidebar-section-pill">PLATFORM</span>
        </div>

        <button
          id="btn-tab-qandals"
          className={`nav-link ${activeTab === 'qandals' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('qandals');
            if (setMobileMenuOpen) setMobileMenuOpen(false);
          }}
        >
          <Building2 size={18} />
          <span>{t('qandals')}</span>
        </button>

        <button
          id="btn-tab-users"
          className={`nav-link ${activeTab === 'users' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('users');
            if (setMobileMenuOpen) setMobileMenuOpen(false);
          }}
        >
          <Users size={18} />
          <span>{t('users')}</span>
        </button>

        <button
          id="btn-tab-audit-logs"
          className={`nav-link ${activeTab === 'audit-logs' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('audit-logs');
            if (setMobileMenuOpen) setMobileMenuOpen(false);
          }}
        >
          <ClipboardList size={18} />
          <span>{t('auditLogs')}</span>
        </button>

        <button
          id="btn-tab-settings"
          className={`nav-link ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('settings');
            if (setMobileMenuOpen) setMobileMenuOpen(false);
          }}
        >
          <Settings size={18} />
          <span>{t('settings')}</span>
        </button>

        {/* Sidebar Language Switcher at Bottom */}
        <div style={{ marginTop: 'auto', padding: '14px 12px 6px', borderTop: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 700 }}>{t('language')}:</span>
            <div style={{ display: 'inline-flex', background: '#f1f5f9', borderRadius: '16px', padding: '2px', border: '1px solid #cbd5e1' }}>
              <button
                type="button"
                onClick={() => setLang('en')}
                style={{
                  padding: '3px 8px',
                  fontSize: '11px',
                  fontWeight: lang === 'en' ? 800 : 600,
                  borderRadius: '14px',
                  border: 'none',
                  background: lang === 'en' ? 'var(--primary, #0284c7)' : 'transparent',
                  color: lang === 'en' ? '#ffffff' : '#64748b',
                  cursor: 'pointer',
                }}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('so')}
                style={{
                  padding: '3px 8px',
                  fontSize: '11px',
                  fontWeight: lang === 'so' ? 800 : 600,
                  borderRadius: '14px',
                  border: 'none',
                  background: lang === 'so' ? 'var(--primary, #0284c7)' : 'transparent',
                  color: lang === 'so' ? '#ffffff' : '#64748b',
                  cursor: 'pointer',
                }}
              >
                SO
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area in Wrapper */}
      <div className="main-wrapper">
        <TopHeader
          user={user}
          currentTabName={
            activeTab === 'qandals'
              ? t('qandals')
              : activeTab === 'users'
              ? t('users')
              : activeTab === 'audit-logs'
              ? t('auditLogs')
              : t('settings')
          }
          searchPlaceholder={t('searchPlaceholder')}
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenSettings={onOpenSettings}
          onLogout={onLogout}
          onNavigate={(tab) => {
            setActiveTab(tab === 'settings' ? 'settings' : 'qandals');
            if (setMobileMenuOpen) setMobileMenuOpen(false);
          }}
          mobileMenuOpen={mobileMenuOpen}
          onToggleMobileMenu={() => setMobileMenuOpen && setMobileMenuOpen(!mobileMenuOpen)}
        />

        <main className="content-area">
        {successMsg && (
          <div
            style={{
              background: '#ecfdf5',
              border: '1px solid #a7f3d0',
              color: '#065f46',
              padding: '14px 18px',
              borderRadius: '12px',
              fontSize: '14px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '24px',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <CheckCircle2 size={20} color="#059669" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Quick Platform Stats */}
        <div className="stats-grid">
          <div className="stat-card blue">
            <div className="stat-icon blue">
              <Building2 size={26} />
            </div>
            <div>
              <div className="stat-value">{qandals.length}</div>
              <div className="stat-label">Wadarta Qandallada</div>
            </div>
          </div>

          <div className="stat-card green">
            <div className="stat-icon green">
              <CheckCircle2 size={26} />
            </div>
            <div>
              <div className="stat-value">{activeQandalsCount}</div>
              <div className="stat-label">Qandallada Shaqaynaya (Active)</div>
            </div>
          </div>

          <div className="stat-card rose">
            <div className="stat-icon rose">
              <XCircle size={26} />
            </div>
            <div>
              <div className="stat-value">{suspendedQandalsCount}</div>
              <div className="stat-label">Qandallada Xanniban</div>
            </div>
          </div>

          <div className="stat-card amber">
            <div className="stat-icon amber">
              <Users size={26} />
            </div>
            <div>
              <div className="stat-value">{usersList.length}</div>
              <div className="stat-label">Dhammaan Users-ka</div>
            </div>
          </div>
        </div>

        {/* TAB 1: QANDALLADA / TENANTS */}
        {activeTab === 'qandals' && (
          <div className="qandal-directory-card">
            <div className="qandal-directory-header">
              <div>
                <h1 className="qandal-directory-title">Qandallada &amp; Shirkadaha Dhismaha</h1>
                <p className="qandal-directory-subtitle">
                  Dhammaan qandallada iyo bakhaarada ka diiwaangashan nidaamka Qandal ERP
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Raadi qandal ama slug..."
                    style={{
                      paddingLeft: '36px',
                      width: '240px',
                      height: '38px',
                      borderRadius: '9999px',
                      fontSize: '13px',
                      background: '#f8fafc',
                    }}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  <Search
                    size={15}
                    style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: '#94a3b8',
                    }}
                  />
                </div>

                <button
                  id="btn-open-create-qandal"
                  className="btn btn-primary"
                  onClick={() => setShowAddQandal(true)}
                  style={{
                    height: '38px',
                    borderRadius: '9999px',
                    padding: '0 18px',
                    fontSize: '13px',
                    fontWeight: 700,
                  }}
                >
                  <Plus size={16} />
                  <span>Qandal Cusub</span>
                </button>
              </div>
            </div>

            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>QANDAL / SHIRKADDA &amp; SLUG</th>
                    <th>STATUS</th>
                    <th>PLAN</th>
                    <th>BRAND COLORS</th>
                    <th>STATS</th>
                    <th>ENABLED MODULES</th>
                    <th style={{ textAlign: 'right' }}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredQandals.map((q) => {
                    const palette = THEME_PALETTES[q.themeColor] || THEME_PALETTES.blue;
                    const initialLetter = (q.name || 'C').charAt(0).toUpperCase();

                    return (
                      <tr key={q._id}>
                        {/* QANDAL NAME & SLUG */}
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <div
                              style={{
                                width: '38px',
                                height: '38px',
                                borderRadius: '10px',
                                background: palette.primary,
                                color: '#ffffff',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 800,
                                fontSize: '16px',
                                boxShadow: `0 2px 8px ${palette.glow}`,
                                flexShrink: 0,
                              }}
                            >
                              {initialLetter}
                            </div>
                            <div>
                              <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '14.5px' }}>
                                {q.name}
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                                <span
                                  style={{
                                    fontFamily: 'var(--font-mono)',
                                    fontSize: '11px',
                                    color: '#64748b',
                                    background: '#f1f5f9',
                                    padding: '1px 6px',
                                    borderRadius: '4px',
                                  }}
                                >
                                  /{q.code}
                                </span>
                                <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>
                                  +{q.phone || '254616408886'}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* STATUS */}
                        <td>
                          {q.status === 'active' ? (
                            <span className="badge badge-active" style={{ borderRadius: '9999px', padding: '4px 12px' }}>
                              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }} />
                              Active
                            </span>
                          ) : (
                            <span className="badge badge-suspended" style={{ borderRadius: '9999px', padding: '4px 12px' }}>
                              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#ef4444' }} />
                              Suspended
                            </span>
                          )}
                        </td>

                        {/* PLAN */}
                        <td>
                          <span
                            style={{
                              background: '#ede9fe',
                              color: '#6d28d9',
                              fontWeight: 700,
                              borderRadius: '6px',
                              padding: '4px 10px',
                              fontSize: '11.5px',
                              display: 'inline-block',
                            }}
                          >
                            {q.modules && q.modules.length >= 8 ? 'Enterprise' : 'Professional'}
                          </span>
                        </td>

                        {/* BRAND COLORS */}
                        <td>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }} title={`Theme: ${palette.name}`}>
                            <span
                              style={{
                                width: '14px',
                                height: '14px',
                                borderRadius: '4px',
                                background: palette.primary,
                                display: 'inline-block',
                                border: '1px solid rgba(0,0,0,0.1)',
                              }}
                            />
                            <span
                              style={{
                                width: '14px',
                                height: '14px',
                                borderRadius: '4px',
                                background: palette.primaryDark || palette.sidebarBg || '#1e293b',
                                display: 'inline-block',
                                border: '1px solid rgba(0,0,0,0.1)',
                              }}
                            />
                          </div>
                        </td>

                        {/* STATS */}
                        <td>
                          <div style={{ fontSize: '12px', color: '#334155', lineHeight: 1.4 }}>
                            <div>
                              <strong style={{ color: '#0f172a' }}>0</strong> Macaamiil
                            </div>
                            <div style={{ color: '#64748b' }}>
                              <strong style={{ color: '#0f172a' }}>1</strong> Shaqaale
                            </div>
                          </div>
                        </td>

                        {/* ENABLED MODULES */}
                        <td>
                          <div style={{ fontSize: '12.5px', color: '#334155', fontWeight: 600 }}>
                            <strong style={{ color: '#0f172a', fontSize: '13px' }}>
                              {q.modules ? q.modules.length : 0}
                            </strong>
                            <span style={{ color: '#64748b', fontSize: '11px', marginLeft: '4px' }}>/ 8 modules</span>
                          </div>
                        </td>

                        {/* ACTIONS */}
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
                            <button
                              id={`btn-modules-${q.code}`}
                              className="btn-pill-action purple"
                              onClick={() => setShowModulesModal(JSON.parse(JSON.stringify(q)))}
                              title="Xakamee Modules-ka (Features)"
                            >
                              <Sliders size={13} />
                              <span>Features</span>
                            </button>

                            <button
                              id={`btn-color-${q.code}`}
                              className="btn-pill-action slate"
                              onClick={() => setShowColorModal(JSON.parse(JSON.stringify(q)))}
                              title="Bedel Midabka & Faahfaahinta"
                            >
                              <Palette size={13} />
                              <span>Edit</span>
                            </button>

                            <button
                              id={`btn-reset-password-${q.code}`}
                              className="btn-pill-action slate"
                              onClick={() => {
                                setResetPasswordModal(q);
                                setResetPassword('');
                              }}
                              title="Reset garee password-ka Qandal Admin-ka"
                            >
                              <Shield size={13} />
                              <span>Password</span>
                            </button>

                            <button
                              id={`btn-toggle-${q.code}`}
                              className={`btn-pill-action ${q.status === 'active' ? 'amber' : 'green'}`}
                              onClick={() => handleToggleQandalStatus(q)}
                            >
                              <Power size={13} />
                              <span>{q.status === 'active' ? 'Suspend' : 'Active'}</span>
                            </button>

                            <button
                              id={`btn-backup-${q.code}`}
                              className="btn-pill-action blue"
                              disabled={downloadingQandalId === q._id}
                              onClick={() => handleDownloadQandalDatabase(q)}
                              title="Soo Deji Database-ka Dukaanka (JSON Backup)"
                            >
                              <Download size={13} />
                              <span>{downloadingQandalId === q._id ? '...' : 'Backup'}</span>
                            </button>

                            <button
                              id={`btn-delete-${q.code}`}
                              className="btn-pill-action"
                              style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5' }}
                              onClick={() => openDeleteQandalModal(q)}
                              title="Soo Deji Database & Tirtir Dukaanka"
                            >
                              <Trash2 size={13} />
                              <span>Delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredQandals.length === 0 && !loading && (
                    <tr>
                      <td colSpan="7" style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                        Wax qandal ah lama helin.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: USERS GUUD */}
        {activeTab === 'users' && (
          <div>
            <div className="card-header">
              <div>
                <h1 className="card-title">Maamulka Users-ka Platform-ka</h1>
                <p className="card-subtitle">
                  Liiska dhammaan akoonnada isticmaalayaasha
                </p>
              </div>

              <button
                id="btn-open-create-user"
                className="btn btn-primary"
                onClick={() => setShowAddUser(true)}
              >
                <Plus size={18} />
                <span>User Cusub</span>
              </button>
            </div>

            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Magaca Buuxa</th>
                    <th>Username</th>
                    <th>Qandalka</th>
                    <th>Doorka (Role)</th>
                    <th>Taleefanka</th>
                    <th>Xaaladda</th>
                    <th style={{ textAlign: 'right' }}>Hawlgalka</th>
                  </tr>
                </thead>
                <tbody>
                  {usersList.map((u, idx) => (
                    <tr key={u._id}>
                      <td style={{ fontWeight: 600, color: '#94a3b8' }}>{idx + 1}</td>
                      <td style={{ fontWeight: 800, color: '#0f172a' }}>{u.fullName}</td>
                      <td>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px' }}>
                          @{u.username}
                        </span>
                      </td>
                      <td>
                        {u.qandalId ? (
                          <span style={{ fontWeight: 700, color: '#1d4ed8' }}>{u.qandalId.name}</span>
                        ) : (
                          <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>Platform Guud</span>
                        )}
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            u.role === 'superadmin'
                              ? 'badge-blue'
                              : u.role === 'qandal_admin'
                              ? 'badge-warning'
                              : 'badge-active'
                          }`}
                        >
                          {u.role === 'superadmin'
                            ? 'Super Admin'
                            : u.role === 'qandal_admin'
                            ? 'Qandal Admin'
                            : 'Shaqaale'}
                        </span>
                      </td>
                      <td>{u.phone || '-'}</td>
                      <td>
                        {u.status === 'active' ? (
                          <span className="badge badge-active">Active</span>
                        ) : (
                          <span className="badge badge-suspended">Suspended</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {u.role !== 'superadmin' && (
                          <button
                            id={`btn-user-toggle-${u.username}`}
                            className={`btn btn-sm ${u.status === 'active' ? 'btn-danger' : 'btn-success'}`}
                            onClick={() => handleToggleUserStatus(u)}
                          >
                            <Power size={14} />
                            {u.status === 'active' ? 'Xannib' : 'Hawlgeli'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: AUDIT LOGS */}
        {activeTab === 'audit-logs' && (
          <AuditLogsView />
        )}

        {/* TAB 4: SETTINGS / HABAYN */}
        {activeTab === 'settings' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <SettingsView user={user} onUserUpdated={onUserUpdated} />

            {/* Tenant Database Backup & Delete Management */}
            <div className="table-container" style={{ padding: '22px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Database size={18} color="#2563eb" />
                    <span>Maamulka Database-ka &amp; Tirtirista Dukaammada</span>
                  </h3>
                  <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                    Soo deji (Download) xogta dukaan kasta waqti kasta, ama si ammaan ah u tirtir dukaan heshiiska ka baxay adigoo marka hore database-kiisa soo dejinaya.
                  </p>
                </div>
              </div>

              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Dukaanka (Qandal)</th>
                      <th>Code</th>
                      <th>Milkiilaha</th>
                      <th>Xaaladda</th>
                      <th style={{ textAlign: 'right' }}>Maamulka Database-ka</th>
                    </tr>
                  </thead>
                  <tbody>
                    {qandals.map((q) => (
                      <tr key={q._id}>
                        <td style={{ fontWeight: 700, color: '#0f172a' }}>{q.name}</td>
                        <td><code style={{ background: '#f1f5f9', padding: '2px 7px', borderRadius: '6px', fontSize: '12px' }}>{q.code}</code></td>
                        <td>{q.ownerName || q.admin?.fullName || '-'}</td>
                        <td>
                          <span className={`badge ${q.status === 'active' ? 'badge-green' : 'badge-red'}`}>
                            {q.status === 'active' ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={downloadingQandalId === q._id}
                              onClick={() => handleDownloadQandalDatabase(q)}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                            >
                              <Download size={14} />
                              <span>{downloadingQandalId === q._id ? 'Waa la soo dejinayaa...' : 'Soo Deji Database'}</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => openDeleteQandalModal(q)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                background: '#dc2626',
                                color: '#ffffff',
                                border: 'none',
                              }}
                            >
                              <Trash2 size={14} />
                              <span>Tirtir Dukaanka</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {qandals.length === 0 && (
                      <tr>
                        <td colSpan="5" style={{ textAlign: 'center', padding: '24px', color: '#64748b' }}>
                          Wax dukaan ah lama diiwaangelin.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="dashboard-footer">
        <span>&copy; 2026 Qandal ERP Platform. Dhammaan xuquuqda way dhowran tahay.</span>
        <span>Powered by Qandal Multitenant Cloud</span>
      </footer>
    </div>

      {/* MODAL 1: CREATE QANDAL */}
      {showAddQandal && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-header">
              <h2 className="modal-title">+ Abuur Qandal Cusub</h2>
              <button className="modal-close" onClick={() => setShowAddQandal(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateQandalSubmit}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Magaca Qandalka *</label>
                  <input
                    id="input-qandal-name"
                    type="text"
                    className="form-input"
                    placeholder="Somturkey Qandal"
                    value={newQandal.name}
                    onChange={(e) => setNewQandal({ ...newQandal, name: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Slug / Code *</label>
                  <input
                    id="input-qandal-code"
                    type="text"
                    className="form-input"
                    placeholder="somturkey"
                    value={newQandal.code}
                    onChange={(e) =>
                      setNewQandal({ ...newQandal, code: e.target.value.toLowerCase().replace(/\s+/g, '') })
                    }
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Mulkiilaha</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Magaca mulkiilaha"
                    value={newQandal.ownerName}
                    onChange={(e) => setNewQandal({ ...newQandal, ownerName: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Taleefanka</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="+252 61 ..."
                    value={newQandal.phone}
                    onChange={(e) => setNewQandal({ ...newQandal, phone: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Goobta / Cinwaanka</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Suuqa Bakaaraha, Muqdisho"
                  value={newQandal.address}
                  onChange={(e) => setNewQandal({ ...newQandal, address: e.target.value })}
                />
              </div>

              <div
                style={{
                  background: 'linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%)',
                  padding: '18px',
                  borderRadius: '14px',
                  border: '1px solid #bfdbfe',
                  margin: '20px 0',
                }}
              >
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#1e40af', marginBottom: '12px' }}>
                  Akoonka Admin-ka Koowaad ee Qandalka:
                </div>

                <div className="form-group">
                  <label className="form-label">Magaca Buuxa ee Admin-ka *</label>
                  <input
                    id="input-admin-fullname"
                    type="text"
                    className="form-input"
                    placeholder="Cumar Maxamuud"
                    value={newQandal.adminFullName}
                    onChange={(e) => setNewQandal({ ...newQandal, adminFullName: e.target.value })}
                    required
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">Username-ka *</label>
                    <input
                      id="input-admin-username"
                      type="text"
                      className="form-input"
                      placeholder="somturkey"
                      value={newQandal.adminUsername}
                      onChange={(e) => setNewQandal({ ...newQandal, adminUsername: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Password-ka *</label>
                    <input
                      id="input-admin-password"
                      type="password"
                      className="form-input"
                      placeholder="••••••••"
                      value={newQandal.adminPassword}
                      onChange={(e) => setNewQandal({ ...newQandal, adminPassword: e.target.value })}
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Dooro Midabka Qandalka (Theme Color) */}
              <div
                style={{
                  background: '#ffffff',
                  padding: '16px 18px',
                  borderRadius: '14px',
                  border: '1.5px solid #e2e8f0',
                  margin: '16px 0',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                  <div>
                    <label className="form-label" style={{ marginBottom: '2px', fontWeight: 800 }}>
                      Midabka Nidaamka Qandalka (Theme Color) *
                    </label>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>
                      Admin kasta wuxuu yeelanayaa midab u gaar ah nidaamkiisa. Dooro midabka nidaamkan:
                    </div>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '4px 10px',
                      borderRadius: '9999px',
                      background: THEME_PALETTES[newQandal.themeColor]?.primaryLight || '#eff6ff',
                      border: `1px solid ${THEME_PALETTES[newQandal.themeColor]?.primaryBorder || '#bfdbfe'}`,
                    }}
                  >
                    <span
                      style={{
                        width: '10px',
                        height: '10px',
                        borderRadius: '50%',
                        background: THEME_PALETTES[newQandal.themeColor]?.primary || '#2563eb',
                      }}
                    />
                    <span
                      style={{
                        fontSize: '12px',
                        fontWeight: 700,
                        color: THEME_PALETTES[newQandal.themeColor]?.primary || '#2563eb',
                      }}
                    >
                      {THEME_PALETTES[newQandal.themeColor]?.name || 'Royal Blue'}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
                    gap: '10px',
                  }}
                >
                  {Object.values(THEME_PALETTES).map((p) => {
                    const isSelected = newQandal.themeColor === p.key;
                    return (
                      <div
                        key={p.key}
                        onClick={() => setNewQandal({ ...newQandal, themeColor: p.key })}
                        style={{
                          border: isSelected ? `2px solid ${p.primary}` : '1.5px solid #e2e8f0',
                          background: isSelected ? p.primaryLight : '#f8fafc',
                          borderRadius: '10px',
                          padding: '9px 10px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <span
                          style={{
                            width: '16px',
                            height: '16px',
                            borderRadius: '50%',
                            background: p.primary,
                            flexShrink: 0,
                            boxShadow: `0 0 4px ${p.glow}`,
                          }}
                        />
                        <span style={{ fontSize: '12px', fontWeight: isSelected ? 800 : 600, color: '#0f172a' }}>
                          {p.name.split(' ')[0]}
                        </span>
                        {isSelected && <Check size={14} color={p.primary} style={{ marginLeft: 'auto' }} strokeWidth={3} />}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowAddQandal(false)}
                >
                  Ka noqo
                </button>
                <button id="btn-submit-qandal" type="submit" className="btn btn-primary">
                  Kaydi Qandalka & Admin-ka
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 1.5: CHANGE QANDAL THEME COLOR */}
      {showColorModal && (
        <div className="modal-overlay">
          <div className="modal-card" style={{ maxWidth: '520px' }}>
            <div className="modal-header">
              <div>
                <h2 className="modal-title">Bedel Midabka Qandalka</h2>
                <div style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>
                  Qandalka: <strong>{showColorModal.name}</strong> • Slug: <code>{showColorModal.code}</code>
                </div>
              </div>
              <button className="modal-close" onClick={() => setShowColorModal(null)}>
                <X size={20} />
              </button>
            </div>

            <p style={{ fontSize: '13px', color: '#475569', marginBottom: '16px' }}>
              Dooro midabka nidaamka qandalkan. Midabkani wuxuu si toos ah u beddeli doonaa admin section-ka qandalka iyo dhammaan qaybaha ERP-ga ee qandalkan:
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: '12px',
                marginBottom: '24px',
              }}
            >
              {Object.values(THEME_PALETTES).map((p) => {
                const isSelected = (showColorModal.themeColor || 'blue') === p.key;
                return (
                  <div
                    key={p.key}
                    onClick={() => setShowColorModal({ ...showColorModal, themeColor: p.key })}
                    style={{
                      border: isSelected ? `2px solid ${p.primary}` : '1.5px solid #e2e8f0',
                      background: isSelected ? p.primaryLight : '#ffffff',
                      borderRadius: '12px',
                      padding: '12px 14px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      transition: 'all 0.15s ease',
                      boxShadow: isSelected ? `0 4px 12px -2px ${p.glow}` : 'none',
                    }}
                  >
                    <span
                      style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '50%',
                        background: p.primary,
                        flexShrink: 0,
                        boxShadow: `0 0 6px ${p.glow}`,
                      }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '13px', fontWeight: isSelected ? 800 : 700, color: '#0f172a' }}>
                        {p.name}
                      </div>
                    </div>
                    {isSelected && <Check size={16} color={p.primary} strokeWidth={3} />}
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowColorModal(null)}
              >
                Ka noqo
              </button>
              <button
                id="btn-save-color-submit"
                type="button"
                className="btn btn-primary"
                onClick={() => handleSaveQandalColor(showColorModal._id, showColorModal.themeColor || 'blue')}
              >
                Kaydi Midabka Qandalka
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1.75: RESET QANDAL ADMIN PASSWORD */}
      {resetPasswordModal && (
        <div className="modal-overlay">
          <div className="modal-card" style={{ maxWidth: '460px' }}>
            <div className="modal-header">
              <div>
                <h2 className="modal-title">Reset garee Password-ka</h2>
                <div style={{ fontSize: '13px', color: '#64748b', marginTop: '3px' }}>
                  Qandalka: <strong>{resetPasswordModal.name}</strong>
                </div>
              </div>
              <button className="modal-close" onClick={() => setResetPasswordModal(null)}>
                <X size={20} />
              </button>
            </div>

            <div
              style={{
                padding: '12px 14px',
                marginBottom: '16px',
                borderRadius: '10px',
                background: '#eff6ff',
                border: '1px solid #bfdbfe',
                color: '#1e40af',
                fontSize: '12.5px',
                lineHeight: 1.45,
              }}
            >
              Geli password cusub oo ugu yaraan 6 xaraf ah. Password-kan waxaa loo dejinayaa Qandal Admin-ka rasmiga ah.
            </div>

            <form onSubmit={handleResetQandalPassword}>
              <div className="form-group">
                <label className="form-label">Password Cusub *</label>
                <input
                  autoFocus
                  type="password"
                  className="form-input"
                  placeholder="Geli password cusub"
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  minLength={6}
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setResetPasswordModal(null)}
                  disabled={resettingPassword}
                >
                  Ka noqo
                </button>
                <button type="submit" className="btn btn-primary" disabled={resettingPassword}>
                  <Shield size={15} />
                  {resettingPassword ? 'Kaydinaya...' : 'Kaydi Password-ka'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: CONFIGURE MODULES */}
      {showModulesModal && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-header">
              <div>
                <h2 className="modal-title">Xakamee Modules-ka</h2>
                <div style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>
                  Qandalka: <strong>{showModulesModal.name}</strong>
                </div>
              </div>
              <button className="modal-close" onClick={() => setShowModulesModal(null)}>
                <X size={20} />
              </button>
            </div>

            <p style={{ fontSize: '13px', color: '#475569', marginBottom: '18px' }}>
              Dooro qaybaha loo oggol yahay qandalkan. Haddii module la damiyo, qandalku ma geli karo backend-ka iyo frontend-ka labadaba.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '24px' }}>
              {AVAILABLE_MODULES.map((mod) => {
                const isEnabled = showModulesModal.modules.includes(mod.key);
                return (
                  <div
                    key={mod.key}
                    onClick={() => {
                      const next = isEnabled
                        ? showModulesModal.modules.filter((k) => k !== mod.key)
                        : [...showModulesModal.modules, mod.key];
                      setShowModulesModal({ ...showModulesModal, modules: next });
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '14px 18px',
                      background: isEnabled ? '#eff6ff' : '#ffffff',
                      border: `1.5px solid ${isEnabled ? '#2563eb' : '#e2e8f0'}`,
                      borderRadius: '12px',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: 700, color: isEnabled ? '#1e40af' : '#1e293b' }}>
                        {mod.label}
                      </div>
                      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                        {mod.desc}
                      </div>
                    </div>

                    <div
                      style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: '6px',
                        background: isEnabled ? '#2563eb' : '#f1f5f9',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white',
                        flexShrink: 0,
                        transition: 'background 0.15s ease',
                      }}
                    >
                      {isEnabled && <Check size={16} strokeWidth={3} />}
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowModulesModal(null)}
              >
                Ka noqo
              </button>
              <button
                id="btn-save-modules-submit"
                type="button"
                className="btn btn-primary"
                onClick={handleSaveModules}
              >
                Kaydi Modules-ka
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: CREATE USER BY SUPER ADMIN */}
      {showAddUser && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-header">
              <h2 className="modal-title">+ Abuur User Cusub</h2>
              <button className="modal-close" onClick={() => setShowAddUser(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateUserSubmit}>
              <div className="form-group">
                <label className="form-label">Magaca Buuxa *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Axmed Cali"
                  value={newUser.fullName}
                  onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Username *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="axmed123"
                    value={newUser.username}
                    onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Password *</label>
                  <input
                    type="password"
                    className="form-input"
                    placeholder="••••••••"
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Doorka (Role) *</label>
                  <select
                    className="form-select"
                    value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                    required
                  >
                    <option value="qandal_admin">Qandal Admin</option>
                    <option value="staff">Shaqaale</option>
                    <option value="superadmin">Super Admin</option>
                  </select>
                </div>

                {newUser.role !== 'superadmin' && (
                  <div className="form-group">
                    <label className="form-label">Qandalka uu ka tirsan yahay *</label>
                    <select
                      className="form-select"
                      value={newUser.qandalId}
                      onChange={(e) => setNewUser({ ...newUser, qandalId: e.target.value })}
                      required
                    >
                      <option value="">-- Dooro Qandal --</option>
                      {qandals.map((q) => (
                        <option key={q._id} value={q._id}>
                          {q.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Taleefanka</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="+252 61 ..."
                  value={newUser.phone}
                  onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowAddUser(false)}
                >
                  Ka noqo
                </button>
                <button type="submit" className="btn btn-primary">
                  Abuur User-ka
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* MODAL: BACKUP & DELETE QANDAL */}
      {deleteQandalModal && (
        <div className="modal-overlay">
          <div className="modal-card" style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#fee2e2', color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h2 className="modal-title" style={{ color: '#991b1b' }}>Tirtir Dukaanka &amp; Soo Deji Xogta</h2>
                  <div style={{ fontSize: '12px', color: '#64748b' }}>
                    {deleteQandalModal.name} (<code>{deleteQandalModal.code}</code>)
                  </div>
                </div>
              </div>
              <button className="modal-close" onClick={() => setDeleteQandalModal(null)}>
                <X size={20} />
              </button>
            </div>

            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '10px', padding: '12px 14px', marginBottom: '16px', fontSize: '13px', color: '#7f1d1d', lineHeight: 1.5 }}>
              <strong>Digniin:</strong> Tirtirista dukaankan waxay gebi ahaanba tirtiraysaa dhammaan alaabta, iibka, deymaha, macaamiisha, iyo shaqaalaha dukaankan. Si milkiilaha loo siiyo xogtiisa, <strong>waa inaad marka hore soo dejisaa (Download) Database-ka</strong> ka hor intaadan tirtirin!
            </div>

            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px', marginBottom: '16px' }}>
              <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#1e293b', marginBottom: '8px' }}>
                Tallaabada 1: Soo Deji Database-ka Dukaanka (Waajib)
              </div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={downloadingQandalId === deleteQandalModal._id}
                onClick={async () => {
                  const ok = await handleDownloadQandalDatabase(deleteQandalModal);
                  if (ok) setDeleteBackupDownloaded(true);
                }}
                style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', background: deleteBackupDownloaded ? '#059669' : '#2563eb' }}
              >
                {deleteBackupDownloaded ? <CheckCircle2 size={16} /> : <Download size={16} />}
                <span>
                  {downloadingQandalId === deleteQandalModal._id
                    ? 'Waa la soo dejinayaa...'
                    : deleteBackupDownloaded
                      ? 'Database-ka waa la soo dejiyay (Mar kale soo deji)'
                      : 'Soo Deji Database-ka (Download JSON)'}
                </span>
              </button>
            </div>

            <form onSubmit={handleConfirmDeleteQandal}>
              <div className="form-group">
                <label className="form-label" style={{ fontSize: '12.5px' }}>
                  Tallaabada 2: Ku qor koodhka dukaanka (<strong>{deleteQandalModal.code}</strong>) si aad u xaqiijiso tirtirista:
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder={deleteQandalModal.code}
                  value={deleteConfirmCode}
                  onChange={(e) => setDeleteConfirmCode(e.target.value)}
                  disabled={!deleteBackupDownloaded}
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '18px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setDeleteQandalModal(null)}
                  disabled={deletingQandal}
                >
                  Ka noqo
                </button>
                <button
                  type="submit"
                  className="btn"
                  disabled={!deleteBackupDownloaded || deletingQandal || deleteConfirmCode.trim().toLowerCase() !== String(deleteQandalModal.code || '').toLowerCase()}
                  style={{
                    background: (!deleteBackupDownloaded || deleteConfirmCode.trim().toLowerCase() !== String(deleteQandalModal.code || '').toLowerCase()) ? '#cbd5e1' : '#dc2626',
                    color: '#ffffff',
                    border: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <Trash2 size={15} />
                  <span>{deletingQandal ? 'Waa la tirtirayaa...' : 'Tirtir Dukaanka Hadda'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
