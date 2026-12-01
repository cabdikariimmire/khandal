import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Login from './pages/Login';
import SuperAdminDashboard from './pages/SuperAdminDashboard';
import QandalDashboard from './pages/QandalDashboard';
import PublicStorefront from './components/PublicStorefront';
import { getUser, getQandal, clearAuthData, applyThemeColor } from './api';

export default function App() {
  const publicParams = new URLSearchParams(window.location.search);
  const publicQandalCode = publicParams.get('qandal');
  const receiptReference = publicParams.get('receipt');
  const [currentUser, setCurrentUser] = useState(getUser());
  const [currentQandal, setCurrentQandal] = useState(getQandal());
  const [navTargetTab, setNavTargetTab] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Apply theme color: Super Admin always uses 1 fixed design color ('blue')
  useEffect(() => {
    if (currentUser?.role === 'superadmin') {
      applyThemeColor('blue');
    } else {
      const savedTheme = currentQandal?.themeColor || currentUser?.themeColor || localStorage.getItem('khandal_theme_color') || 'blue';
      applyThemeColor(savedTheme);
    }
  }, [currentUser, currentQandal]);

  const handleLoginSuccess = (user, qandal) => {
    setCurrentUser(user);
    setCurrentQandal(qandal);
    if (user?.role === 'superadmin') {
      applyThemeColor('blue');
    } else {
      const col = qandal?.themeColor || user?.themeColor || 'blue';
      applyThemeColor(col);
    }
  };

  const handleLogout = () => {
    clearAuthData();
    setCurrentUser(null);
    setCurrentQandal(null);
  };

  const handleUserUpdated = (updatedUser, updatedQandal) => {
    setCurrentUser(updatedUser);
    if (updatedQandal) {
      setCurrentQandal(updatedQandal);
    }
    if (updatedUser?.role === 'superadmin') {
      applyThemeColor('blue');
    } else if (updatedQandal?.themeColor || updatedUser?.themeColor) {
      applyThemeColor(updatedQandal?.themeColor || updatedUser.themeColor);
    }
  };

  if (!currentUser) {
    if (publicQandalCode) {
      return <PublicStorefront qandalCode={publicQandalCode} receiptReference={receiptReference} />;
    }
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  if (publicQandalCode) {
    return <PublicStorefront qandalCode={publicQandalCode} receiptReference={receiptReference} />;
  }

  return (
    <div className="app-container">
      {currentUser.role === 'superadmin' ? (
        <SuperAdminDashboard
          user={currentUser}
          navTargetTab={navTargetTab}
          onClearNavTargetTab={() => setNavTargetTab(null)}
          onUserUpdated={handleUserUpdated}
          onLogout={handleLogout}
          onOpenSettings={() => {
            setNavTargetTab('settings');
            setMobileMenuOpen(false);
          }}
          mobileMenuOpen={mobileMenuOpen}
          setMobileMenuOpen={setMobileMenuOpen}
        />
      ) : (
        <QandalDashboard
          user={currentUser}
          qandal={currentQandal}
          navTargetTab={navTargetTab}
          onClearNavTargetTab={() => setNavTargetTab(null)}
          onUserUpdated={handleUserUpdated}
          onLogout={handleLogout}
          onOpenSettings={() => {
            setNavTargetTab('settings');
            setMobileMenuOpen(false);
          }}
          mobileMenuOpen={mobileMenuOpen}
          setMobileMenuOpen={setMobileMenuOpen}
        />
      )}
    </div>
  );
}

