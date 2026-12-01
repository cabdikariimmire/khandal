import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Minus, Package, Plus, Search, ShoppingCart, Truck, UserRound, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import ReceiptModal from './ReceiptModal';
import { saveCachedProducts, getCachedProducts, enqueueOfflineOrder } from '../utils/offlineDb';

const money = (value) => `$${Number(value || 0).toFixed(2)}`;
const defaultUnit = (product) => (product.saleUnits?.[0] || {
  name: product.unit || 'Xabbo', price: product.sellingPrice || 0, minQuantity: 1, step: 1,
});
const itemKey = (productId, unitName) => `${productId}:${unitName}`;

const readSavedCustomer = (qandalCode) => {
  try {
    const saved = localStorage.getItem(`khandal_customer_${qandalCode}`);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
};

const readSavedCart = (qandalCode) => {
  try {
    const saved = sessionStorage.getItem(`khandal_cart_${qandalCode}`);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
};

export default function PublicStorefront({ qandalCode, receiptReference = '' }) {
  const [catalog, setCatalog] = useState(null);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Dhammaan');
  const [cart, setCart] = useState([]);
  const [showCart, setShowCart] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [customer, setCustomer] = useState(() => readSavedCustomer(qandalCode));
  const [onboarding, setOnboarding] = useState({ customerName: '', customerPhone: '' });
  const [onboardingError, setOnboardingError] = useState('');
  const [trackedReference, setTrackedReferenceState] = useState(() => (
    receiptReference || sessionStorage.getItem(`khandal_last_order_${qandalCode}`) || ''
  ));
  const [receipt, setReceipt] = useState(null);
  const [receiptLoading, setReceiptLoading] = useState(Boolean(receiptReference));
  const [receiptError, setReceiptError] = useState('');
  const [form, setForm] = useState({ customerName: '', customerPhone: '', deliveryMethod: 'pickup', deliveryAddress: '', customerNote: '' });
  const cartHydrated = useRef(false);

  const setTrackedReference = (reference) => {
    setTrackedReferenceState(reference);
    if (reference) sessionStorage.setItem(`khandal_last_order_${qandalCode}`, reference);
    else sessionStorage.removeItem(`khandal_last_order_${qandalCode}`);
  };

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/website/catalog?qandal=${encodeURIComponent(qandalCode)}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Catalog lama soo qaadi karin.');
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        const qandalInfo = data.qandals?.[0] || null;
        const prodList = data.products || [];
        setCatalog(qandalInfo);
        setProducts(prodList);
        if (prodList.length) {
          saveCachedProducts(prodList).catch(() => {});
        }
        if (qandalInfo) {
          try {
            localStorage.setItem(`khandal_cached_qandal_${qandalCode}`, JSON.stringify(qandalInfo));
          } catch {}
        }
      })
      .catch(async (err) => {
        if (cancelled) return;
        try {
          const cachedProds = await getCachedProducts();
          const cachedQandalStr = localStorage.getItem(`khandal_cached_qandal_${qandalCode}`);
          const cachedQandal = cachedQandalStr ? JSON.parse(cachedQandalStr) : null;
          if (cachedProds && cachedProds.length) {
            setProducts(cachedProds);
            if (cachedQandal) setCatalog(cachedQandal);
            setError('');
            return;
          }
        } catch {}
        setError(err.message);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [qandalCode]);

  // Restore the cart only after the public catalog is available, so saved product IDs
  // can be linked back to the current product and current price/unit rules.
  useEffect(() => {
    if (loading || cartHydrated.current) return;
    const savedLines = readSavedCart(qandalCode);
    const restored = savedLines.map((line) => {
      const product = products.find((item) => item.id === line.productId);
      if (!product) return null;
      const unit = (product.saleUnits || []).find((row) => row.name === line.saleUnit) || defaultUnit(product);
      const amount = product.sellByAmount ? Number(line.amount || product.amountStep || 0.25) : null;
      const quantity = product.sellByAmount ? 0 : Number(line.quantity || unit.minQuantity || 1);
      return {
        key: itemKey(product.id, unit.name),
        product,
        saleUnit: unit.name,
        amount,
        quantity,
        subtotal: product.sellByAmount ? amount : quantity * Number(unit.price || 0),
      };
    }).filter(Boolean);
    setCart(restored);
    cartHydrated.current = true;
  }, [loading, products, qandalCode]);

  useEffect(() => {
    if (!cartHydrated.current) return;
    const savedLines = cart.map((item) => ({
      productId: item.product.id,
      saleUnit: item.saleUnit,
      quantity: item.quantity,
      amount: item.amount,
    }));
    sessionStorage.setItem(`khandal_cart_${qandalCode}`, JSON.stringify(savedLines));
  }, [cart, qandalCode]);

  useEffect(() => {
    if (!trackedReference || trackedReference.startsWith('ORD-OFF')) return undefined;
    let cancelled = false;
    let timer;
    const loadReceipt = async () => {
      try {
        setReceiptLoading(true);
        const response = await fetch(`/api/website/orders/status/${encodeURIComponent(trackedReference)}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Receipt-ka lama helin.');
        if (cancelled) return;
        setReceipt(data.data);
        setReceiptError('');
        if (data.data.status === 'pending' || data.data.status === 'processing') timer = window.setTimeout(loadReceipt, 2000);
      } catch (err) {
        if (!cancelled) setReceiptError(err.message);
      } finally {
        if (!cancelled) setReceiptLoading(false);
      }
    };
    loadReceipt();
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [trackedReference]);

  useEffect(() => {
    if (!customer) return;
    setForm((current) => ({ ...current, customerName: customer.name, customerPhone: customer.phone }));
  }, [customer]);

  const categories = useMemo(() => ['Dhammaan', ...new Set(products.map((product) => product.category).filter(Boolean))], [products]);
  const visibleProducts = useMemo(() => products.filter((product) => {
    const haystack = `${product.name} ${product.variantName || ''} ${product.description || ''}`.toLowerCase();
    return haystack.includes(search.toLowerCase()) && (category === 'Dhammaan' || product.category === category);
  }), [products, search, category]);
  const cartTotal = cart.reduce((sum, item) => sum + Number(item.subtotal || 0), 0);
  const publicBaseUrl = localStorage.getItem('khandal_storefront_base_url') || window.location.origin;
  const receiptUrl = trackedReference
    ? `${publicBaseUrl.replace(/\/+$/, '')}/?qandal=${encodeURIComponent(qandalCode)}&receipt=${encodeURIComponent(trackedReference)}`
    : '';

  const finishOnboarding = (event) => {
    event.preventDefault();
    const name = onboarding.customerName.trim();
    const phone = onboarding.customerPhone.trim();
    if (name.length < 2 || phone.length < 5) {
      setOnboardingError('Fadlan geli magac iyo telefoon sax ah.');
      return;
    }
    const nextCustomer = { name, phone };
    localStorage.setItem(`khandal_customer_${qandalCode}`, JSON.stringify(nextCustomer));
    setCustomer(nextCustomer);
    setOnboardingError('');
  };

  const addToCart = (product, unit = defaultUnit(product)) => {
    const key = itemKey(product.id, unit.name);
    const existing = cart.find((item) => item.key === key);
    if (product.sellByAmount) {
      const amountStep = Number(product.amountStep) || 0.25;
      const amount = Number(existing?.amount || 0) + amountStep;
      const next = { key, product, saleUnit: unit.name, amount, quantity: 0, subtotal: amount };
      setCart(existing ? cart.map((item) => item.key === key ? next : item) : [...cart, next]);
      return;
    }
    const min = Number(unit.minQuantity) || 1;
    const step = Number(unit.step) || 1;
    const quantity = Number(existing?.quantity || 0) + (existing ? step : min);
    const next = { key, product, saleUnit: unit.name, quantity, amount: null, subtotal: quantity * Number(unit.price || 0) };
    setCart(existing ? cart.map((item) => item.key === key ? next : item) : [...cart, next]);
  };

  const changeCartItem = (item, direction) => {
    const unit = (item.product.saleUnits || []).find((row) => row.name === item.saleUnit) || defaultUnit(item.product);
    if (item.product.sellByAmount) {
      const step = Number(item.product.amountStep) || 0.25;
      const amount = Number(item.amount || 0) + direction * step;
      if (amount < step) setCart(cart.filter((row) => row.key !== item.key));
      else setCart(cart.map((row) => row.key === item.key ? { ...row, amount, subtotal: amount } : row));
      return;
    }
    const step = Number(unit.step) || 1;
    const min = Number(unit.minQuantity) || 1;
    const quantity = Number(item.quantity || 0) + direction * step;
    if (quantity < min) setCart(cart.filter((row) => row.key !== item.key));
    else setCart(cart.map((row) => row.key === item.key ? { ...row, quantity, subtotal: quantity * Number(unit.price || 0) } : row));
  };

  const submitOrder = async (event) => {
    event.preventDefault();
    if (!cart.length) return setError('Fadlan marka hore dooro alaab.');
    setSubmitting(true);
    setError('');

    const orderPayload = {
      qandalCode,
      ...form,
      items: cart.map((item) => ({
        productId: item.product.id,
        saleUnit: item.saleUnit,
        quantity: item.quantity,
        amount: item.product.sellByAmount ? item.amount : undefined,
      })),
    };

    // If completely offline, enqueue directly to offline orders
    if (!navigator.onLine) {
      try {
        const offlineOrderNumber = `ORD-OFF-${Date.now().toString().slice(-6)}`;
        await enqueueOfflineOrder({
          ...orderPayload,
          orderNumber: offlineOrderNumber,
          totalAmount: cartTotal,
          createdAt: new Date().toISOString(),
          customerName: form.customerName,
          customerPhone: form.customerPhone,
        });
        setCart([]);
        setShowCart(false);
        setTrackedReference(offlineOrderNumber);
      } catch (err) {
        setError('Khalad baa dhacay markii la keydinayay dalabka offline: ' + err.message);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    try {
      const response = await fetch('/api/website/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Dalabka lama gudbin karin.');
      setCart([]);
      setShowCart(false);
      setTrackedReference(data.data.orderNumber);
    } catch (err) {
      // Fallback: save into offline_orders if network dropped
      try {
        const offlineOrderNumber = `ORD-OFF-${Date.now().toString().slice(-6)}`;
        await enqueueOfflineOrder({
          ...orderPayload,
          orderNumber: offlineOrderNumber,
          totalAmount: cartTotal,
          createdAt: new Date().toISOString(),
          customerName: form.customerName,
          customerPhone: form.customerPhone,
        });
        setCart([]);
        setShowCart(false);
        setTrackedReference(offlineOrderNumber);
      } catch (fallbackErr) {
        setError(err.message || fallbackErr.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="storefront-page storefront-centered">Catalog-ka waa la soo qaadanayaa...</div>;
  if (error && !catalog) return <div className="storefront-page storefront-centered"><div className="storefront-error">{error}</div></div>;

  if (trackedReference) {
    if (trackedReference.startsWith('ORD-OFF')) {
      const storePhoneRaw = catalog?.phone || '+252 61 5551234';
      const cleanPhone = storePhoneRaw.replace(/[^0-9]/g, '');
      const waMsg = `Asc, waxaan dalbaday Order Offline ah (#${trackedReference}) ee dukaankaaga ${catalog?.name || ''}.\nMacmiil: ${form.customerName || customer?.name || ''} (${form.customerPhone || customer?.phone || ''})\nWadarta: ${money(cartTotal)}.\nFadlan noo xaqiiji!`;
      const waLink = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(waMsg)}`;

      return (
        <div className="storefront-page storefront-centered">
          <div className="storefront-receipt">
            <Package size={50} color="#f59e0b" />
            <h1 style={{ color: '#b45309' }}>🟡 Dalabkaaga Offline Baa Lagu Keydiyey</h1>
            <p>
              Qadka internet-ka ayaan hadda shaqeyneynin. Dalabkaaga waxaa lagu keydiyey halkan waxaana si toos ah loogu diri doonaa maamulka qandalka marka internet la helo.
            </p>
            <div className="storefront-reference" style={{ background: '#fef3c7', borderColor: '#fde68a', color: '#92400e' }}>
              Order Code: <strong>{trackedReference}</strong>
            </div>
            <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
              <a
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
                className="storefront-button"
                style={{ background: '#16a34a', color: '#ffffff', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
              >
                <span>💬 Ku Dir WhatsApp (Send to WhatsApp)</span>
              </a>
              <button
                type="button"
                className="storefront-button"
                style={{ background: '#f1f5f9', color: '#334155' }}
                onClick={() => { setTrackedReference(''); setReceipt(null); }}
              >
                Ku noqo alaabaha
              </button>
            </div>
          </div>
        </div>
      );
    }

    const approved = receipt?.status === 'approved';
    const rejected = receipt?.status === 'rejected';
    if (approved) {
      const receiptSale = {
        invoiceNumber: receipt.orderNumber,
        totalAmount: receipt.totalAmount,
        amountPaid: receipt.amountPaid,
        debtAmount: Math.max(0, Number(receipt.totalAmount || 0) - Number(receipt.amountPaid || 0)),
        paymentStatus: receipt.paymentStatus,
        paymentNote: receipt.adminNote,
        customerName: receipt.customerName,
        customerPhone: receipt.customerPhone,
        createdAt: receipt.createdAt,
        createdByName: 'Admin-ka Qandalka',
        items: (receipt.items || []).map((item) => ({ ...item, unit: item.saleUnit || item.unit || 'Xabbo' })),
      };
      return <ReceiptModal sale={receiptSale} qandal={catalog} user={{ fullName: 'Admin-ka Qandalka' }} qrValue={receiptUrl} onClose={() => { setTrackedReference(''); setReceipt(null); }} />;
    }
    return (
      <div className="storefront-page storefront-centered">
        <div className={`storefront-receipt ${approved ? 'approved' : ''}`}>
          {receiptLoading && !receipt ? <div className="storefront-receipt-loading">Order-ka waa la hubinayaa...</div> : (
            <>
              {approved ? <CheckCircle2 size={50} color="#047857" /> : <Package size={46} color="#ea580c" />}
              <h1>{approved ? 'Receipt / Rasiidhkaaga' : rejected ? 'Dalabka waa la diiday' : 'Dalabkaaga waa Pending'}</h1>
              <p>{approved ? 'Admin-ku wuu ansixiyey dalabkaaga. QR-kan waa rasiidhkaaga.' : rejected ? (receipt?.adminNote || 'Fadlan la xiriir qandalka.') : 'Admin-ka qandalka ayaa hadda diyaarinaya. Boggan si otomaatig ah ayuu u cusboonaysiinayaa.'}</p>
              <div className="storefront-reference">Order: <strong>{trackedReference}</strong>{receipt?.totalAmount !== undefined && <><br />Wadarta: <strong>{money(receipt.totalAmount)}</strong></>}</div>
              {approved && <>
                <div className="storefront-receipt-qr"><QRCodeSVG value={receiptUrl} size={190} includeMargin level="H" /><strong>{catalog?.name}</strong><small>QR-ga rasiidhka</small></div>
                <div className="storefront-receipt-customer"><strong>{receipt.customerName}</strong><span>{receipt.customerPhone}</span></div>
                <div className="storefront-receipt-items">{(receipt.items || []).map((item, index) => <div key={`${item.productId}-${index}`}><span>{item.productName}<small>{item.quantity} {item.saleUnit || item.unit}</small></span><strong>{money(item.subtotal)}</strong></div>)}</div>
                <button type="button" className="storefront-button storefront-print-button" onClick={() => window.print()}>Print receipt</button>
              </>}
              {receiptError && <div className="storefront-error">{receiptError}</div>}
              <button type="button" className="storefront-button" onClick={() => { setTrackedReference(''); setReceipt(null); }}>Ku noqo alaabaha</button>
            </>
          )}
        </div>
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="storefront-page storefront-centered">
        <form className="storefront-onboarding" onSubmit={finishOnboarding}>
          <div className="storefront-onboarding-icon"><UserRound size={31} /></div>
          <span className="storefront-eyebrow">KU SOO DHAWOOW</span>
          <h1>Marka hore is baro</h1>
          <p>Geli magacaaga iyo telefoonkaaga si aan dalabkaaga ugu diyaarinno si sax ah.</p>
          <input required value={onboarding.customerName} onChange={(event) => setOnboarding({ ...onboarding, customerName: event.target.value })} placeholder="Magacaaga oo buuxa" autoFocus />
          <input required value={onboarding.customerPhone} onChange={(event) => setOnboarding({ ...onboarding, customerPhone: event.target.value })} placeholder="Telefoonkaaga" />
          {onboardingError && <div className="storefront-error">{onboardingError}</div>}
          <button className="storefront-button" type="submit">Bilow dalabka</button>
        </form>
      </div>
    );
  }

  return (
    <div className="storefront-page">
      <header className="storefront-header">
        <div className="storefront-brand"><div className="storefront-logo">{catalog?.name?.charAt(0)?.toUpperCase() || 'Q'}</div><div><strong>{catalog?.name}</strong><small>Macmiil: {customer.name}</small></div></div>
        <button type="button" className="storefront-cart-button" onClick={() => setShowCart(true)}><ShoppingCart size={19} /> Cart <span>{cart.length}</span></button>
      </header>
      <main className="storefront-content">
        <section className="storefront-hero"><div><span className="storefront-eyebrow">QANDAL ONLINE</span><h1>Alaabta aad u baahan tahay, hal meel.</h1><p>{catalog?.address || 'Dooro alaabta aad rabto, kadibna dalabkaaga u dir qandalka.'}</p></div><Package size={80} strokeWidth={1.1} /></section>
        <div className="storefront-toolbar"><div className="storefront-search"><Search size={18} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Raadi alaab..." /></div><div className="storefront-categories">{categories.map((value) => <button type="button" key={value} className={category === value ? 'active' : ''} onClick={() => setCategory(value)}>{value}</button>)}</div></div>
        {error && <div className="storefront-error">{error}</div>}
        <div className="storefront-product-grid">{visibleProducts.map((product) => {
          const unit = defaultUnit(product);
          return <article className="storefront-product" key={product.id}><div className="storefront-product-icon"><Package size={25} /></div><div className="storefront-product-body"><span className="storefront-product-category">{product.category || 'Guud'}</span><h2>{product.name}</h2>{(product.variantName || product.condition || product.shape) && <p className="storefront-product-meta">{[product.variantName, product.condition, product.shape].filter(Boolean).join(' · ')}</p>}<div className="storefront-product-footer"><strong>{product.sellByAmount ? `Laga bilaabo ${money(product.amountStep || 0.25)}` : `${money(unit.price)} / ${unit.name}`}</strong><button type="button" className="storefront-add-button" onClick={() => addToCart(product, unit)}><Plus size={17} /> Ku dar</button></div></div></article>;
        })}</div>
        {!visibleProducts.length && <div className="storefront-empty">Alaab la heli karo ma jirto.</div>}
      </main>

      {showCart && <div className="storefront-overlay"><div className="storefront-drawer"><div className="storefront-drawer-header"><div><h2>Dalabkaaga</h2><small>{cart.length} alaab · {customer.name}</small></div><button type="button" className="storefront-close" onClick={() => setShowCart(false)}><X /></button></div>{cart.length === 0 ? <div className="storefront-empty">Cart-ku waa madhan yahay.</div> : <><div className="storefront-cart-items">{cart.map((item) => <div className="storefront-cart-item" key={item.key}><div><strong>{item.product.name}</strong><small>{item.product.sellByAmount ? `Lacag: ${money(item.amount)}` : `${item.quantity} ${item.saleUnit}`}</small></div><div className="storefront-cart-controls"><button type="button" onClick={() => changeCartItem(item, -1)}><Minus size={14} /></button><span>{item.product.sellByAmount ? money(item.amount) : item.quantity}</span><button type="button" onClick={() => changeCartItem(item, 1)}><Plus size={14} /></button></div><strong>{money(item.subtotal)}</strong></div>)}</div><div className="storefront-cart-total"><span>Wadarta</span><strong>{money(cartTotal)}</strong></div><form onSubmit={submitOrder} className="storefront-order-form"><h3>Macluumaadka dalabka</h3><input required value={form.customerName} onChange={(event) => setForm({ ...form, customerName: event.target.value })} placeholder="Magacaaga *" /><input required value={form.customerPhone} onChange={(event) => setForm({ ...form, customerPhone: event.target.value })} placeholder="Telefoonkaaga *" /><div className="storefront-delivery-options"><label><input type="radio" checked={form.deliveryMethod === 'pickup'} onChange={() => setForm({ ...form, deliveryMethod: 'pickup' })} /> Isaga qaado</label><label><input type="radio" checked={form.deliveryMethod === 'delivery'} onChange={() => setForm({ ...form, deliveryMethod: 'delivery' })} /> <Truck size={15} /> Delivery</label></div>{form.deliveryMethod === 'delivery' && <input required value={form.deliveryAddress} onChange={(event) => setForm({ ...form, deliveryAddress: event.target.value })} placeholder="Cinwaanka delivery-ga *" />}<textarea value={form.customerNote} onChange={(event) => setForm({ ...form, customerNote: event.target.value })} placeholder="Fariin (ikhtiyaari)" rows="3" /><button className="storefront-button" type="submit" disabled={submitting}>{submitting ? 'Dalabka waa la dirayaa...' : `Gudbi dalabka · ${money(cartTotal)}`}</button></form></>}</div></div>}
    </div>
  );
}
