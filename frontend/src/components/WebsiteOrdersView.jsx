import React, { useMemo, useState } from 'react';
import { Check, MapPin, Phone, Receipt, ScanLine, Truck, X } from 'lucide-react';
import { apiFetch } from '../api';
import { QRCodeSVG } from 'qrcode.react';

const money = (value) => `$${Number(value || 0).toFixed(2)}`;

const statusMeta = {
  pending: { label: 'Sugaya', color: '#b45309', background: '#fffbeb', border: '#fde68a' },
  processing: { label: 'La maamulayaa', color: '#2563eb', background: '#eff6ff', border: '#bfdbfe' },
  approved: { label: 'La ansixiyey', color: '#047857', background: '#ecfdf5', border: '#a7f3d0' },
  rejected: { label: 'La diiday', color: '#b91c1c', background: '#fef2f2', border: '#fecaca' },
};

export default function WebsiteOrdersView({
  orders,
  loading,
  filter,
  onFilterChange,
  onRefresh,
  onOrderChanged,
  qandal,
}) {
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [approvalForm, setApprovalForm] = useState({ amountPaid: '', paymentNote: '', dueDate: '' });
  const [processing, setProcessing] = useState(false);

  const counts = useMemo(() => ({
    all: orders.length,
    pending: orders.filter((order) => order.status === 'pending' || order.status === 'processing').length,
    approved: orders.filter((order) => order.status === 'approved').length,
    rejected: orders.filter((order) => order.status === 'rejected').length,
  }), [orders]);

  const visibleOrders = useMemo(() => {
    if (filter === 'all') return orders;
    if (filter === 'pending') return orders.filter((order) => order.status === 'pending' || order.status === 'processing');
    return orders.filter((order) => order.status === filter);
  }, [filter, orders]);

  const receiptUrlFor = (order) => {
    const base = localStorage.getItem('khandal_storefront_base_url') || window.location.origin;
    return `${base.replace(/\/+$/, '')}/?qandal=${encodeURIComponent(qandal?.code || '')}&receipt=${encodeURIComponent(order.orderNumber || '')}`;
  };

  const openApproval = (order) => {
    setSelectedOrder(order);
    setApprovalForm({ amountPaid: '', paymentNote: '', dueDate: '' });
  };

  const approveOrder = async (event) => {
    event.preventDefault();
    if (!selectedOrder) return;
    try {
      setProcessing(true);
      const response = await apiFetch(`/api/website/orders/${selectedOrder._id}/approve`, {
        method: 'POST',
        body: JSON.stringify({
          amountPaid: Number(approvalForm.amountPaid || 0),
          paymentNote: approvalForm.paymentNote,
          dueDate: approvalForm.dueDate || null,
        }),
      });
      alert(response.message);
      setSelectedOrder(null);
      await onOrderChanged();
    } catch (error) {
      alert(error.message);
    } finally {
      setProcessing(false);
    }
  };

  const rejectOrder = async (order) => {
    if (!window.confirm(`Ma hubtaa inaad diidayso ${order.orderNumber || 'dalabkan'}?`)) return;
    try {
      setProcessing(true);
      const response = await apiFetch(`/api/website/orders/${order._id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ adminNote: 'Waxaa diiday maamulka qandalka.' }),
      });
      alert(response.message);
      await onOrderChanged();
    } catch (error) {
      alert(error.message);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div>
      <div className="card-header" style={{ flexWrap: 'wrap', gap: '14px' }}>
        <div>
          <h1 className="card-title">Website Orders / Dalabaadka Online-ka</h1>
          <p className="card-subtitle">Dalabaadka ka imanaya website-ka QANDAL — hubi, ansixi, ama diid.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={onRefresh} disabled={loading}>
          {loading ? 'Loading...' : 'Dib u cusboonaysii'}
        </button>
      </div>

      <div className="website-order-filters">
        {[['all', 'Dhammaan'], ['pending', 'Sugaya'], ['approved', 'La ansixiyey'], ['rejected', 'La diiday']].map(([key, label]) => (
          <button key={key} type="button" className={`website-order-filter ${filter === key ? 'active' : ''}`} onClick={() => onFilterChange(key)}>
            {label} <span>{counts[key]}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card" style={{ padding: '42px', textAlign: 'center', color: '#64748b' }}>Dalabaadka waa la soo qaadanayaa...</div>
      ) : visibleOrders.length === 0 ? (
        <div className="card" style={{ padding: '52px 24px', textAlign: 'center', color: '#64748b' }}>
          <Receipt size={38} style={{ opacity: 0.35, marginBottom: '10px' }} />
          <div style={{ fontWeight: 800, color: '#334155' }}>Dalab website ah ma jiro</div>
          <div style={{ marginTop: '5px', fontSize: '13px' }}>Marka macmiilku website-ka ka dalbado, halkan ayuu kasoo muuqanayaa.</div>
        </div>
      ) : (
        <div className="website-orders-grid">
          {visibleOrders.map((order) => {
            const meta = statusMeta[order.status] || statusMeta.pending;
            const isPending = order.status === 'pending';
            return (
              <article className="card website-order-card" key={order._id}>
                <div className="website-order-card-header">
                  <div>
                    <div className="website-order-number">{order.orderNumber || 'Website order'}</div>
                    <div className="website-order-date">{new Date(order.createdAt).toLocaleString()}</div>
                  </div>
                  <span className="website-order-status" style={{ color: meta.color, background: meta.background, borderColor: meta.border }}>
                    {meta.label}
                  </span>
                </div>

                <div className="website-order-customer">
                  <strong>{order.customerName}</strong>
                  <a href={`tel:${order.customerPhone}`}><Phone size={13} /> {order.customerPhone}</a>
                </div>

                <div className="website-order-delivery">
                  {order.deliveryMethod === 'delivery' ? <Truck size={15} /> : <MapPin size={15} />}
                  <span>{order.deliveryMethod === 'delivery' ? `Delivery: ${order.deliveryAddress}` : 'Pickup / Isaga qaadasho'}</span>
                </div>

                <div className="website-order-items">
                  {order.items.map((item, index) => (
                    <div className="website-order-item" key={`${order._id}-${item.productId}-${index}`}>
                      <span>{item.productName} <small>{item.saleUnit || item.unit}</small></span>
                      <span>{item.amount !== null && item.amount !== undefined ? money(item.amount) : `${item.quantity} × ${money(item.unitPrice)}`} = <strong>{money(item.subtotal)}</strong></span>
                    </div>
                  ))}
                </div>

                <div className="website-order-total-row"><span>Wadarta</span><strong>{money(order.totalAmount)}</strong></div>
                {order.customerNote && <div className="website-order-note">“{order.customerNote}”</div>}
                {order.status === 'approved' && <>
                  <div className="website-order-payment">Payment: <strong>{order.paymentStatus}</strong> · Paid {money(order.amountPaid)} · Balance {money(Number(order.totalAmount) - Number(order.amountPaid))}</div>
                  <button type="button" className="btn btn-secondary btn-sm website-receipt-button" onClick={() => setReceiptOrder(order)}><ScanLine size={15} /> QR Receipt</button>
                </>}

                {isPending && (
                  <div className="website-order-actions">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => openApproval(order)} disabled={processing}><Check size={15} /> Ansixi &amp; geli lacag</button>
                    <button type="button" className="btn btn-secondary btn-sm" style={{ color: '#b91c1c' }} onClick={() => rejectOrder(order)} disabled={processing}><X size={15} /> Diid</button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {selectedOrder && (
        <div className="modal-overlay">
          <div className="modal-card website-order-approval-modal">
            <div className="modal-header">
              <div><h2 className="modal-title">Ansixi {selectedOrder.orderNumber}</h2><p className="card-subtitle">Wadarta: <strong>{money(selectedOrder.totalAmount)}</strong></p></div>
              <button type="button" className="modal-close" onClick={() => setSelectedOrder(null)}><X size={20} /></button>
            </div>
            <form onSubmit={approveOrder}>
              <div className="form-group">
                <label className="form-label">Lacagta la bixiyey *</label>
                <input className="form-input" type="number" step="0.01" min="0" max={selectedOrder.totalAmount} value={approvalForm.amountPaid} onChange={(event) => setApprovalForm({ ...approvalForm, amountPaid: event.target.value })} placeholder="0.00" required />
              </div>
              <div className="form-group">
                <label className="form-label">Payment note</label>
                <input className="form-input" value={approvalForm.paymentNote} onChange={(event) => setApprovalForm({ ...approvalForm, paymentNote: event.target.value })} placeholder="Kaash, EVC, deyn..." />
              </div>
              {Number(approvalForm.amountPaid || 0) < Number(selectedOrder.totalAmount) && (
                <div className="form-group"><label className="form-label">Due date (ikhtiyaari)</label><input className="form-input" type="date" value={approvalForm.dueDate} onChange={(event) => setApprovalForm({ ...approvalForm, dueDate: event.target.value })} /></div>
              )}
              <div style={{ padding: '12px', borderRadius: '10px', background: '#f8fafc', color: '#475569', fontSize: '13px', marginBottom: '16px' }}>
                Balance: <strong>{money(Math.max(0, Number(selectedOrder.totalAmount) - Number(approvalForm.amountPaid || 0)))}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}><button type="button" className="btn btn-secondary" onClick={() => setSelectedOrder(null)}>Ka noqo</button><button type="submit" className="btn btn-primary" disabled={processing}>{processing ? 'Waa la ansixinayaa...' : 'Ansixi order-ka'}</button></div>
            </form>
          </div>
        </div>
      )}

      {receiptOrder && (
        <div className="modal-overlay">
          <div className="modal-card website-receipt-modal">
            <div className="modal-header">
              <div><h2 className="modal-title">Receipt QR</h2><p className="card-subtitle">{receiptOrder.orderNumber} — {receiptOrder.customerName}</p></div>
              <button type="button" className="modal-close" onClick={() => setReceiptOrder(null)}><X size={20} /></button>
            </div>
            <div className="website-receipt-qr-wrap"><QRCodeSVG value={receiptUrlFor(receiptOrder)} size={230} includeMargin level="H" /><strong>{qandal?.name}</strong><span>Macmiilku ama admin-ku ha scan-gareeyo</span></div>
            <div className="website-order-items website-receipt-items-list">{receiptOrder.items.map((item, index) => <div className="website-order-item" key={`${item.productId}-${index}`}><span>{item.productName} <small>{item.quantity} {item.saleUnit || item.unit}</small></span><strong>{money(item.subtotal)}</strong></div>)}</div>
            <button type="button" className="btn btn-primary" onClick={() => window.print()}>Print Receipt QR</button>
          </div>
        </div>
      )}
    </div>
  );
}
