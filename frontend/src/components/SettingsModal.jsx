import React, { useState } from 'react';
import {
  X,
  Settings,
  Palette,
  Shield,
  User,
  Phone,
  Lock,
  Check,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { THEME_PALETTES, applyThemeColor, updateUserProfile } from '../api';

export default function SettingsModal({ user, onClose, onUserUpdated }) {
  const [activeTab, setActiveTab] = useState('theme'); // 'theme' | 'account'
  const currentTheme = localStorage.getItem('khandal_theme_color') || user?.themeColor || 'blue';
  const [selectedColor, setSelectedColor] = useState(currentTheme);

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  // Live preview when color changes
  const handleSelectColor = (key) => {
    setSelectedColor(key);
    applyThemeColor(key);
  };

  const handleSaveTheme = async () => {
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const res = await updateUserProfile({ themeColor: selectedColor });
      setMessage('Midabka akoonka si guul leh ayaa loo kaydiyey!');
      if (onUserUpdated && res.user) {
        onUserUpdated(res.user);
      }
    } catch (err) {
      setError(err.message || 'Khalad ayaa dhacay.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    if (newPassword) {
      if (newPassword !== confirmPassword) {
        setError('Password-ka cusub iyo kan xaqiijinta isma laha.');
        setSaving(false);
        return;
      }
      if (!currentPassword) {
        setError('Fadlan geli password-kaaga hore si aad cusub u sameysato.');
        setSaving(false);
        return;
      }
    }

    try {
      const payload = {
        fullName,
        phone,
        themeColor: selectedColor,
      };
      if (newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }

      const res = await updateUserProfile(payload);
      setMessage('Xogta akoonkaaga si guul leh ayaa loo cusbooneysiiyey!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      if (onUserUpdated && res.user) {
        onUserUpdated(res.user);
      }
    } catch (err) {
      setError(err.message || 'Khalad ayaa dhacay.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-card" style={{ maxWidth: '580px', maxHeight: '90vh', overflowY: 'auto' }}>
        {/* Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: 'var(--primary-light)',
                border: '1px solid var(--primary-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--primary)',
              }}
            >
              <Settings size={20} />
            </div>
            <div>
              <h2 className="modal-title" style={{ fontSize: '18px' }}>
                Settings / Habayn
              </h2>
              <p style={{ fontSize: '12px', color: '#64748b', margin: 0 }}>
                Midabka muuqaalka & xogta akoonkaaga
              </p>
            </div>
          </div>
          <button className="modal-close" onClick={onClose} title="Close / Xidh">
            <X size={20} />
          </button>
        </div>

        {/* Status alerts */}
        {message && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '8px',
              background: '#ecfdf5',
              border: '1px solid #a7f3d0',
              color: '#065f46',
              fontSize: '12.5px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '16px',
            }}
          >
            <CheckCircle2 size={16} />
            <span>{message}</span>
          </div>
        )}
        {error && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '8px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#991b1b',
              fontSize: '12.5px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '16px',
            }}
          >
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {/* Tab Switcher */}
        <div
          style={{
            display: 'flex',
            background: '#f1f5f9',
            borderRadius: '10px',
            padding: '4px',
            gap: '4px',
            marginBottom: '20px',
          }}
        >
          <button
            type="button"
            className="btn btn-sm"
            style={{
              flex: 1,
              justifyContent: 'center',
              background: activeTab === 'theme' ? '#ffffff' : 'transparent',
              color: activeTab === 'theme' ? 'var(--primary)' : '#64748b',
              fontWeight: activeTab === 'theme' ? 800 : 600,
              boxShadow: activeTab === 'theme' ? 'var(--shadow-xs)' : 'none',
              borderRadius: '8px',
              border: 'none',
              padding: '8px',
              gap: '6px',
            }}
            onClick={() => setActiveTab('theme')}
          >
            <Palette size={15} />
            <span>Theme Color / Midabka</span>
          </button>

          <button
            type="button"
            className="btn btn-sm"
            style={{
              flex: 1,
              justifyContent: 'center',
              background: activeTab === 'account' ? '#ffffff' : 'transparent',
              color: activeTab === 'account' ? 'var(--primary)' : '#64748b',
              fontWeight: activeTab === 'account' ? 800 : 600,
              boxShadow: activeTab === 'account' ? 'var(--shadow-xs)' : 'none',
              borderRadius: '8px',
              border: 'none',
              padding: '8px',
              gap: '6px',
            }}
            onClick={() => setActiveTab('account')}
          >
            <Shield size={15} />
            <span>Account / Akoonka</span>
          </button>
        </div>

        {/* 1. THEME COLOR TAB */}
        {activeTab === 'theme' && (
          <div>
            <div style={{ marginBottom: '14px' }}>
              <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
                Dooro Midabka Aad Jeceshahay (Custom Admin Theme)
              </div>
              <p style={{ fontSize: '12px', color: '#64748b', margin: '2px 0 0 0' }}>
                Dooro midabka ku habboon maamulkaaga. Nidaamku wuxuu si toos ah u bedelayaa badhamada, liisaska iyo qoraallada muhiimka ah.
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
                gap: '12px',
                marginBottom: '20px',
              }}
            >
              {Object.values(THEME_PALETTES).map((pal) => {
                const isSelected = selectedColor === pal.key;
                return (
                  <div
                    key={pal.key}
                    onClick={() => handleSelectColor(pal.key)}
                    style={{
                      border: isSelected ? `2.5px solid ${pal.primary}` : '1.5px solid #e2e8f0',
                      borderRadius: '12px',
                      padding: '12px 10px',
                      cursor: 'pointer',
                      textAlign: 'center',
                      background: isSelected ? pal.primaryLight : '#ffffff',
                      transition: 'all 0.15s ease',
                      position: 'relative',
                      boxShadow: isSelected ? `0 4px 12px ${pal.glow}` : 'none',
                    }}
                  >
                    {isSelected && (
                      <div
                        style={{
                          position: 'absolute',
                          top: '6px',
                          right: '6px',
                          background: pal.primary,
                          color: 'white',
                          borderRadius: '50%',
                          width: '18px',
                          height: '18px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Check size={12} />
                      </div>
                    )}
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        background: pal.primary,
                        margin: '0 auto 8px auto',
                        boxShadow: `0 2px 8px ${pal.glow}`,
                      }}
                    />
                    <div
                      style={{
                        fontSize: '11.5px',
                        fontWeight: isSelected ? 800 : 700,
                        color: isSelected ? pal.primary : '#334155',
                      }}
                    >
                      {pal.name.split(' ')[0]}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Live Preview Bar */}
            <div
              style={{
                padding: '14px',
                borderRadius: '12px',
                background: 'var(--primary-light)',
                border: '1.5px dashed var(--primary-border)',
                marginBottom: '20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              <div>
                <div style={{ fontSize: '11px', color: 'var(--primary)', fontWeight: 800, textTransform: 'uppercase' }}>
                  Live Theme Preview
                </div>
                <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
                  {THEME_PALETTES[selectedColor]?.name}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <span
                  style={{
                    padding: '4px 10px',
                    borderRadius: '6px',
                    background: 'var(--primary)',
                    color: '#ffffff',
                    fontSize: '11.5px',
                    fontWeight: 700,
                  }}
                >
                  Primary
                </span>
                <span
                  style={{
                    padding: '4px 10px',
                    borderRadius: '6px',
                    background: '#ffffff',
                    border: '1px solid var(--primary-border)',
                    color: 'var(--primary)',
                    fontSize: '11.5px',
                    fontWeight: 700,
                  }}
                >
                  Accent
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Cancel / Ka Noqo
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSaveTheme}
                disabled={saving}
                style={{ fontWeight: 700 }}
              >
                <Sparkles size={15} />
                <span>{saving ? 'Saving...' : 'Save Theme / Kaydi Midabka'}</span>
              </button>
            </div>
          </div>
        )}

        {/* 2. ACCOUNT & SECURITY TAB */}
        {activeTab === 'account' && (
          <form onSubmit={handleSaveAccount}>
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '12px' }}>
              <div className="form-group">
                <label className="form-label">Full Name / Magaca Buuxa *</label>
                <input
                  type="text"
                  className="form-input"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Phone / Taleefan</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="+252 61..."
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
              <div className="form-group">
                <label className="form-label">Username</label>
                <input
                  type="text"
                  className="form-input"
                  value={`@${user?.username || ''}`}
                  disabled
                  style={{ background: '#f1f5f9', color: '#64748b', cursor: 'not-allowed' }}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Role / Doorka</label>
                <input
                  type="text"
                  className="form-input"
                  value={
                    user?.role === 'superadmin'
                      ? 'Super Admin (Owner)'
                      : user?.role === 'qandal_admin'
                      ? 'Branch Admin (Maamule)'
                      : 'Staff / Shaqaale'
                  }
                  disabled
                  style={{ background: '#f1f5f9', color: '#64748b', cursor: 'not-allowed' }}
                />
              </div>
            </div>

            <div
              style={{
                borderTop: '1.5px solid #e2e8f0',
                paddingTop: '16px',
                marginTop: '10px',
                marginBottom: '16px',
              }}
            >
              <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a', marginBottom: '4px' }}>
                Change Password / Bedel Password-ka (Ikhtiyaari)
              </div>
              <p style={{ fontSize: '11.5px', color: '#64748b', margin: '0 0 12px 0' }}>
                Haddii aadan rabin inaad bedesho password-ka, meelahan bannaanka ka tag.
              </p>

              <div className="form-group">
                <label className="form-label">Current Password / Password-ka Hore</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="Geli password-kaaga hadda jira"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">New Password / Password Cusub</label>
                  <input
                    type="password"
                    className="form-input"
                    placeholder="Ugu yaraan 6 xaraf"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Confirm Password / Xaqiiji</label>
                  <input
                    type="password"
                    className="form-input"
                    placeholder="Ku celi password-ka"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Cancel / Ka Noqo
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
                style={{ fontWeight: 700 }}
              >
                {saving ? 'Saving...' : 'Save Changes / Kaydi'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
