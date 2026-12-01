import React, { useState } from 'react';
import {
  CalendarDays,
  Calendar,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Phone,
  MessageSquare,
  DollarSign,
  User,
  Building,
  Check,
  X,
  Plus,
  ArrowRight,
  Filter,
} from 'lucide-react';
import { useLanguage } from '../utils/i18n';

export default function DebtTimelineCalendar({
  debts = [],
  onPayDebt,
  onUpdateDueDate,
}) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const [timelineFilter, setTimelineFilter] = useState('all'); // 'all' | 'today' | 'overdue' | 'week' | 'month'
  const [editingDebtId, setEditingDebtId] = useState(null);
  const [newDueDate, setNewDueDate] = useState('');

  // Helper date functions
  const isToday = (dateStr) => {
    if (!dateStr) return false;
    const d = new Date(dateStr);
    const today = new Date();
    return (
      d.getFullYear() === today.getFullYear() &&
      d.getMonth() === today.getMonth() &&
      d.getDate() === today.getDate()
    );
  };

  const isOverdue = (dateStr, status) => {
    if (!dateStr || status === 'cleared') return false;
    const d = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(d);
    target.setHours(0, 0, 0, 0);
    return target < today;
  };

  const isThisWeek = (dateStr) => {
    if (!dateStr) return false;
    const d = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const endOfWeek = new Date(today);
    endOfWeek.setDate(today.getDate() + 7);
    return d >= today && d <= endOfWeek;
  };

  const isThisMonth = (dateStr) => {
    if (!dateStr) return false;
    const d = new Date(dateStr);
    const today = new Date();
    return d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
  };

  // Debts due today and overdue
  const todayDueDebts = debts.filter(
    (d) => d.status !== 'cleared' && d.dueDate && isToday(d.dueDate)
  );

  const overdueDebts = debts.filter(
    (d) => isOverdue(d.dueDate, d.status)
  );

  // Filter debts according to timelineFilter
  const filteredTimelineDebts = debts.filter((d) => {
    if (timelineFilter === 'today') return d.dueDate && isToday(d.dueDate) && d.status !== 'cleared';
    if (timelineFilter === 'overdue') return isOverdue(d.dueDate, d.status);
    if (timelineFilter === 'week') return d.dueDate && isThisWeek(d.dueDate) && d.status !== 'cleared';
    if (timelineFilter === 'month') return d.dueDate && isThisMonth(d.dueDate);
    return d.dueDate; // 'all' with due dates
  });

  // Sort by dueDate ascending (earliest/overdue first)
  const sortedDebtsWithDueDate = [...filteredTimelineDebts].sort((a, b) => {
    return new Date(a.dueDate) - new Date(b.dueDate);
  });

  // Group debts by date string (YYYY-MM-DD)
  const groupedDebts = sortedDebtsWithDueDate.reduce((groups, debt) => {
    const dateKey = new Date(debt.dueDate).toISOString().split('T')[0];
    if (!groups[dateKey]) groups[dateKey] = [];
    groups[dateKey].push(debt);
    return groups;
  }, {});

  // Debts without due date
  const undatedDebts = debts.filter((d) => !d.dueDate && d.status !== 'cleared');

  // Relative status text
  const getDueBadge = (dateStr, status) => {
    if (status === 'cleared') {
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
            fontWeight: 800,
            border: '1px solid #a7f3d0',
          }}
        >
          <CheckCircle2 size={11} color="#059669" />
          {isEn ? 'Cleared' : 'La Bixiyey'}
        </span>
      );
    }

    if (isToday(dateStr)) {
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '4px 10px',
            borderRadius: '9999px',
            background: '#fef3c7',
            color: '#b45309',
            fontSize: '11.5px',
            fontWeight: 800,
            border: '1.5px solid #f59e0b',
            boxShadow: '0 0 10px rgba(245, 158, 11, 0.3)',
            animation: 'pulse 2s infinite',
          }}
        >
          <Clock size={12} color="#b45309" />
          {isEn ? 'DUE TODAY' : 'MAANTA'}
        </span>
      );
    }

    const d = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    d.setHours(0, 0, 0, 0);
    const diffDays = Math.round((d.getTime() - today.getTime()) / (1000 * 3600 * 24));

    if (diffDays < 0) {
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
            fontWeight: 800,
            border: '1px solid #fecaca',
          }}
        >
          <AlertTriangle size={11} color="#dc2626" />
          {isEn ? `Overdue ${Math.abs(diffDays)}d` : `Dhaafay (${Math.abs(diffDays)}m)`}
        </span>
      );
    }

    if (diffDays === 1) {
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '3px 8px',
            borderRadius: '9999px',
            background: '#eff6ff',
            color: '#1d4ed8',
            fontSize: '11px',
            fontWeight: 700,
            border: '1px solid #bfdbfe',
          }}
        >
          <Clock size={11} color="#2563eb" />
          {isEn ? 'Tomorrow' : 'Berri'}
        </span>
      );
    }

    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          padding: '3px 8px',
          borderRadius: '9999px',
          background: '#f8fafc',
          color: '#475569',
          fontSize: '11px',
          fontWeight: 700,
          border: '1px solid #e2e8f0',
        }}
      >
        <Calendar size={11} color="#64748b" />
        {isEn ? `${diffDays}d left` : `${diffDays}m ka dhiman`}
      </span>
    );
  };

  const formatHeaderDate = (dateStr) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString(isEn ? 'en-US' : 'so-SO', {
        weekday: 'long',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div style={{ marginTop: '16px' }}>
      {/* 1. TOP NOTIFICATION / ALERT BANNER (Directly requested by user) */}
      {todayDueDebts.length > 0 && (
        <div
          style={{
            background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
            border: '2px solid #f59e0b',
            borderRadius: '16px',
            padding: '18px 22px',
            marginBottom: '20px',
            boxShadow: '0 4px 14px rgba(245, 158, 11, 0.15)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '12px',
                  background: '#f59e0b',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 8px rgba(245, 158, 11, 0.4)',
                  flexShrink: 0,
                }}
              >
                <CalendarDays size={24} />
              </div>
              <div>
                <div style={{ fontSize: '16px', fontWeight: 800, color: '#92400e', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>
                    {isEn
                      ? 'Reminder: Debts due for payment today'
                      : 'Xusuusin: Ballamo bixin oo maanta la gaaray'}
                  </span>
                  <span
                    style={{
                      background: '#b45309',
                      color: '#fff',
                      fontSize: '11px',
                      padding: '2px 8px',
                      borderRadius: '9999px',
                      fontWeight: 800,
                    }}
                  >
                    {todayDueDebts.length}
                  </span>
                </div>
                <div style={{ fontSize: '13.5px', color: '#78350f', marginTop: '6px', lineHeight: 1.6 }}>
                  {todayDueDebts.map((d, index) => (
                    <div
                      key={d._id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        flexWrap: 'wrap',
                        marginTop: index > 0 ? '4px' : '0',
                      }}
                    >
                      <span>• <strong>{d.partyName}</strong>:</span>
                      <strong style={{ color: '#b45309', fontSize: '14px' }}>${Number(d.remainingAmount || 0).toFixed(2)}</strong>
                      {d.partyPhone && (
                        <span style={{ fontSize: '12px', color: '#92400e' }}>
                          ({d.partyPhone})
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onPayDebt && onPayDebt(d)}
                        style={{
                          background: '#059669',
                          color: '#ffffff',
                          border: 'none',
                          padding: '3px 10px',
                          borderRadius: '6px',
                          fontSize: '11.5px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {isEn ? 'Pay' : 'Bixi'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setTimelineFilter('today')}
              style={{
                background: '#b45309',
                color: '#ffffff',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '10px',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <span>{isEn ? `View Today (${todayDueDebts.length})` : `Maanta (${todayDueDebts.length})`}</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* OVERDUE ALERT BANNER */}
      {overdueDebts.length > 0 && timelineFilter !== 'today' && (
        <div
          style={{
            background: '#fef2f2',
            border: '1.5px solid #fecaca',
            borderRadius: '14px',
            padding: '12px 16px',
            marginBottom: '14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <AlertTriangle size={18} color="#dc2626" />
            <div style={{ fontSize: '13px', color: '#991b1b', fontWeight: 700 }}>
              {isEn
                ? `${overdueDebts.length} overdue debts ($${overdueDebts.reduce((sum, d) => sum + (d.remainingAmount || 0), 0).toFixed(2)})`
                : `${overdueDebts.length} deymood oo dhaafay ($${overdueDebts.reduce((sum, d) => sum + (d.remainingAmount || 0), 0).toFixed(2)})`}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTimelineFilter('overdue')}
            style={{
              background: '#dc2626',
              color: '#ffffff',
              border: 'none',
              padding: '6px 12px',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {isEn ? `Overdue (${overdueDebts.length})` : `Dhaafay (${overdueDebts.length})`}
          </button>
        </div>
      )}

      {/* 2. 1-LINE TIMELINE FILTER BAR */}
      <div className="debt-calendar-filter-bar card">
        <div className="debt-calendar-chips-scroll">
          {[
            { key: 'all', label: isEn ? 'All' : 'Dhammaan', count: debts.filter((d) => d.dueDate).length },
            { key: 'today', label: isEn ? 'Today' : 'Maanta', count: todayDueDebts.length, highlight: true },
            { key: 'overdue', label: isEn ? 'Overdue' : 'Dhaafay', count: overdueDebts.length, danger: true },
            { key: 'week', label: isEn ? 'Week' : 'Toddobaad', count: debts.filter((d) => d.dueDate && isThisWeek(d.dueDate) && d.status !== 'cleared').length },
            { key: 'month', label: isEn ? 'Month' : 'Bishan', count: debts.filter((d) => d.dueDate && isThisMonth(d.dueDate)).length },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`debt-calendar-chip-btn ${timelineFilter === tab.key ? 'active' : ''}`}
              onClick={() => setTimelineFilter(tab.key)}
              style={{
                color:
                  timelineFilter === tab.key
                    ? '#ffffff'
                    : tab.danger && tab.count > 0
                    ? '#dc2626'
                    : undefined,
              }}
            >
              <span>{tab.label}</span>
              <span
                className="debt-calendar-chip-count"
                style={{
                  background:
                    timelineFilter === tab.key
                      ? 'rgba(255,255,255,0.24)'
                      : tab.danger && tab.count > 0
                      ? '#fee2e2'
                      : tab.highlight && tab.count > 0
                      ? '#fef3c7'
                      : '#e2e8f0',
                  color:
                    timelineFilter === tab.key
                      ? '#ffffff'
                      : tab.danger && tab.count > 0
                      ? '#dc2626'
                      : tab.highlight && tab.count > 0
                      ? '#b45309'
                      : '#475569',
                }}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* 3. TIMELINE AGENDA LIST (Grouped by Date) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {Object.keys(groupedDebts).length === 0 ? (
          <div className="card" style={{ padding: '32px 20px', textAlign: 'center', color: '#64748b' }}>
            <CalendarDays size={36} color="#94a3b8" style={{ margin: '0 auto 10px' }} />
            <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#334155', marginBottom: '4px' }}>
              {isEn ? 'No scheduled debts' : 'Wax ballan ah lama helin'}
            </h3>
            <p style={{ fontSize: '12.5px', color: '#64748b', maxWidth: '360px', margin: '0 auto' }}>
              {isEn
                ? 'Debts with a due date will appear in this schedule.'
                : 'Deymaha leh taariikh ballan ayaa halkan ka soo baxaya.'}
            </p>
          </div>
        ) : (
          Object.keys(groupedDebts).map((dateKey) => {
            const dateDebts = groupedDebts[dateKey];
            const isDateCurrentToday = isToday(dateKey);
            const isDatePast = isOverdue(dateKey, 'active');

            return (
              <div
                key={dateKey}
                style={{
                  background: '#ffffff',
                  borderRadius: '16px',
                  border: isDateCurrentToday ? '2px solid #f59e0b' : '1px solid #e2e8f0',
                  boxShadow: isDateCurrentToday ? '0 4px 16px rgba(245, 158, 11, 0.12)' : 'var(--shadow-sm)',
                  overflow: 'hidden',
                }}
              >
                {/* Date Group Header */}
                <div
                  style={{
                    padding: '14px 20px',
                    background: isDateCurrentToday
                      ? 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)'
                      : isDatePast
                      ? '#fef2f2'
                      : '#f8fafc',
                    borderBottom: '1px solid #e2e8f0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Calendar size={18} color={isDateCurrentToday ? '#b45309' : isDatePast ? '#dc2626' : '#2563eb'} />
                    <span style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>
                      {formatHeaderDate(dateKey)}
                    </span>
                    {getDueBadge(dateKey, 'active')}
                  </div>

                  <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#64748b' }}>
                    Wadarta Maalintan:{' '}
                    <strong style={{ color: '#0f172a', fontSize: '13.5px' }}>
                      ${dateDebts.reduce((sum, d) => sum + (d.remainingAmount || 0), 0).toFixed(2)}
                    </strong>{' '}
                    ({dateDebts.length} qof)
                  </div>
                </div>

                {/* Debt Cards for this date */}
                <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {dateDebts.map((debt) => {
                    const isCustomer = debt.type === 'customer_debt';
                    const paidPercent =
                      debt.originalAmount > 0
                        ? Math.min(100, Math.round(((debt.originalAmount - debt.remainingAmount) / debt.originalAmount) * 100))
                        : 100;

                    return (
                      <div
                        key={debt._id}
                        style={{
                          padding: '14px 16px',
                          borderRadius: '12px',
                          border: '1px solid #f1f5f9',
                          background: '#fcfcfd',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '14px',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        {/* Party & Reason */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: '220px' }}>
                          <div
                            style={{
                              width: '40px',
                              height: '40px',
                              borderRadius: '10px',
                              background: isCustomer ? '#eff6ff' : '#fffbeb',
                              color: isCustomer ? '#2563eb' : '#d97706',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 800,
                              fontSize: '15px',
                            }}
                          >
                            {isCustomer ? <User size={20} /> : <Building size={20} />}
                          </div>
                          <div>
                            <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
                              {debt.partyName}
                            </div>
                            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                              {debt.title} {isCustomer ? '• (Macmiil)' : '• (Supplier)'}
                            </div>
                          </div>
                        </div>

                        {/* Phone & Contact Shortcuts */}
                        <div style={{ minWidth: '150px' }}>
                          <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Xiriirka:</div>
                          {debt.partyPhone ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '3px' }}>
                              <a
                                href={`tel:${debt.partyPhone}`}
                                style={{
                                  fontSize: '12.5px',
                                  fontWeight: 700,
                                  color: '#0f172a',
                                  textDecoration: 'none',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                }}
                              >
                                <Phone size={12} color="#059669" />
                                {debt.partyPhone}
                              </a>
                              <a
                                href={`https://wa.me/${debt.partyPhone.replace(/\D/g, '')}?text=${encodeURIComponent(
                                  `Asc ${debt.partyName}, waxaan kugu xusuusinaynaa ballantii bixinta deynta ee ahayd maanta oo lacagteedu tahay $${Number(debt.remainingAmount || 0).toFixed(2)}. Mahadsanid.`
                                )}`}
                                target="_blank"
                                rel="noreferrer"
                                title="Fariin WhatsApp u dir macmiilka"
                                style={{
                                  padding: '3px 7px',
                                  borderRadius: '6px',
                                  background: '#dcfce7',
                                  color: '#166534',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  textDecoration: 'none',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                }}
                              >
                                <MessageSquare size={11} />
                                WA
                              </a>
                            </div>
                          ) : (
                            <span style={{ fontSize: '12px', color: '#94a3b8' }}>Taleefan la'aan</span>
                          )}
                        </div>

                        {/* Balance & Progress */}
                        <div style={{ minWidth: '160px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                            <span style={{ color: '#64748b' }}>Hadhaaga:</span>
                            <span style={{ fontWeight: 800, color: '#dc2626', fontSize: '13.5px' }}>
                              ${Number(debt.remainingAmount || 0).toFixed(2)}
                            </span>
                          </div>
                          <div
                            style={{
                              width: '140px',
                              height: '6px',
                              background: '#e2e8f0',
                              borderRadius: '9999px',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                width: `${paidPercent}%`,
                                height: '100%',
                                background: paidPercent === 100 ? '#059669' : 'var(--primary)',
                                borderRadius: '9999px',
                              }}
                            />
                          </div>
                          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '3px' }}>
                            {paidPercent}% la bixiyey ($
                            {(Number(debt.originalAmount || 0) - Number(debt.remainingAmount || 0)).toFixed(2)} / ${Number(debt.originalAmount || 0).toFixed(2)})
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {debt.status !== 'cleared' && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => onPayDebt && onPayDebt(debt)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                padding: '7px 12px',
                                fontSize: '12.5px',
                                fontWeight: 700,
                              }}
                            >
                              <DollarSign size={13} />
                              <span>Bixi Deynta</span>
                            </button>
                          )}

                          {editingDebtId === debt._id ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <input
                                type="date"
                                className="form-input"
                                value={newDueDate}
                                onChange={(e) => setNewDueDate(e.target.value)}
                                style={{ height: '32px', fontSize: '11px', padding: '4px' }}
                              />
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => {
                                  if (onUpdateDueDate) onUpdateDueDate(debt._id, newDueDate);
                                  setEditingDebtId(null);
                                }}
                                style={{ padding: '6px 8px' }}
                              >
                                <Check size={12} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => setEditingDebtId(null)}
                                style={{ padding: '6px 8px' }}
                              >
                                <X size={12} />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                setEditingDebtId(debt._id);
                                setNewDueDate(
                                  debt.dueDate ? new Date(debt.dueDate).toISOString().split('T')[0] : ''
                                );
                              }}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '7px 10px',
                                fontSize: '12px',
                                color: '#475569',
                              }}
                              title="Bedel taariikhda ballanta"
                            >
                              <Clock size={12} />
                              <span>Bedel Ballanta</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}

        {/* 4. UNDATED DEBTS SECTION (Ballan La'aan) */}
        {undatedDebts.length > 0 && timelineFilter === 'all' && (
          <div
            style={{
              background: '#f8fafc',
              borderRadius: '16px',
              border: '1px dashed #cbd5e1',
              padding: '18px 20px',
              marginTop: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Clock size={16} color="#64748b" />
                <span style={{ fontSize: '14px', fontWeight: 800, color: '#334155' }}>
                  Deymaha Aan Lahayn Taariikh Ballan ah ({undatedDebts.length})
                </span>
              </div>
              <span style={{ fontSize: '12px', color: '#64748b' }}>
                Wadarta: ${undatedDebts.reduce((sum, d) => sum + (d.remainingAmount || 0), 0).toFixed(2)}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {undatedDebts.slice(0, 5).map((debt) => (
                <div
                  key={debt._id}
                  style={{
                    background: '#ffffff',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '10px',
                  }}
                >
                  <div>
                    <strong style={{ fontSize: '13px', color: '#0f172a' }}>{debt.partyName}</strong>
                    <span style={{ fontSize: '12px', color: '#64748b', marginLeft: '8px' }}>
                      ({debt.title})
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 800, color: '#dc2626' }}>
                      ${Number(debt.remainingAmount || 0).toFixed(2)}
                    </span>

                    {editingDebtId === debt._id ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <input
                          type="date"
                          className="form-input"
                          value={newDueDate}
                          onChange={(e) => setNewDueDate(e.target.value)}
                          style={{ height: '30px', fontSize: '11px', padding: '3px' }}
                        />
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            if (onUpdateDueDate) onUpdateDueDate(debt._id, newDueDate);
                            setEditingDebtId(null);
                          }}
                          style={{ padding: '4px 6px' }}
                        >
                          <Check size={12} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setEditingDebtId(null)}
                          style={{ padding: '4px 6px' }}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setEditingDebtId(debt._id);
                          setNewDueDate('');
                        }}
                        style={{ fontSize: '11.5px', padding: '4px 8px' }}
                      >
                        + Dhig Ballan
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
