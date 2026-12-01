import React, { useState, useEffect } from 'react';
import {
  ClipboardList,
  RefreshCw,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Info,
  ShieldCheck,
  Building2,
  User,
  Activity,
  Calendar,
  Clock,
  Laptop,
} from 'lucide-react';
import { apiFetch } from '../api';

export default function AuditLogsView() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [error, setError] = useState('');

  const fetchLogs = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');

    try {
      const res = await apiFetch('/api/superadmin/audit-logs');
      if (res.success && Array.isArray(res.data)) {
        setLogs(res.data);
      } else {
        setLogs([]);
      }
    } catch (err) {
      setError(err.message || 'Khalad ayaa ku yimid soo dejinta audit logs-ka.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  // Filter logs
  const filteredLogs = logs.filter((log) => {
    const matchesFilter =
      activeFilter === 'all' ||
      (activeFilter === 'create' && log.actionType === 'create') ||
      (activeFilter === 'update' && log.actionType === 'update') ||
      (activeFilter === 'status' && log.actionType === 'status') ||
      (activeFilter === 'security' && log.actionType === 'security');

    if (!matchesFilter) return false;

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (log.description && log.description.toLowerCase().includes(q)) ||
      (log.action && log.action.toLowerCase().includes(q)) ||
      (log.targetName && log.targetName.toLowerCase().includes(q)) ||
      (log.targetType && log.targetType.toLowerCase().includes(q)) ||
      (log.performedBy && log.performedBy.toLowerCase().includes(q))
    );
  });

  const getSeverityBadge = (severity) => {
    switch (severity) {
      case 'success':
        return (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '3px 8px',
              borderRadius: '9999px',
              background: '#ecfdf5',
              color: '#065f46',
              fontSize: '11px',
              fontWeight: 700,
              border: '1px solid #a7f3d0',
            }}
          >
            <CheckCircle2 size={11} color="#059669" />
            Guul
          </span>
        );
      case 'warning':
        return (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '3px 8px',
              borderRadius: '9999px',
              background: '#fffbeb',
              color: '#92400e',
              fontSize: '11px',
              fontWeight: 700,
              border: '1px solid #fde68a',
            }}
          >
            <AlertTriangle size={11} color="#d97706" />
            Digniin
          </span>
        );
      case 'critical':
        return (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '3px 8px',
              borderRadius: '9999px',
              background: '#fef2f2',
              color: '#991b1b',
              fontSize: '11px',
              fontWeight: 700,
              border: '1px solid #fecaca',
            }}
          >
            <AlertTriangle size={11} color="#dc2626" />
            Critical
          </span>
        );
      default:
        return (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '3px 8px',
              borderRadius: '9999px',
              background: '#eff6ff',
              color: '#1e40af',
              fontSize: '11px',
              fontWeight: 700,
              border: '1px solid #bfdbfe',
            }}
          >
            <Info size={11} color="#2563eb" />
            Info
          </span>
        );
    }
  };

  const getTargetIcon = (targetType) => {
    if (targetType === 'Qandal') {
      return <Building2 size={13} color="#2563eb" />;
    }
    if (targetType === 'User') {
      return <User size={13} color="#7c3aed" />;
    }
    return <Laptop size={13} color="#059669" />;
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('so-SO', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  // Stats
  const createCount = logs.filter((l) => l.actionType === 'create').length;
  const updateCount = logs.filter((l) => l.actionType === 'update').length;
  const statusCount = logs.filter((l) => l.actionType === 'status').length;

  return (
    <div>
      {/* Header */}
      <div className="card-header" style={{ marginBottom: '20px' }}>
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
            <ClipboardList size={24} />
          </div>
          <div>
            <h1 className="card-title">Audit Logs &amp; Platform Activities</h1>
            <p className="card-subtitle">
              Diiwaanka tooska ah ee dhammaan waxqabadyada, isbeddellada qandallada, iyo amniga nidaamka
            </p>
          </div>
        </div>

        <button
          id="btn-refresh-audit-logs"
          type="button"
          className="btn btn-secondary"
          onClick={() => fetchLogs(true)}
          disabled={loading || refreshing}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '9px 16px',
            fontSize: '13px',
            fontWeight: 700,
          }}
        >
          <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          <span>{refreshing ? 'Cusboonaysiinayaa...' : 'Cusboonaysii (Refresh)'}</span>
        </button>
      </div>

      {/* Mini Stats Banner */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '14px',
          marginBottom: '20px',
        }}
      >
        <div
          style={{
            background: '#ffffff',
            padding: '16px 18px',
            borderRadius: '14px',
            border: '1px solid #e2e8f0',
            boxShadow: 'var(--shadow-sm)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              background: '#eff6ff',
              color: '#2563eb',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Activity size={20} />
          </div>
          <div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>{logs.length}</div>
            <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Wadarta Dhacdooyinka (Total)</div>
          </div>
        </div>

        <div
          style={{
            background: '#ffffff',
            padding: '16px 18px',
            borderRadius: '14px',
            border: '1px solid #e2e8f0',
            boxShadow: 'var(--shadow-sm)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              background: '#ecfdf5',
              color: '#059669',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <CheckCircle2 size={20} />
          </div>
          <div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>{createCount}</div>
            <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Abuuritaannada (Created)</div>
          </div>
        </div>

        <div
          style={{
            background: '#ffffff',
            padding: '16px 18px',
            borderRadius: '14px',
            border: '1px solid #e2e8f0',
            boxShadow: 'var(--shadow-sm)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              background: '#f5f3ff',
              color: '#7c3aed',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShieldCheck size={20} />
          </div>
          <div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>{updateCount}</div>
            <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Cusboonaysiinta (Updates)</div>
          </div>
        </div>

        <div
          style={{
            background: '#ffffff',
            padding: '16px 18px',
            borderRadius: '14px',
            border: '1px solid #e2e8f0',
            boxShadow: 'var(--shadow-sm)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              background: '#fffbeb',
              color: '#d97706',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <AlertTriangle size={20} />
          </div>
          <div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>{statusCount}</div>
            <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Xaaladaha (Status/Access)</div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div
        className="card"
        style={{
          padding: '14px 18px',
          marginBottom: '20px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '13px', fontWeight: 700, color: '#475569', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Filter size={15} /> Shaandhay:
          </span>
          {[
            { key: 'all', label: 'Dhammaan (All)' },
            { key: 'create', label: 'Abuurid (Created)' },
            { key: 'update', label: 'Isbeddel (Updated)' },
            { key: 'status', label: 'Xaaladda (Status)' },
            { key: 'security', label: 'Amniga (Security)' },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setActiveFilter(f.key)}
              style={{
                padding: '6px 12px',
                borderRadius: '8px',
                fontSize: '12.5px',
                fontWeight: activeFilter === f.key ? 800 : 600,
                border: activeFilter === f.key ? '1px solid var(--primary)' : '1px solid #e2e8f0',
                background: activeFilter === f.key ? 'var(--primary-light)' : '#ffffff',
                color: activeFilter === f.key ? 'var(--primary)' : '#64748b',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', width: '280px' }}>
          <Search
            size={16}
            style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
          />
          <input
            type="text"
            className="form-input"
            placeholder="Raadi logs-ka..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingLeft: '36px', height: '36px', fontSize: '13px' }}
          />
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div
          style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            padding: '12px 16px',
            borderRadius: '10px',
            fontSize: '13px',
            marginBottom: '16px',
          }}
        >
          {error}
        </div>
      )}

      {/* Logs Table */}
      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: '45px' }}>#</th>
              <th>Hawsha (Action)</th>
              <th>Faahfaahinta (Description)</th>
              <th>Bartilmaameedka (Target)</th>
              <th>Ciddii Samaysay</th>
              <th>Heerka (Severity)</th>
              <th style={{ textAlign: 'right' }}>Taariikhda &amp; Waqtiga</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px' }}>
                    <RefreshCw size={18} className="animate-spin" />
                    <span>Soo dejinayaa audit logs-ka...</span>
                  </div>
                </td>
              </tr>
            ) : filteredLogs.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                  Wax audit log ah lama helin oo shuruudahan buuxiyey.
                </td>
              </tr>
            ) : (
              filteredLogs.map((log, idx) => (
                <tr key={log._id || idx}>
                  <td style={{ fontWeight: 600, color: '#94a3b8', fontSize: '12px' }}>{idx + 1}</td>
                  <td>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        padding: '3px 8px',
                        background: '#f1f5f9',
                        borderRadius: '6px',
                        color: '#334155',
                      }}
                    >
                      {log.action}
                    </span>
                  </td>
                  <td>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a', maxWidth: '380px' }}>
                      {log.description}
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px' }}>
                      {getTargetIcon(log.targetType)}
                      <span style={{ fontWeight: 700, color: '#1e293b' }}>
                        {log.targetName || log.targetType || 'System'}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#475569' }}>
                      {log.performedBy || 'Super Admin'}
                    </div>
                  </td>
                  <td>{getSeverityBadge(log.severity)}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Clock size={12} color="#94a3b8" />
                      {formatDate(log.createdAt)}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
