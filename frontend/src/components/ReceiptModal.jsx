import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Printer,
  Copy,
  Check,
  X,
  Receipt,
  FileText,
  Building2,
  Phone,
  MapPin,
  Calendar,
  User,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Clock,
  Sparkles,
  RotateCcw,
} from 'lucide-react';

export default function ReceiptModal({ sale, qandal, user, onClose, onApprovePending, onCancelSale, qrValue = '' }) {
  const [format, setFormat] = useState('thermal'); // 'thermal' | 'standard'
  const [copied, setCopied] = useState(false);

  if (!sale) return null;

  const totalAmount = Number(sale.totalAmount || 0);
  const subtotalBeforeDiscount = Number(sale.subtotalBeforeDiscount || totalAmount);
  const itemDiscountTotal = Number(sale.itemDiscountTotal || 0);
  const orderDiscount = Number(sale.orderDiscount || 0);
  const totalDiscountAmount = Number(sale.discountAmount || (itemDiscountTotal + orderDiscount) || 0);
  const amountPaid = Number(sale.amountPaid || 0);
  const debtAmount = Number(sale.debtAmount || 0);
  const items = sale.items || [];
  const invoiceNumber = sale.invoiceNumber || 'INV-0000';
  const customerName = sale.customerName || 'Macmiil Toos ah (Walk-in)';
  const customerPhone = sale.customerPhone || '';
  const cashierName = sale.createdByName || user?.fullName || 'Shaqaalaha';
  const saleDate = sale.createdAt ? new Date(sale.createdAt) : new Date();

  const formattedDate = saleDate.toLocaleDateString('so-SO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const formattedTime = saleDate.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const hoursElapsed = Math.max(0, (Date.now() - saleDate.getTime()) / (1000 * 60 * 60));
  const isOfflineSale = Boolean(sale.isOfflineSale || sale.invoiceNumber?.startsWith('INV-OFF'));
  const isPending = sale.paymentStatus === 'pending';
  const isCancelled = sale.paymentStatus === 'cancelled';
  const canVoid = !isCancelled && (isPending || hoursElapsed <= 24);
  const hoursRemaining = Math.max(0, Math.floor(24 - hoursElapsed));
  const isFullyPaid = sale.paymentStatus === 'paid' || (!isPending && !isCancelled && debtAmount <= 0);
  const isPartial = sale.paymentStatus === 'partial' || (!isPending && !isCancelled && debtAmount > 0 && amountPaid > 0);
  const isDebt = sale.paymentStatus === 'debt' || (!isPending && !isCancelled && !isFullyPaid && !isPartial);
  const statusLabel = isPending
    ? 'PENDING (SUGAYA BIXINTA)'
    : isCancelled
    ? 'LA BAAJIYEY'
    : isFullyPaid
    ? 'LA BIXIYEY (PAID)'
    : isPartial
    ? 'QAYB LA BIXIYEY'
    : 'DEYN (UNPAID)';

  const storePhone = qandal?.phone || user?.phone || '+252 61 5551234';
  const storeAddress = qandal?.address || 'Suuqa Bakaaraha, Muqdisho';

  // Copy plain text receipt to share via WhatsApp / SMS
  const handleCopyText = () => {
    let text = `*${qandal?.name || 'NUUR KHANDAL'}*\n`;
    text += `Tel: ${storePhone}\n`;
    text += `Rasiid #: ${invoiceNumber}\n`;
    text += `Taariikh: ${formattedDate} ${formattedTime}\n`;
    text += `Macmiilka: ${customerName}\n`;
    if (isOfflineSale) {
      text += `[OFFLINE SALE • SUGAYA SYNC]\n`;
    }
    text += `--------------------------------\n`;
    items.forEach((it, idx) => {
      const lineTotal = Number(it.lineTotalAfterItemDiscount ?? it.subtotal ?? 0);
      const itemDisc = Number(it.discountAmount || 0);
      text += `${idx + 1}. ${it.productName} (${it.quantity} ${it.unit || 'xab'} x $${Number(it.unitPrice || 0).toFixed(2)}) = $${lineTotal.toFixed(2)}${itemDisc > 0 ? ` [Dhimis: -$${itemDisc.toFixed(2)}]` : ''}\n`;
    });
    text += `--------------------------------\n`;
    if (totalDiscountAmount > 0) {
      text += `WADARTA ALAABTA: $${subtotalBeforeDiscount.toFixed(2)}\n`;
      if (itemDiscountTotal > 0) text += `QIIMA DHIMIS GAAR AH: -$${itemDiscountTotal.toFixed(2)}\n`;
      if (orderDiscount > 0) text += `QIIMA DHIMIS GUUD: -$${orderDiscount.toFixed(2)}\n`;
    }
    text += `WADARTA GUUD: $${totalAmount.toFixed(2)}\n`;
    text += `LA BIXIYEY: $${amountPaid.toFixed(2)}\n`;
    if (debtAmount > 0) {
      text += `DEYN KU HADHAY: $${debtAmount.toFixed(2)}\n`;
    }
    text += `Xaaladda: ${statusLabel}\n`;
    text += `Mahadsanid! Mar kale soo dhawoow.`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="modal-overlay receipt-modal-overlay">
      <div className="modal-card receipt-modal-card" style={{ maxWidth: format === 'thermal' ? '460px' : '720px' }}>
        {/* TOP CONTROLS (Hidden on print) */}
        <div className="receipt-modal-controls no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
                border: '1px solid #bfdbfe',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#2563eb',
              }}
            >
              <Receipt size={22} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h2 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  Rasiidka Iibka
                </h2>
                {isOfflineSale && (
                  <span className="badge badge-warning" style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px' }}>
                    OFFLINE SALE • SUGAYA SYNC
                  </span>
                )}
              </div>
              <p style={{ fontSize: '12px', color: '#64748b', margin: 0 }}>
                {invoiceNumber} &bull; {formattedDate}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {/* Format toggle: Thermal vs A4 */}
            <div className="receipt-format-switcher">
              <button
                type="button"
                className={`receipt-format-btn ${format === 'thermal' ? 'active' : ''}`}
                onClick={() => setFormat('thermal')}
                title="POS Thermal Slip (80mm)"
              >
                <Receipt size={14} />
                <span>Thermal (80mm)</span>
              </button>
              <button
                type="button"
                className={`receipt-format-btn ${format === 'standard' ? 'active' : ''}`}
                onClick={() => setFormat('standard')}
                title="Standard Invoice (A4)"
              >
                <FileText size={14} />
                <span>Qaansheegad (A4)</span>
              </button>
            </div>

            <button
              className="modal-close"
              onClick={onClose}
              title="Xir"
              style={{ marginLeft: '4px' }}
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* PRINTABLE RECEIPT CONTAINER */}
        <div id="printable-receipt" className={`printable-receipt-wrapper receipt-format-${format}`}>
          {isCancelled && (
            <div style={{
              background: '#fef2f2',
              border: '1.5px solid #fca5a5',
              color: '#b91c1c',
              padding: '8px 12px',
              borderRadius: '8px',
              marginBottom: '12px',
              textAlign: 'center',
              fontWeight: 800,
              fontSize: '12.5px',
            }}>
              ⚠️ IIBKAN WAA LA BAAJIYEY / DIB BAA LOO CELIYEY (ALAABTU WAXAY KU LAABATAY STOCK-GA)
              {sale.cancelReason ? <div style={{ fontSize: '11.5px', fontWeight: 600, marginTop: '2px' }}>Sababta: {sale.cancelReason}</div> : null}
            </div>
          )}

          {/* ==================================================== */}
          {/* 1. THERMAL POS SLIP (80mm) DESIGN */}
          {/* ==================================================== */}
          {format === 'thermal' && (
            <div className="receipt-thermal-paper">
              {/* Zigzag top edge visual */}
              <div className="thermal-zigzag-top" />

              <div className="thermal-content">
                {/* Store Header */}
                <div className="thermal-header">
                  <div className="thermal-logo-badge">
                    {(qandal?.name || 'NK').slice(0, 2).toUpperCase()}
                  </div>
                  <h1 className="thermal-store-name">{qandal?.name || 'Nuur Khandal Trading'}</h1>
                  <p className="thermal-store-sub">Qalabka Dhismaha & Ganacsiga Guud</p>
                  <div className="thermal-store-meta">
                    <div>
                      <MapPin size={11} style={{ display: 'inline', marginRight: '3px' }} />
                      {storeAddress}
                    </div>
                    <div>
                      <Phone size={11} style={{ display: 'inline', marginRight: '3px' }} />
                      {storePhone}
                    </div>
                  </div>
                </div>

                <div className="thermal-divider-double" />

                {/* Receipt Meta */}
                <div className="thermal-meta-grid">
                  <div className="thermal-meta-row">
                    <span className="thermal-meta-label">Rasiid #:</span>
                    <span className="thermal-meta-val bold">{invoiceNumber}</span>
                  </div>
                  <div className="thermal-meta-row">
                    <span className="thermal-meta-label">Taariikh:</span>
                    <span className="thermal-meta-val">{formattedDate} &bull; {formattedTime}</span>
                  </div>
                  <div className="thermal-meta-row">
                    <span className="thermal-meta-label">Macmiilka:</span>
                    <span className="thermal-meta-val bold">{customerName}</span>
                  </div>
                  {customerPhone && (
                    <div className="thermal-meta-row">
                      <span className="thermal-meta-label">Taleefan:</span>
                      <span className="thermal-meta-val">{customerPhone}</span>
                    </div>
                  )}
                  <div className="thermal-meta-row">
                    <span className="thermal-meta-label">Qasnajiga:</span>
                    <span className="thermal-meta-val">{cashierName}</span>
                  </div>
                  <div className="thermal-meta-row">
                    <span className="thermal-meta-label">Xaaladda:</span>
                    <span
                      className={`thermal-status-pill ${
                        isPending ? 'pending' : isCancelled ? 'debt' : isFullyPaid ? 'paid' : isPartial ? 'partial' : 'debt'
                      }`}
                    >
                      {isPending ? 'PENDING (SUGAYA)' : isCancelled ? 'LA BAAJIYEY' : isFullyPaid ? 'LA BIXIYEY' : isPartial ? 'QAYB LA BIXIYEY' : 'DEYN'}
                    </span>
                  </div>
                  {isOfflineSale && (
                    <div className="thermal-meta-row" style={{ marginTop: '4px' }}>
                      <span className="badge badge-warning" style={{ display: 'inline-block', width: '100%', textAlign: 'center', fontSize: '10px', fontWeight: 800 }}>
                        OFFLINE SALE • SUGAYA SYNC
                      </span>
                    </div>
                  )}
                </div>

                <div className="thermal-divider-dashed" />

                {/* Items Table */}
                <table className="thermal-items-table">
                  <thead>
                    <tr>
                      <th style={{ textAlign: 'left', width: '50%' }}>Alaabta</th>
                      <th style={{ textAlign: 'center', width: '22%' }}>Xaddiga</th>
                      <th style={{ textAlign: 'right', width: '28%' }}>Wadarta</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((it, idx) => {
                      const lineDisplayTotal = Number(it.lineTotalAfterItemDiscount ?? it.subtotal ?? 0);
                      const itemDisc = Number(it.discountAmount || 0);
                      return (
                        <tr key={idx}>
                          <td>
                            <div className="thermal-item-name">{it.productName}</div>
                            <div className="thermal-item-rate">
                              ${Number(it.unitPrice || 0).toFixed(2)} / {it.unit || 'Xabbo'}
                            </div>
                            {itemDisc > 0 && (
                              <div className="thermal-item-rate" style={{ color: '#059669', fontWeight: 700 }}>
                                Dhimis: -${itemDisc.toFixed(2)}
                              </div>
                            )}
                          </td>
                          <td style={{ textAlign: 'center', fontWeight: 700 }}>
                            {it.quantity} {it.unit || ''}
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 800 }}>
                            ${lineDisplayTotal.toFixed(2)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                <div className="thermal-divider-dashed" />

                {/* Calculation Totals */}
                <div className="thermal-totals-section">
                  <div className="thermal-total-row">
                    <span>Wadarta Alaabta:</span>
                    <span className="bold">${subtotalBeforeDiscount.toFixed(2)}</span>
                  </div>
                  {itemDiscountTotal > 0 && (
                    <div className="thermal-total-row">
                      <span>Qiima Dhimis Gaar ah:</span>
                      <span className="bold" style={{ color: '#059669' }}>-${itemDiscountTotal.toFixed(2)}</span>
                    </div>
                  )}
                  {orderDiscount > 0 && (
                    <div className="thermal-total-row">
                      <span>Qiima Dhimis Guud:</span>
                      <span className="bold" style={{ color: '#059669' }}>-${orderDiscount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="thermal-total-row paid-row">
                    <span>Lacagta La Bixiyey:</span>
                    <span className="bold">${amountPaid.toFixed(2)}</span>
                  </div>
                  {debtAmount > 0 && (
                    <div className="thermal-total-row debt-row">
                      <span>Deyn Ku Hadhay:</span>
                      <span className="bold">${debtAmount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="thermal-divider-solid" />
                  <div className="thermal-grand-total">
                    <span>WADARTA GUUD:</span>
                    <span className="grand-price">${totalAmount.toFixed(2)}</span>
                  </div>
                </div>

                {sale.paymentNote && (
                  <div className="thermal-note-box">
                    <strong>Xusuusin:</strong> {sale.paymentNote}
                  </div>
                )}

                {/* QR & Footer */}
                {qrValue && (
                  <div className="thermal-receipt-qr">
                    <QRCodeSVG value={qrValue} size={68} includeMargin level="M" />
                    <span>Scan receipt</span>
                  </div>
                )}

                <div className="thermal-footer">
                  <div className="thermal-footer-thanks">★ Waad Ku Mahadsan Tahay Macaamilkaaga! ★</div>
                  <div className="thermal-footer-terms">
                    Alaabta la qaatay lama celin karo 3 maalmood kaddib.
                  </div>
                  <div className="thermal-footer-powered">
                    System Powered by Nuur Khandal POS
                  </div>
                </div>
              </div>

              {/* Zigzag bottom edge visual */}
              <div className="thermal-zigzag-bottom" />
            </div>
          )}

          {/* ==================================================== */}
          {/* 2. STANDARD INVOICE / A4 CORPORATE DESIGN */}
          {/* ==================================================== */}
          {format === 'standard' && (
            <div className="invoice-standard-sheet">
              {/* Header Banner */}
              <div className="invoice-header">
                <div className="invoice-brand">
                  <div className="invoice-logo">
                    <Building2 size={28} />
                  </div>
                  <div>
                    <h1 className="invoice-title">{qandal?.name || 'Nuur Khandal Trading'}</h1>
                    <p className="invoice-tagline">Adeegyada Dhismaha & Qalabka Guud</p>
                    <div className="invoice-contact-row">
                      <span><MapPin size={12} /> {storeAddress}</span>
                      <span><Phone size={12} /> {storePhone}</span>
                    </div>
                  </div>
                </div>

                <div className="invoice-badge-box">
                  <div className="invoice-heading-label">QAANSHEEGAD / INVOICE</div>
                  <div className="invoice-number-code">{invoiceNumber}</div>
                  <div className={`invoice-status-chip ${isPending ? 'chip-pending' : isCancelled ? 'chip-debt' : isFullyPaid ? 'chip-paid' : isPartial ? 'chip-partial' : 'chip-debt'}`}>
                    {isFullyPaid && <CheckCircle2 size={13} />}
                    {(isPartial || isPending) && <Clock size={13} />}
                    {(isDebt || isCancelled) && <AlertCircle size={13} />}
                    <span>{statusLabel}</span>
                  </div>
                  {isOfflineSale && (
                    <span className="badge badge-warning" style={{ marginTop: '6px', display: 'inline-block', fontSize: '11px', fontWeight: 700 }}>
                      OFFLINE SALE • SUGAYA SYNC
                    </span>
                  )}
                </div>
              </div>

              <div className="invoice-divider" />

              {/* Info Grid (Bill To vs Invoice Details) */}
              <div className="invoice-grid-meta">
                <div className="invoice-meta-card">
                  <div className="meta-card-title">KU SOCOTA (BILL TO):</div>
                  <div className="meta-customer-name">{customerName}</div>
                  {customerPhone && (
                    <div className="meta-customer-phone">
                      <Phone size={12} /> {customerPhone}
                    </div>
                  )}
                  <div className="meta-customer-role">Macmiilka Ganacsiga</div>
                </div>

                <div className="invoice-meta-card">
                  <div className="meta-card-title">FAAHFAAINTA BIILKA:</div>
                  <div className="meta-detail-row">
                    <span className="lbl">Taariikhda:</span>
                    <span className="val">{formattedDate} ({formattedTime})</span>
                  </div>
                  <div className="meta-detail-row">
                    <span className="lbl">Qasnajiga:</span>
                    <span className="val">{cashierName}</span>
                  </div>
                  <div className="meta-detail-row">
                    <span className="lbl">Habka Bixinta:</span>
                    <span className="val">{sale.paymentNote || (isPending ? 'Pending (Sugaya Bixinta)' : isFullyPaid ? 'Kaash Toos ah' : 'Deyn')}</span>
                  </div>
                </div>
              </div>

              {/* Items Table */}
              <table className="invoice-data-table">
                <thead>
                  <tr>
                    <th style={{ width: '6%' }}>#</th>
                    <th style={{ width: '44%' }}>Sharaxaadda Alaabta</th>
                    <th style={{ width: '16%', textAlign: 'center' }}>Xaddiga</th>
                    <th style={{ width: '16%', textAlign: 'right' }}>Qiimaha Halbeegga</th>
                    <th style={{ width: '18%', textAlign: 'right' }}>Wadarta</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, idx) => {
                    const lineDisplayTotal = Number(it.lineTotalAfterItemDiscount ?? it.subtotal ?? 0);
                    const itemDisc = Number(it.discountAmount || 0);
                    return (
                      <tr key={idx}>
                        <td style={{ color: '#94a3b8', fontWeight: 600 }}>{idx + 1}</td>
                        <td>
                          <div style={{ fontWeight: 700, color: '#0f172a' }}>{it.productName}</div>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>Halbeeg: {it.unit || 'Xabbo'}</div>
                          {itemDisc > 0 && (
                            <div style={{ fontSize: '11px', color: '#059669', fontWeight: 700 }}>
                              Qiima dhimis gaar ah: -${itemDisc.toFixed(2)}
                            </div>
                          )}
                        </td>
                        <td style={{ textAlign: 'center', fontWeight: 700 }}>
                          {it.quantity} {it.unit || ''}
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                          ${Number(it.unitPrice || 0).toFixed(2)}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 800, color: '#0f172a', fontFamily: 'var(--font-mono)' }}>
                          ${lineDisplayTotal.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Summary and Signatures */}
              <div className="invoice-bottom-grid">
                <div className="invoice-terms-card">
                  <div className="terms-heading">Shuruudaha & Xusuusinta:</div>
                  <ul className="terms-list">
                    <li>Rasiidkan waa caddaynta rasmiga ah ee iibka iyo qaadashada alaabta.</li>
                    <li>Fadlan rasiidka ilaali haddii aad u baahato dib-u-eegis ama xisaabtan.</li>
                    <li>Alaabta tayadeeda la hubiyey lama soo celin karo muddo 3 maalmood kaddib.</li>
                  </ul>
                  {sale.paymentNote && (
                    <div className="terms-note">
                      <strong>Faahfaahin:</strong> {sale.paymentNote}
                    </div>
                  )}

                  <div className="invoice-signature-row">
                    <div className="sig-box">
                      <div className="sig-line" />
                      <div className="sig-label">Saxiixa Qasnajiga / Cashier</div>
                    </div>
                    <div className="sig-box">
                      <div className="sig-line" />
                      <div className="sig-label">Saxiixa Macmiilka / Customer</div>
                    </div>
                  </div>
                </div>

                <div className="invoice-totals-card">
                  <div className="totals-row">
                    <span>Wadarta Alaabta:</span>
                    <span>${subtotalBeforeDiscount.toFixed(2)}</span>
                  </div>
                  {itemDiscountTotal > 0 && (
                    <div className="totals-row">
                      <span>Qiima Dhimis Gaar ah:</span>
                      <span style={{ color: '#059669', fontWeight: 700 }}>-${itemDiscountTotal.toFixed(2)}</span>
                    </div>
                  )}
                  {orderDiscount > 0 && (
                    <div className="totals-row">
                      <span>Qiima Dhimis Guud:</span>
                      <span style={{ color: '#059669', fontWeight: 700 }}>-${orderDiscount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="totals-row highlight-paid">
                    <span>Lacagta La Bixiyey:</span>
                    <span>${amountPaid.toFixed(2)}</span>
                  </div>
                  {debtAmount > 0 && (
                    <div className="totals-row highlight-debt">
                      <span>Deyn Ku Hadhay:</span>
                      <span>${debtAmount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="totals-grand-row">
                    <span>Wadarta Guud</span>
                    <span className="grand-amount">${totalAmount.toFixed(2)}</span>
                  </div>

                  {qrValue && (
                    <div className="invoice-receipt-qr">
                      <QRCodeSVG value={qrValue} size={72} includeMargin level="M" />
                      <span>Scan receipt</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="invoice-footer-line">
                <span>Mahadsanid! Waad ku mahadsan tahay inaad la shaqeyso {qandal?.name || 'Nuur Khandal'}.</span>
                <span>Powered by Nuur Khandal Cloud POS</span>
              </div>
            </div>
          )}
        </div>

        {/* BOTTOM ACTION BUTTONS (Hidden on Print) */}
        <div className="receipt-modal-actions no-print">
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleCopyText}
              title="Nuuxi faahfaahinta rasiidka"
            >
              {copied ? <Check size={16} color="#059669" /> : <Copy size={16} />}
              <span>{copied ? 'Waa la Nuuxiyey!' : 'Nuuxi Qoraalka'}</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={handlePrint}
              id="btn-print-receipt"
            >
              <Printer size={16} />
              <span>Daabac Rasiidka (Print)</span>
            </button>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {canVoid && onCancelSale && (
              <button
                type="button"
                className="btn btn-outline-danger"
                style={{
                  borderColor: '#f87171',
                  color: '#dc2626',
                  background: '#fff',
                  gap: '6px',
                  padding: '8px 14px',
                  fontWeight: 700,
                  fontSize: '13px',
                }}
                onClick={() => onCancelSale(sale)}
                id="btn-void-sale-receipt"
                title={isPending ? 'Baaji dalabka' : `Dib u celi iibkan (${hoursRemaining} saac ayaa ka harsan 24-ka saac)`}
              >
                <RotateCcw size={15} />
                <span>{isPending ? 'Baaji Dalabka' : `Dib u celi Iibkan (${hoursRemaining}h)`}</span>
              </button>
            )}
            {isPending && onApprovePending && (
              <button
                type="button"
                className="btn btn-success"
                onClick={() => onApprovePending(sale)}
                id="btn-approve-pending-receipt"
              >
                <Check size={16} />
                <span>Approve / Waa Bixiyey (${totalAmount.toFixed(2)})</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              onClick={onClose}
              id="btn-close-receipt"
            >
              <span>Xir & Iib Cusub</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
