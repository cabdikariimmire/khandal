import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Calendar,
  CheckCircle2,
  MessageCircle,
  Phone,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Users,
  Wallet,
} from 'lucide-react';

const initials = (name = '?') =>
  String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] || '')
    .join('')
    .toUpperCase() || '?';

const normalizePhone = (phone = '') => String(phone || '').replace(/\D/g, '');

const defaultFormatMoney = (n) => `$${Number(n || 0).toFixed(2)}`;

export default function CustomersSection({
  customers = [],
  suppliers = [],
  salesHistory = [],
  debts = [],
  onAddCustomer,
  onViewReceipt,
  formatMoney = defaultFormatMoney,
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'debt' | 'suppliers'
  const [selectedId, setSelectedId] = useState(null);

  // Enrich customers with their matched sales, debts & KPIs
  const enrichedCustomers = useMemo(() => {
    const validSales = (salesHistory || []).filter(
      (s) => s && s.status !== 'returned' && s.paymentStatus !== 'returned' && !s.isReturned
    );
    const customerDebtsAll = (debts || []).filter((d) => d && d.type === 'customer_debt');

    return (customers || []).map((c) => {
      const cPhone = normalizePhone(c.phone);
      const cName = String(c.name || '').trim().toLowerCase();

      const orders = validSales
        .filter((s) => {
          if (s.customerId && c._id && String(s.customerId) === String(c._id)) return true;
          const sPhone = normalizePhone(s.customerPhone);
          if (cPhone && sPhone && cPhone === sPhone) return true;
          const sName = String(s.customerName || '').trim().toLowerCase();
          if (cName && sName && cName === sName) return true;
          return false;
        })
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

      const matchedDebts = customerDebtsAll
        .filter((d) => {
          if (d.customerId && c._id && String(d.customerId) === String(c._id)) return true;
          const dPhone = normalizePhone(d.partyPhone);
          if (cPhone && dPhone && cPhone === dPhone) return true;
          const dName = String(d.partyName || '').trim().toLowerCase();
          if (cName && dName && cName === dName) return true;
          return false;
        })
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

      const totalSpent = orders.reduce((sum, o) => sum + (Number(o.totalAmount ?? o.total) || 0), 0);
      const totalPaid = orders.reduce((sum, o) => sum + (Number(o.amountPaid) || 0), 0);

      let hasCostData = false;
      const computedProfit = orders.reduce((sum, o) => {
        if (typeof o.totalProfit === 'number') {
          hasCostData = true;
          return sum + o.totalProfit;
        }
        if (typeof o.profit === 'number') {
          hasCostData = true;
          return sum + o.profit;
        }
        const items = Array.isArray(o.items) ? o.items : [];
        let orderCost = 0;
        let orderHasCost = false;
        for (const it of items) {
          const cost = it?.costPrice ?? it?.purchasePrice;
          if (cost !== undefined && cost !== null && cost !== '') {
            orderHasCost = true;
            orderCost += (Number(cost) || 0) * (Number(it.quantity) || 0);
          }
        }
        if (orderHasCost) {
          hasCostData = true;
          return sum + ((Number(o.totalAmount ?? o.total) || 0) - orderCost);
        }
        return sum;
      }, 0);

      const activeDebtFromList = matchedDebts
        .filter((d) => d.status === 'active')
        .reduce((sum, d) => sum + (Number(d.remainingAmount) || 0), 0);
      const debt = Number(c.currentDebt ?? c.debt ?? activeDebtFromList ?? 0) || 0;

      return {
        ...c,
        orders,
        debts: matchedDebts,
        totalOrders: orders.length,
        totalSpent,
        totalPaid,
        netProfit: hasCostData ? computedProfit : null,
        debt,
      };
    });
  }, [customers, salesHistory, debts]);

  const selected = useMemo(
    () => enrichedCustomers.find((c) => c._id === selectedId) || null,
    [enrichedCustomers, selectedId]
  );

  const debtCount = useMemo(
    () => enrichedCustomers.filter((c) => c.debt > 0).length,
    [enrichedCustomers]
  );

  const filteredCustomers = useMemo(() => {
    return enrichedCustomers.filter((c) => {
      if (filter === 'debt' && !(c.debt > 0)) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        c.name?.toLowerCase().includes(q) ||
        c.phone?.toLowerCase().includes(q)
      );
    });
  }, [enrichedCustomers, filter, search]);

  const filteredSuppliers = useMemo(() => {
    if (!search.trim()) return suppliers || [];
    const q = search.toLowerCase();
    return (suppliers || []).filter(
      (s) =>
        s.name?.toLowerCase().includes(q) ||
        s.companyName?.toLowerCase().includes(q) ||
        s.phone?.toLowerCase().includes(q)
    );
  }, [suppliers, search]);

  // 1) FULL-PAGE CUSTOMER PROFILE (Mobile & Desktop Responsive)
  if (selected) {
    const orders = selected.orders || [];
    const waDigits = normalizePhone(selected.phone);

    return (
      <div className="cust-section">
        {/* Back + Quick Contact Bar */}
        <div className="cust-profile-topbar">
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="cust-back-btn"
          >
            <ArrowLeft size={16} />
            <span>Ku noqo Macaamiisha</span>
          </button>

          {selected.phone && (
            <div className="cust-contact-actions">
              <a href={`tel:${selected.phone}`} className="cust-call-btn">
                <Phone size={14} />
                <span>Wac</span>
              </a>
              {waDigits && (
                <a
                  href={`https://wa.me/${waDigits}`}
                  target="_blank"
                  rel="noreferrer"
                  className="cust-wa-btn"
                >
                  <MessageCircle size={14} />
                  <span>WhatsApp</span>
                </a>
              )}
            </div>
          )}
        </div>

        {/* Profile Header + Responsive KPI Strip */}
        <div className="cust-profile-hero">
          <div className="cust-profile-identity">
            <div className="cust-profile-avatar">
              {initials(selected.name)}
            </div>
            <div className="cust-profile-meta">
              <h1 className="cust-profile-name">{selected.name}</h1>
              <p className="cust-profile-phone">
                <Phone size={14} />
                <span>{selected.phone || 'Telefoon ma leh'}</span>
              </p>
            </div>
          </div>

          <div className="cust-kpi-grid">
            <div className="cust-kpi-box">
              <p className="cust-kpi-label">Dalabaadka</p>
              <p className="cust-kpi-value">{selected.totalOrders}</p>
            </div>
            <div className="cust-kpi-box">
              <p className="cust-kpi-label">Wadarta Iibka</p>
              <p className="cust-kpi-value">{formatMoney(selected.totalSpent)}</p>
            </div>
            <div className="cust-kpi-box is-positive">
              <p className="cust-kpi-label">
                {selected.netProfit !== null ? "Faa'iido" : 'La Bixiyey'}
              </p>
              <p className="cust-kpi-value">
                {formatMoney(selected.netProfit !== null ? selected.netProfit : selected.totalPaid)}
              </p>
            </div>
            <div className={`cust-kpi-box ${selected.debt > 0 ? 'is-debt' : ''}`}>
              <p className="cust-kpi-label">Deynta Haray</p>
              <p className="cust-kpi-value">{formatMoney(selected.debt)}</p>
            </div>
          </div>
        </div>

        {/* Debts List (when customer has debt records) */}
        {(selected.debts || []).length > 0 && (
          <div className="cust-orders-card">
            <h2 className="cust-orders-title">
              <Wallet size={17} />
              <span>Diiwaanka Deymaha ({selected.debts.length})</span>
            </h2>

            <div className="cust-orders-list">
              {selected.debts.map((d) => {
                const isActiveDebt = d.status === 'active' && Number(d.remainingAmount || 0) > 0;
                const linkedSale = d.saleId
                  ? (salesHistory || []).find((s) => String(s._id) === String(d.saleId))
                  : null;
                const debtItems = linkedSale?.items || [];
                const handleOpenDebtReceipt = () => {
                  if (!onViewReceipt) return;
                  if (linkedSale) {
                    onViewReceipt(linkedSale);
                    return;
                  }
                  const orig = Number(d.originalAmount || 0);
                  const rem = Number(d.remainingAmount || 0);
                  const paid = Math.max(0, orig - rem);
                  onViewReceipt({
                    _id: d._id,
                    invoiceNumber: `DEYN-${String(d._id || '').slice(-5).toUpperCase()}`,
                    customerName: selected.name,
                    customerPhone: selected.phone || d.partyPhone || '',
                    createdAt: d.createdAt,
                    items: [
                      {
                        productName: d.title || 'Deyn',
                        quantity: 1,
                        unit: 'Deyn',
                        unitPrice: orig,
                        subtotal: orig,
                      },
                    ],
                    totalAmount: orig,
                    amountPaid: paid,
                    debtAmount: rem,
                    paymentStatus:
                      d.status === 'cleared' || rem <= 0
                        ? 'paid'
                        : paid > 0
                        ? 'partial'
                        : 'debt',
                    paymentNote: d.notes || d.title || 'Deyn',
                  });
                };

                return (
                  <div
                    key={d._id}
                    className={`cust-order-item ${onViewReceipt ? 'is-clickable' : ''}`}
                    onClick={handleOpenDebtReceipt}
                  >
                    <div className="cust-order-banner">
                      <span className="cust-order-date">
                        <Calendar size={13} />
                        <span>
                          {d.createdAt ? new Date(d.createdAt).toLocaleDateString() : '-'}
                        </span>
                      </span>
                      <span>
                        {linkedSale?.invoiceNumber ? `#${linkedSale.invoiceNumber} · ` : ''}
                        {isActiveDebt ? 'Deyn Furran' : 'La Bixiyey'}
                      </span>
                    </div>

                    {debtItems.length > 0 && (
                      <div className="cust-order-items-list">
                        {debtItems.map((it, idx) => (
                          <div key={`${d._id}-it-${idx}`} className="cust-order-item-row">
                            <span className="cust-order-item-name">
                              {it.productName || it.name || 'Alaab'}
                              <small className="cust-order-item-qty">
                                {' '}
                                × {it.isAmountSale ? formatMoney(it.amount) : `${it.quantity} ${it.saleUnit || it.unit || ''}`.trim()}
                              </small>
                            </span>
                            <span className="cust-order-item-price">
                              {formatMoney(it.subtotal ?? (Number(it.quantity || 0) * Number(it.unitPrice || 0)))}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="cust-order-footer">
                      <div className="cust-order-footer-left">
                        <span className="cust-order-count">
                          {d.title || 'Deyn'}
                        </span>
                        <strong
                          className="cust-order-total"
                          style={{ color: isActiveDebt ? '#e11d48' : '#047857' }}
                        >
                          {formatMoney(isActiveDebt ? d.remainingAmount : d.originalAmount)}
                        </strong>
                      </div>
                      {onViewReceipt && (
                        <button
                          type="button"
                          className="cust-receipt-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenDebtReceipt();
                          }}
                        >
                          <Receipt size={13} />
                          <span>Rasiidka</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Orders List */}
        <div className="cust-orders-card">
          <h2 className="cust-orders-title">
            <ShoppingBag size={17} />
            <span>Dhammaan Iibka ({orders.length})</span>
          </h2>

          {orders.length === 0 ? (
            <div className="cust-empty-state">
              Weli iib lagama diiwaangelin macmiilkan.
            </div>
          ) : (
            <div className="cust-orders-list">
              {orders.map((o) => {
                const orderTotal = Number(o.totalAmount ?? o.total ?? 0);
                const orderNum = o.invoiceNumber || o.orderNumber || String(o._id || '').slice(-6);
                const orderItems = Array.isArray(o.items) ? o.items : [];
                return (
                  <div
                    key={o._id || orderNum}
                    className={`cust-order-item ${onViewReceipt ? 'is-clickable' : ''}`}
                    onClick={() => onViewReceipt && onViewReceipt(o)}
                  >
                    <div className="cust-order-banner">
                      <span className="cust-order-date">
                        <Calendar size={13} />
                        <span>
                          {o.createdAt ? new Date(o.createdAt).toLocaleDateString() : '-'}
                        </span>
                      </span>
                      <span>#{orderNum}</span>
                    </div>

                    {orderItems.length > 0 && (
                      <div className="cust-order-items-list">
                        {orderItems.map((it, idx) => (
                          <div key={`${o._id || orderNum}-it-${idx}`} className="cust-order-item-row">
                            <span className="cust-order-item-name">
                              {it.productName || it.name || 'Alaab'}
                              <small className="cust-order-item-qty">
                                {' '}
                                × {it.isAmountSale ? formatMoney(it.amount) : `${it.quantity} ${it.saleUnit || it.unit || ''}`.trim()}
                              </small>
                            </span>
                            <span className="cust-order-item-price">
                              {formatMoney(it.subtotal ?? (Number(it.quantity || 0) * Number(it.unitPrice || 0)))}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="cust-order-footer">
                      <div className="cust-order-footer-left">
                        <span className="cust-order-count">
                          {orderItems.length} shay
                        </span>
                        <strong className="cust-order-total">
                          {formatMoney(orderTotal)}
                        </strong>
                      </div>
                      {onViewReceipt && (
                        <button
                          type="button"
                          className="cust-receipt-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewReceipt(o);
                          }}
                        >
                          <Receipt size={13} />
                          <span>Rasiidka</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 2) CUSTOMERS DIRECTORY VIEW (Compact Filter Chips + 2-Col Mobile / 3-Col Desktop Cards)
  return (
    <div className="cust-section">
      {/* Header + Search + Add Button */}
      <div className="cust-dir-header">
        <div>
          <h1 className="cust-dir-title">Macaamiisha</h1>
          <p className="cust-dir-subtitle">
            Guji macmiil kasta si aad u aragto xogtiisa buuxda.
          </p>
        </div>

        <div className="cust-dir-controls">
          <div className="cust-search-wrap">
            <Search size={16} className="cust-search-icon" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Raadi magac ama telefoon..."
              className="cust-search-input"
            />
          </div>

          {onAddCustomer && (
            <button
              id="btn-open-add-customer"
              type="button"
              className="btn btn-primary cust-add-btn"
              onClick={onAddCustomer}
            >
              <Plus size={16} />
              <span>Macmiil Cusub</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact Single-Row Filter Chips */}
      <div className="cust-filter-chips">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`cust-filter-chip ${filter === 'all' ? 'is-active-primary' : ''}`}
        >
          <Users size={14} />
          <span>Dhammaan ({enrichedCustomers.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setFilter('debt')}
          className={`cust-filter-chip ${filter === 'debt' ? 'is-active-debt' : ''}`}
        >
          <Wallet size={14} />
          <span>Deyn Leh ({debtCount})</span>
        </button>

        {(suppliers || []).length > 0 && (
          <button
            type="button"
            onClick={() => setFilter('suppliers')}
            className={`cust-filter-chip ${filter === 'suppliers' ? 'is-active-primary' : ''}`}
          >
            <Building2 size={14} />
            <span>Suppliers ({suppliers.length})</span>
          </button>
        )}
      </div>

      {/* Suppliers View if selected */}
      {filter === 'suppliers' ? (
        filteredSuppliers.length === 0 ? (
          <div className="cust-empty-state">
            Alaab-qeybiye lagama helin raadintaada.
          </div>
        ) : (
          <div className="cust-cards-grid">
            {filteredSuppliers.map((s) => {
              const payable = Number(s.currentPayable || 0);
              const hasPayable = payable > 0;
              return (
                <div key={s._id} className="cust-card">
                  <div className="cust-card-top">
                    <div className="cust-card-identity">
                      <div className="cust-card-avatar">
                        {initials(s.name)}
                      </div>
                      <div className="cust-card-titles">
                        <h3 className="cust-card-name">{s.name}</h3>
                        <p className="cust-card-phone">
                          {s.companyName || s.phone || 'Xiriir ma leh'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="cust-card-stats is-two-col">
                    <div className="cust-card-stat">
                      <p className="cust-stat-label">Telefoon</p>
                      <p className="cust-stat-value">{s.phone || '-'}</p>
                    </div>
                    <div className="cust-card-stat cust-stat-divider-left">
                      <p className="cust-stat-label">Lagu Leeyahay</p>
                      <p className={`cust-stat-value ${hasPayable ? 'is-rose' : 'is-clean'}`}>
                        {formatMoney(payable)}
                      </p>
                    </div>
                  </div>

                  <div className="cust-card-footer">
                    {hasPayable ? (
                      <span className="cust-status-pill is-debt">
                        <AlertTriangle size={12} /> Lagu leeyahay
                      </span>
                    ) : (
                      <span className="cust-status-pill is-clean">
                        <CheckCircle2 size={12} /> Nadiif
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : filteredCustomers.length === 0 ? (
        <div className="cust-empty-state">
          {search.trim()
            ? 'Macmiil lagama helin raadintaada.'
            : filter === 'debt'
            ? 'Ma jiro macmiil deyn leh.'
            : 'Weli wax macmiil ah lama diiwaangelin.'}
        </div>
      ) : (
        /* Responsive Cards: 2 cols on mobile (compact), 3 cols on desktop (spacious) */
        <div className="cust-cards-grid">
          {filteredCustomers.map((c) => {
            const hasDebt = c.debt > 0;
            return (
              <div
                key={c._id}
                onClick={() => setSelectedId(c._id)}
                className="cust-card is-clickable"
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedId(c._id);
                  }
                }}
              >
                {/* Top: Avatar + Name */}
                <div className="cust-card-top">
                  <div className="cust-card-identity">
                    <div className="cust-card-avatar">
                      {initials(c.name)}
                    </div>
                    <div className="cust-card-titles">
                      <h3 className="cust-card-name">{c.name}</h3>
                      <p className="cust-card-phone">
                        {c.phone || 'Telefoon ma leh'}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight size={16} className="cust-card-arrow" />
                </div>

                {/* Middle: 3-Stat Mini Strip */}
                <div className="cust-card-stats">
                  <div className="cust-card-stat">
                    <p className="cust-stat-label">Dalab</p>
                    <p className="cust-stat-value">{c.totalOrders}</p>
                  </div>
                  <div className="cust-card-stat cust-stat-middle">
                    <p className="cust-stat-label">Wadarta</p>
                    <p className="cust-stat-value">{formatMoney(c.totalSpent)}</p>
                  </div>
                  <div className="cust-card-stat">
                    <p className="cust-stat-label">Deyn</p>
                    <p className={`cust-stat-value ${hasDebt ? 'is-rose' : 'is-clean'}`}>
                      {formatMoney(c.debt)}
                    </p>
                  </div>
                </div>

                {/* Footer: Status Badge */}
                <div className="cust-card-footer">
                  {hasDebt ? (
                    <span className="cust-status-pill is-debt">
                      <AlertTriangle size={12} /> Deyn leh
                    </span>
                  ) : (
                    <span className="cust-status-pill is-clean">
                      <CheckCircle2 size={12} /> Nadiif
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
