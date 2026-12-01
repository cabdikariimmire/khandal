import React, { useState } from 'react';
import {
  Settings,
  Palette,
  Shield,
  User,
  Phone,
  MapPin,
  Lock,
  Check,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  QrCode,
  Copy,
  Download,
  Printer,
  Globe,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { THEME_PALETTES, applyThemeColor, updateUserProfile } from '../api';
import { useLanguage } from '../utils/i18n';

const publicAppOrigin = import.meta.env.VITE_PUBLIC_APP_URL || window.location.origin;

export default function SettingsView({ user, qandal, onUserUpdated }) {
  const { lang, setLang, t } = useLanguage();
  const isSuperAdmin = user?.role === 'superadmin';
  const [activeTab, setActiveTab] = useState(isSuperAdmin ? 'account' : 'theme');
  const currentTheme = isSuperAdmin ? 'blue' : (user?.themeColor || qandal?.themeColor || localStorage.getItem('khandal_theme_color') || 'blue');
  const [selectedColor, setSelectedColor] = useState(currentTheme);

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || qandal?.phone || '');
  const [address, setAddress] = useState(qandal?.address || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [storefrontBaseUrl, setStorefrontBaseUrl] = useState(() => {
    const stored = localStorage.getItem('khandal_storefront_base_url');
    // Replace an old localhost QR URL automatically in local development.
    if (!stored || /localhost|127\.0\.0\.1/.test(stored)) return publicAppOrigin;
    return stored;
  });
  const storefrontUrl = qandal?.code
    ? `${storefrontBaseUrl.replace(/\/+$/, '')}/?qandal=${encodeURIComponent(qandal.code)}`
    : '';

  const saveStorefrontBaseUrl = (value) => {
    setStorefrontBaseUrl(value);
    localStorage.setItem('khandal_storefront_base_url', value);
  };

  const copyStorefrontUrl = async () => {
    try {
      await navigator.clipboard.writeText(storefrontUrl);
      setMessage('Link-ga qandalka waa la koobiyeeyey.');
    } catch {
      setError('Link-ga lama koobiyeeyn; fadlan gacanta ka copy-garee.');
    }
  };

  const downloadQr = () => {
    const svg = document.getElementById('qandal-storefront-qr');
    if (!svg) return;
    const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${qandal?.code || 'qandal'}-qr.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Live preview when color changes (only for Qandal admin/staff)
  const handleSelectColor = (key) => {
    if (isSuperAdmin) return;
    setSelectedColor(key);
    applyThemeColor(key);
  };

  const handleSaveTheme = async () => {
    if (isSuperAdmin) return;
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const res = await updateUserProfile({ themeColor: selectedColor });
      if (user?.role === 'qandal_admin') {
        setMessage(`Midabka rasmiga ah ee nidaamka qandalka '${qandal?.name || ''}' iyo admin section-ka si guul leh ayaa loo kaydiyey!`);
      } else {
        setMessage('Midabka akoonkaaga si guul leh ayaa loo kaydiyey!');
      }
      if (onUserUpdated && res.user) {
        onUserUpdated(res.user, res.qandal);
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
        address,
      };
      if (!isSuperAdmin) {
        payload.themeColor = selectedColor;
      }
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
        onUserUpdated(res.user, res.qandal);
      }
    } catch (err) {
      setError(err.message || 'Khalad ayaa dhacay.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: '960px', margin: '0 auto' }}>
      {/* Page Header */}
      <div className="card-header" style={{ marginBottom: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '46px',
              height: '46px',
              borderRadius: '14px',
              background: 'var(--primary-light)',
              border: '1px solid var(--primary-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--primary)',
            }}
          >
            <Settings size={24} />
          </div>
          <div>
            <h1 className="card-title">Settings / Habayn</h1>
            <p className="card-subtitle">
              {isSuperAdmin
                ? 'Habaynta akoonkaaga maamulka guud ee nidaamka (Platform account & security)'
                : 'Habaynta akoonkaaga iyo midabka ERP-ga ee gaarka kuu ah (Personal settings & theme)'}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs (Only visible for Qandal Admin/Staff - Super Admin has 1 fixed design) */}
      {!isSuperAdmin && (
        <div
          style={{
            display: 'flex',
            gap: '8px',
            borderBottom: '2px solid #e2e8f0',
            marginBottom: '24px',
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('theme')}
            style={{
              padding: '12px 20px',
              background: 'none',
              border: 'none',
              borderBottom: activeTab === 'theme' ? '3px solid var(--primary)' : '3px solid transparent',
              color: activeTab === 'theme' ? 'var(--primary)' : '#64748b',
              fontWeight: activeTab === 'theme' ? 800 : 600,
              fontSize: '14px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '-2px',
            }}
          >
            <Palette size={17} />
            <span>{lang === 'so' ? 'Midabka & Luqadda' : 'Theme & Language'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('account')}
            style={{
              padding: '12px 20px',
              background: 'none',
              border: 'none',
              borderBottom: activeTab === 'account' ? '3px solid var(--primary)' : '3px solid transparent',
              color: activeTab === 'account' ? 'var(--primary)' : '#64748b',
              fontWeight: activeTab === 'account' ? 800 : 600,
              fontSize: '14px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '-2px',
            }}
          >
            <User size={17} />
            <span>{lang === 'so' ? 'Xogta Akoonka' : 'Account Info'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('qr')}
            style={{
              padding: '12px 20px',
              background: 'none',
              border: 'none',
              borderBottom: activeTab === 'qr' ? '3px solid var(--primary)' : '3px solid transparent',
              color: activeTab === 'qr' ? 'var(--primary)' : '#64748b',
              fontWeight: activeTab === 'qr' ? 800 : 600,
              fontSize: '14px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '-2px',
            }}
          >
            <QrCode size={17} />
            <span>{lang === 'so' ? 'Dalabka QR-ka' : 'QR Order'}</span>
          </button>
        </div>
      )}

      {/* Alerts */}
      {message && (
        <div
          style={{
            padding: '14px 18px',
            background: '#ecfdf5',
            border: '1px solid #a7f3d0',
            color: '#065f46',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontSize: '14px',
            fontWeight: 700,
            marginBottom: '20px',
          }}
        >
          <CheckCircle2 size={18} color="#059669" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div
          style={{
            padding: '14px 18px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontSize: '14px',
            fontWeight: 700,
            marginBottom: '20px',
          }}
        >
          <AlertCircle size={18} color="#dc2626" />
          <span>{error}</span>
        </div>
      )}

      {!isSuperAdmin && activeTab === 'qr' && (
        <div className="card qr-settings-card" style={{ padding: '28px' }}>
          <div style={{ marginBottom: '22px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <QrCode size={21} color="var(--primary)" /> QR Code-ka Dalabka Online-ka
            </h3>
            <p style={{ fontSize: '13.5px', color: '#64748b', lineHeight: 1.5 }}>
              QR-kan ku dheji dukaankaaga. Macmiilku markuu scan-gareeyo wuxuu arki doonaa oo keliya alaabta {qandal?.name || 'qandalkaaga'}, kadibna dalabku wuxuu kusoo dhacayaa Website Orders isagoo Pending ah.
            </p>
          </div>

          <div className="qr-settings-layout">
            <div className="qr-print-area">
              <QRCodeSVG id="qandal-storefront-qr" value={storefrontUrl || 'https://khandal.local'} size={240} level="H" includeMargin />
              <strong>{qandal?.name}</strong>
              <span>Scan si aad u dalbato</span>
            </div>
            <div className="qr-settings-info">
              <label className="form-label">URL-ka ay telefoonadu geli karaan</label>
              <input
                className="form-input"
                value={storefrontBaseUrl}
                onChange={(event) => saveStorefrontBaseUrl(event.target.value.trim())}
                placeholder="https://website-kaaga.com"
                style={{ marginBottom: '9px' }}
              />
              <div className="qr-url-box">{storefrontUrl}</div>
              <p>
                Link-kan waa mid gaar u ah qandalkaaga. Haddii aad local ku shaqaynayso, `localhost` telefoonka kama shaqaynayo; geli IP-ga computer-ka, tusaale <strong>http://192.168.100.86:3000</strong>. Computer-ka iyo telefoonku waa inay isku Wi‑Fi ku jiraan.
              </p>
              <div className="qr-actions">
                <button type="button" className="btn btn-primary" onClick={downloadQr}><Download size={16} /> Download QR</button>
                <button type="button" className="btn btn-secondary" onClick={() => window.print()}><Printer size={16} /> Print</button>
                <button type="button" className="btn btn-secondary" onClick={copyStorefrontUrl}><Copy size={16} /> Copy link</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 1: Theme Color & Language (Only for Qandal Admin - Superadmin has fixed royal blue) */}
      {!isSuperAdmin && activeTab === 'theme' && (
        <div className="card" style={{ padding: '28px' }}>
          {/* Language Preference Box */}
          <div style={{ marginBottom: '28px', padding: '18px 20px', background: '#f8fafc', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: 800, fontSize: '15px', color: '#0f172a', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Globe size={18} color="var(--primary)" />
              <span>{lang === 'so' ? 'Luqadda Nidaamka' : 'System Language'}</span>
            </div>
            <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '14px' }}>
              {lang === 'so'
                ? 'Dooro luqadda aad rabto in nidaamka iyo menu-yada kugu muuqdaan (hal luqad oo nadiif ah).'
                : 'Choose your preferred language for menus and navigation (clean single-language interface).'}
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              <div
                id="btn-settings-lang-en"
                onClick={() => setLang('en')}
                style={{
                  padding: '14px 18px',
                  borderRadius: '12px',
                  border: lang === 'en' ? '2.5px solid var(--primary)' : '1.5px solid #cbd5e1',
                  background: lang === 'en' ? 'var(--primary-light, #f0f9ff)' : '#ffffff',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  transition: 'all 0.15s ease',
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, fontSize: '14px', color: '#0f172a' }}>English</div>
                  <div style={{ fontSize: '12px', color: '#64748b' }}>Dashboard, Sales, Inventory...</div>
                </div>
                {lang === 'en' && <Check size={18} color="var(--primary)" strokeWidth={3} />}
              </div>

              <div
                id="btn-settings-lang-so"
                onClick={() => setLang('so')}
                style={{
                  padding: '14px 18px',
                  borderRadius: '12px',
                  border: lang === 'so' ? '2.5px solid var(--primary)' : '1.5px solid #cbd5e1',
                  background: lang === 'so' ? 'var(--primary-light, #f0f9ff)' : '#ffffff',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  transition: 'all 0.15s ease',
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, fontSize: '14px', color: '#0f172a' }}>Soomaali</div>
                  <div style={{ fontSize: '12px', color: '#64748b' }}>Dulmar, Iibka, Alaabta...</div>
                </div>
                {lang === 'so' && <Check size={18} color="var(--primary)" strokeWidth={3} />}
              </div>
            </div>
          </div>

          <div style={{ marginBottom: '22px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
              {user?.role === 'qandal_admin'
                ? (lang === 'so'
                    ? `Midabka Rasmiga ah ee Nidaamka Qandalka (${qandal?.name || 'Qandalkaaga'})`
                    : `Official Theme Color for (${qandal?.name || 'Your Branch'})`)
                : (lang === 'so'
                    ? 'Dooro Midabka Gaarka ah ee ERP-gaaga'
                    : 'Choose your personal ERP theme color')}
            </h3>
            <p style={{ fontSize: '13.5px', color: '#64748b', lineHeight: 1.5 }}>
              {user?.role === 'qandal_admin'
                ? (lang === 'so'
                    ? 'Admin kasta wuxuu dooran karaa midabka u gaarka ah nidaamkiisa. Midabka aad doorato wuxuu u noqonayaa midabka rasmiga ah ee admin section-kaaga iyo guud ahaan nidaamka qandalkan.'
                    : 'Each administrator can select a branded color for their branch. The selected color applies across the admin dashboard and navigation.')
                : (lang === 'so'
                    ? 'Midabkani wuxuu si gaar ah ugu kaydsamayaa akoonkaaga maamule.'
                    : 'This color is saved for your user account.')}
            </p>
          </div>

          <div
            className="settings-theme-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
              gap: '14px',
              marginBottom: '28px',
            }}
          >
            {Object.values(THEME_PALETTES).map((palette) => {
              const isSelected = selectedColor === palette.key;
              return (
                <div
                  key={palette.key}
                  onClick={() => handleSelectColor(palette.key)}
                  style={{
                    border: isSelected ? `2.5px solid ${palette.primary}` : '1.5px solid #e2e8f0',
                    background: isSelected ? palette.primaryLight : '#ffffff',
                    borderRadius: '14px',
                    padding: '16px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    boxShadow: isSelected ? `0 8px 20px -6px ${palette.glow}` : '0 1px 3px rgba(0,0,0,0.05)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        background: palette.primary,
                        boxShadow: `0 0 10px ${palette.glow}`,
                        border: '2px solid #ffffff',
                      }}
                    />
                    {isSelected && (
                      <span
                        style={{
                          background: palette.primary,
                          color: '#ffffff',
                          padding: '2px 8px',
                          borderRadius: '9999px',
                          fontSize: '11px',
                          fontWeight: 800,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '3px',
                        }}
                      >
                        <Check size={12} strokeWidth={3} /> Active
                      </span>
                    )}
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '13.5px', color: '#0f172a' }}>
                      {palette.name}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                      Primary: {palette.primary}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live Preview Box */}
          <div
            style={{
              padding: '16px 20px',
              background: 'var(--primary-light)',
              border: '1px solid var(--primary-border)',
              borderRadius: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '24px',
            }}
          >
            <div>
              <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--primary)' }}>
                Aragtida Tooska ah (Live Theme Preview)
              </div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                Badhamada, sidebar-ka, iyo calaamadaha nidaamka ayaa hadda qaadanaya midabkan.
              </div>
            </div>
            <button type="button" className="btn btn-primary" style={{ pointerEvents: 'none' }}>
              Button Preview
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSaveTheme}
              disabled={saving}
              style={{ minWidth: '170px', padding: '10px 20px', fontSize: '14px' }}
            >
              {saving ? 'La kaydinayaa...' : 'Kaydi Midabka / Save Theme'}
            </button>
          </div>
        </div>
      )}

      {/* Tab 2: Account Info & Password */}
      {(isSuperAdmin || activeTab === 'account') && (
        <form onSubmit={handleSaveAccount} className="card" style={{ padding: '28px' }}>
          <div style={{ marginBottom: '22px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
              Xogta Akoonka & Furaha Sirta ah (Account Details & Password)
            </h3>
            <p style={{ fontSize: '13.5px', color: '#64748b' }}>
              Wax ka beddel magacaaga, taleefankaaga, ama dib u cusbooneysii password-kaaga.
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px', marginBottom: '18px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Magaca Buuxa (Full Name) *</label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: '36px' }}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
                <User size={16} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Taleefanka (Phone Number)</label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: '36px' }}
                  placeholder="+252 61 ..."
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                <Phone size={16} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              </div>
            </div>
          </div>

          {/* Goobta / Cinwaanka Qandalka (Receipt Address) */}
          {!isSuperAdmin && (
            <div className="form-group" style={{ marginBottom: '18px' }}>
              <label className="form-label">
                Cinwaanka / Goobta Ganacsiga (Receipt Address)
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: '36px' }}
                  placeholder="Tusaale: Suuqa Bakaaraha, Muqdisho / Degmada Wadajir"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
                <MapPin size={16} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              </div>
              <p style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>
                Cinwaankani wuxuu si toos ah uga muuqanayaa madaxa rasiidhada (Receipt &amp; Invoice) ee dukaankaaga.
              </p>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px', marginBottom: '24px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Username (Ma beddeli kartid)</label>
              <input
                type="text"
                className="form-input"
                value={`@${user?.username}`}
                disabled
                style={{ background: '#f1f5f9', cursor: 'not-allowed', color: '#64748b', fontWeight: 700 }}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Doorka (Role)</label>
              <input
                type="text"
                className="form-input"
                value={user?.role === 'superadmin' ? 'Super Admin' : user?.role === 'qandal_admin' ? 'Qandal Admin' : 'Staff / Shaqaale'}
                disabled
                style={{ background: '#f1f5f9', cursor: 'not-allowed', color: '#64748b', fontWeight: 700 }}
              />
            </div>
          </div>

          {/* Change Password Section */}
          <div
            style={{
              borderTop: '1px solid #e2e8f0',
              paddingTop: '20px',
              marginTop: '10px',
              marginBottom: '24px',
            }}
          >
            <h4 style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Lock size={16} color="var(--primary)" />
              Beddel Password-ka (Change Password)
            </h4>
            <p style={{ fontSize: '12.5px', color: '#64748b', marginBottom: '16px' }}>
              Haddii aadan rabin inaad password-ka bedesho, meelahan bannaanka iska dhaaf.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '14px' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Password-ka Hore</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="••••••••"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Password-ka Cusub (min 6)</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Xaqiiji Password-ka Cusub</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving}
              style={{ minWidth: '180px', padding: '10px 20px', fontSize: '14px' }}
            >
              {saving ? 'La keydinayaa...' : 'Kaydi Xogta / Save Changes'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
