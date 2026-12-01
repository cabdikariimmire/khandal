import React, { useState } from 'react';
import { Lock, User, AlertCircle, ArrowRight, HardHat, Building2, Eye, EyeOff, ShieldCheck, CheckCircle2, Sparkles } from 'lucide-react';
import { apiFetch, setAuthData, getOfflineAuthUsers } from '../api';

export default function Login({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (!navigator.onLine) {
        throw new Error('OFFLINE_NETWORK');
      }

      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });

      if (res.success) {
        setAuthData(res.token, res.user, res.qandal);
        onLoginSuccess(res.user, res.qandal);
        return;
      }
    } catch (err) {
      const isNetworkFail =
        !navigator.onLine ||
        err.message === 'OFFLINE_NETWORK' ||
        err.name === 'TypeError' ||
        String(err.message || '').toLowerCase().includes('failed to fetch') ||
        String(err.message || '').toLowerCase().includes('network');

      if (isNetworkFail) {
        const offlineUsers = getOfflineAuthUsers();
        const cached = offlineUsers[username.trim().toLowerCase()];

        if (cached && cached.user) {
          const hoursElapsed = Math.max(0, (Date.now() - (cached.cachedAt || Date.now())) / (1000 * 60 * 60));
          if (hoursElapsed > 72) {
            setError('Muddadii 3-da maalmood (72 saac) ee offline-ka ahayd way dhammaatay. Fadlan internet ku xir si aad u gasho.');
            return;
          }
          setAuthData(cached.token, cached.user, cached.qandal);
          onLoginSuccess(cached.user, cached.qandal);
          return;
        }

        setError('Internet ma jiro. User-kan kuma keydsana computer-ka qaab offline ah. Fadlan internet ku xir marka ugu horeysa.');
        return;
      }

      setError(err.message || 'Khalad ayaa dhacay xilliga soo galitaanka.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page-container">
      {/* Dynamic Ambient Blur Glows */}
      <div className="login-ambient-orb orb-1" />
      <div className="login-ambient-orb orb-2" />

      {/* Main Luxury Glass Shell */}
      <div className="login-split-card">
        {/* Left Side: Brand & Value Showcase (Desktop & Tablet) */}
        <div className="login-showcase-panel">
          <div className="login-showcase-top">
            <div className="login-showcase-brand">
              <div className="login-showcase-logo">
                <HardHat size={26} color="#ffffff" strokeWidth={2.4} />
              </div>
              <div>
                <h2 className="login-showcase-title">Al Nuur Construction</h2>
                <span className="login-showcase-badge">Enterprise ERP</span>
              </div>
            </div>

            <p className="login-showcase-desc">
              Nidaamka rasmiga ah ee maamulka qalabka dhismaha, bakhaarrada, xisaabaadka, iyo iibka tooska ah.
            </p>
          </div>

          <div className="login-features-list">
            <div className="login-feature-item">
              <div className="login-feature-icon-box">
                <Building2 size={16} />
              </div>
              <div className="login-feature-text">
                <strong>Bakhaarka &amp; Stock-ga</strong>
                <span>Alwaax, biraha, tuubooyinka &amp; shamiitada</span>
              </div>
            </div>

            <div className="login-feature-item">
              <div className="login-feature-icon-box">
                <Sparkles size={16} />
              </div>
              <div className="login-feature-text">
                <strong>POS Casri ah &amp; Qiima Dhimis</strong>
                <span>Kaash, amaah, iyo dalabyo degdeg ah</span>
              </div>
            </div>

            <div className="login-feature-item">
              <div className="login-feature-icon-box">
                <ShieldCheck size={16} />
              </div>
              <div className="login-feature-text">
                <strong>Deymaha &amp; Faa&apos;iidada Nadiifka ah</strong>
                <span>Xisaabinta COGS &amp; ballamaha bixinta</span>
              </div>
            </div>
          </div>

          <div className="login-showcase-bottom">
            <div className="login-quote-card">
              <div className="login-quote-tag">Hufnaan &amp; Degdeg</div>
              <p className="login-quote-text">
                &ldquo;Dhisid mustaqbal adag oo leh maamul hufan oo lagu kalsoonaan karo.&rdquo;
              </p>
            </div>
          </div>
        </div>

        {/* Right Side: Authentication Form Panel */}
        <div className="login-form-panel">
          {/* Mobile-Only Header */}
          <div className="login-mobile-brand-header">
            <div className="login-mobile-logo">
              <HardHat size={24} color="#ffffff" strokeWidth={2.4} />
            </div>
            <div>
              <h2 className="login-mobile-title">Al Nuur Construction</h2>
              <span className="login-mobile-sub">Nidaamka Qalabka Dhismaha</span>
            </div>
          </div>

          <div className="login-form-intro">
            <h1 className="login-form-heading">Ku Soo Dhawoow 👋</h1>
            <p className="login-form-subheading">
              Geli macluumaadkaaga si aad u gasho nidaamka maamulka.
            </p>
          </div>

          {error && (
            <div className="login-error-alert">
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="login-form">
            <div className="form-group">
              <label className="login-field-label" htmlFor="input-username">
                Username ama Email
              </label>
              <div className="login-field-wrapper">
                <User size={18} className="login-field-icon" />
                <input
                  id="input-username"
                  type="text"
                  className="login-input-modern"
                  placeholder="Geli username ama email..."
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label className="login-field-label" htmlFor="input-password" style={{ margin: 0 }}>
                  Password-ka (Sirta)
                </label>
              </div>
              <div className="login-field-wrapper">
                <Lock size={18} className="login-field-icon" />
                <input
                  id="input-password"
                  type={showPassword ? 'text' : 'password'}
                  className="login-input-modern"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="login-password-toggle-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  title={showPassword ? 'Qari password-ka' : 'Muuji password-ka'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <div className="login-remember-row">
              <label className="login-remember-label">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="login-remember-checkbox"
                />
                <span>I xusuuso (Remember me)</span>
              </label>
            </div>

            <button
              id="btn-login-submit"
              type="submit"
              className="login-submit-btn-premium"
              disabled={loading}
            >
              <span>{loading ? 'Fadlan sug...' : 'Soo Gal Nidaamka'}</span>
              <ArrowRight size={18} className="login-btn-arrow" />
            </button>
          </form>

          <div className="login-form-footer">
            <span>&copy; {new Date().getFullYear()} Al Nuur Construction. Xuquuqda way dhowran tahay.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
