import React, { useState } from 'react';
import {
  Search,
  Bell,
  Calendar,
  ChevronDown,
  Settings,
  LogOut,
  Palette,
  CheckCircle2,
  AlertTriangle,
  Menu,
  X,
  User as UserIcon,
  ClipboardList,
  Globe,
} from 'lucide-react';
import { clearAuthData, THEME_PALETTES, applyThemeColor } from '../api';
import { useLanguage } from '../utils/i18n';

export default function TopHeader({
  user,
  qandal,
  currentTabName = 'Dashboard',
  searchPlaceholder,
  searchValue = '',
  onSearchChange,
  onOpenSettings,
  onLogout,
  mobileMenuOpen,
  onToggleMobileMenu,
  onNavigate,
}) {
  const { lang, setLang, t } = useLanguage();
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const effectiveSearchPlaceholder = searchPlaceholder || t('searchPlaceholder');

  const handleLogout = () => {
    clearAuthData();
    if (onLogout) onLogout();
  };

  const getRoleLabel = (role) => {
    if (role === 'superadmin') return 'Super Admin';
    if (role === 'qandal_admin') return 'Admin';
    return 'Staff';
  };

  const tenantName = user?.role === 'superadmin' ? 'Qandal SuperAdmin' : (qandal?.name || 'Qandal');
  const notifications = [
    { key: 'debts', title: t('notifDebtsTitle'), description: t('notifDebtsDesc'), tab: 'debts', unread: true },
    { key: 'stock', title: t('notifStockTitle'), description: t('notifStockDesc'), tab: 'inventory', unread: true },
    { key: 'system', title: t('notifSystemTitle'), description: t('notifSystemDesc'), tab: 'settings', unread: false },
  ];
  const currentDateFormatted = new Date().toLocaleDateString(lang === 'so' ? 'so-SO' : 'en-US', {
    month: 'short',
    year: 'numeric',
  });

  return (
    <header className="cawiye-top-header">
      {/* Left: Mobile Toggle & Breadcrumbs */}
      <div className="top-header-left">
        {onToggleMobileMenu && (
          <button
            type="button"
            className="mobile-hamburger-btn"
            onClick={onToggleMobileMenu}
            aria-label="Toggle navigation"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        )}

        <div className="top-breadcrumb">
          <span className="breadcrumb-root">{tenantName.toLowerCase()}</span>
          <span className="breadcrumb-separator">/</span>
          <span className="breadcrumb-current">{currentTabName}</span>
        </div>
      </div>

      {/* Middle: Rounded Search Bar */}
      <div className="top-header-center">
        <div className="top-search-wrapper">
          <Search size={16} className="top-search-icon" />
          <input
            id="global-top-search"
            type="text"
            className="top-search-input"
            placeholder={effectiveSearchPlaceholder}
            value={searchValue}
            onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
          />
        </div>
      </div>

      {/* Right: Actions, Language Switcher, Notifications, Calendar & User Pill */}
      <div className="top-header-right">
        {/* Language Switcher Pill */}
        <div
          className="lang-switcher-pill"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            background: '#f1f5f9',
            borderRadius: '20px',
            padding: '2px',
            border: '1px solid #e2e8f0',
          }}
          title={lang === 'so' ? 'Dooro Luqadda (Language)' : 'Switch Language'}
        >
          <button
            type="button"
            id="btn-lang-en"
            onClick={() => setLang('en')}
            style={{
              padding: '4px 9px',
              fontSize: '11px',
              fontWeight: lang === 'en' ? 800 : 600,
              borderRadius: '16px',
              border: 'none',
              background: lang === 'en' ? 'var(--primary, #0284c7)' : 'transparent',
              color: lang === 'en' ? '#ffffff' : '#64748b',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            EN
          </button>
          <button
            type="button"
            id="btn-lang-so"
            onClick={() => setLang('so')}
            style={{
              padding: '4px 9px',
              fontSize: '11px',
              fontWeight: lang === 'so' ? 800 : 600,
              borderRadius: '16px',
              border: 'none',
              background: lang === 'so' ? 'var(--primary, #0284c7)' : 'transparent',
              color: lang === 'so' ? '#ffffff' : '#64748b',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            SO
          </button>
        </div>

        {/* Notification Bell with Badge */}
        <div style={{ position: 'relative' }}>
          <button
            id="btn-top-notifications"
            type="button"
            className="top-icon-btn"
            onClick={() => setShowNotifications(!showNotifications)}
            title={t('notifications')}
          >
            <Bell size={18} />
            <span className="notification-badge">{notifications.filter((notification) => notification.unread).length}</span>
          </button>

          {showNotifications && (
            <div className="top-dropdown-card notifications-popover">
              <div className="notifications-header">
                <span style={{ fontWeight: 800, fontSize: '13.5px' }}>{t('notifications')}</span>
                <span className="badge badge-active" style={{ fontSize: '10.5px' }}>{notifications.filter((notification) => notification.unread).length} {t('newBadge')}</span>
              </div>
              <div className="notifications-list">
                {notifications.map((notification) => (
                  <button
                    type="button"
                    key={notification.key}
                    className={`notification-item ${notification.unread ? 'unread' : ''}`}
                    onClick={() => {
                      setShowNotifications(false);
                      if (onNavigate) onNavigate(notification.tab);
                    }}
                  >
                    <div className={`notif-dot ${notification.unread ? '' : 'gray'}`} />
                    <div>
                      <div className="notif-title">{notification.title}</div>
                      <div className="notif-desc">{notification.description}</div>
                      <div className="notif-link-hint">{t('openSection')}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Calendar / Date Widget Button */}
        <button
          type="button"
          className="top-icon-btn calendar-btn"
          title={`${t('dateLabel')}: ${currentDateFormatted}`}
        >
          <Calendar size={17} />
        </button>

        {/* User Pill Button */}
        <div style={{ position: 'relative' }}>
          <button
            id="btn-user-profile-pill"
            type="button"
            className="top-user-pill"
            onClick={() => setShowUserDropdown(!showUserDropdown)}
          >
            <div className="user-pill-avatar">
              <UserIcon size={16} />
            </div>
            <div className="user-pill-info desktop-only">
              <div className="user-pill-name">{user?.fullName || 'User'}</div>
              <div className="user-pill-role">{getRoleLabel(user?.role)}</div>
            </div>
            <ChevronDown size={14} className="user-pill-chevron" />
          </button>

          {showUserDropdown && (
            <div className="top-dropdown-card user-menu-popover">
              <div className="user-menu-header">
                <div style={{ fontWeight: 800, color: '#0f172a' }}>{user?.fullName}</div>
                <div style={{ fontSize: '12px', color: '#64748b' }}>@{user?.username} • {getRoleLabel(user?.role)}</div>
              </div>

              {onOpenSettings && (
                <button
                  type="button"
                  className="user-menu-item"
                  onClick={() => {
                    onOpenSettings();
                    setShowUserDropdown(false);
                  }}
                >
                  <Settings size={15} />
                  <span>{t('settings')}</span>
                </button>
              )}

              <button
                type="button"
                className="user-menu-item danger"
                onClick={() => {
                  setShowUserDropdown(false);
                  handleLogout();
                }}
              >
                <LogOut size={15} />
                <span>{t('signOut')}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
