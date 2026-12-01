import React from 'react';
import { LogOut, ShieldCheck, Settings, Menu, X } from 'lucide-react';
import { clearAuthData } from '../api';

export default function Navbar({
  user,
  qandal,
  onLogout,
  onOpenSettings,
  mobileMenuOpen,
  onToggleMobileMenu,
}) {
  const handleLogout = () => {
    clearAuthData();
    if (onLogout) onLogout();
  };

  const getRoleLabel = (role) => {
    if (role === 'superadmin') return 'Super Admin';
    if (role === 'qandal_admin') return 'Admin';
    return 'Staff';
  };

  return (
    <header className="top-navbar">
      <div className="brand-wrapper">
        {onToggleMobileMenu && (
          <button
            type="button"
            className="mobile-hamburger-btn"
            onClick={onToggleMobileMenu}
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        )}

        <div className="brand-logo">K</div>
        <div>
          <div className="brand-name">
            Khandal
            <span style={{ color: 'var(--primary)', fontWeight: 800 }}>ERP</span>
          </div>
        </div>

        {user.role === 'superadmin' ? (
          <span className="brand-pill desktop-only" style={{ marginLeft: 6 }}>
            <ShieldCheck size={13} /> Platform
          </span>
        ) : qandal ? (
          <div className="tenant-header-pill desktop-sm-hidden">
            <div className="tenant-live-dot" />
            <span className="tenant-header-name">
              {qandal.name}
            </span>
          </div>
        ) : null}
      </div>

      <div className="user-profile-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div className="user-avatar-badge">
            {user.fullName.charAt(0).toUpperCase()}
          </div>
          <div className="user-meta desktop-only">
            <div className="user-meta-name">{user.fullName}</div>
            <div className="user-meta-role">
              {getRoleLabel(user.role)} • @{user.username}
            </div>
          </div>
        </div>

        {onOpenSettings && (
          <button
            id="btn-settings"
            onClick={onOpenSettings}
            className="btn btn-secondary btn-sm nav-action-btn"
            title="Settings / Habayn"
          >
            <Settings size={15} />
            <span className="nav-btn-text">Settings</span>
          </button>
        )}

        <button
          id="btn-logout"
          onClick={handleLogout}
          className="btn btn-secondary btn-sm nav-action-btn"
          title="Logout / Ka Bax"
        >
          <LogOut size={15} />
          <span className="nav-btn-text">Ka Bax</span>
        </button>
      </div>
    </header>
  );
}
