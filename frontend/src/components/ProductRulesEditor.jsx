import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';

const emptyPurchase = { name: '', toStock: 1, costPrice: 0 };
const emptySale = { name: '', fromStock: 1, price: '', minQuantity: 1, step: 1 };

export default function ProductRulesEditor({ product, onChange, config = {} }) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const purchaseUnits = Array.isArray(product.purchaseUnits) ? product.purchaseUnits : [];
  const saleUnits = Array.isArray(product.saleUnits) ? product.saleUnits : [];
  const isNewRoofing = Boolean(config.isRoofing) && ['new', 'cusub', 'fresh'].includes(String(product.condition || '').trim().toLowerCase());
  const showSaleRules = Boolean(config.isMusbaar || config.isShamito || config.isRoofing);

  const update = (key, index, field, value) => {
    const rows = [...(key === 'purchaseUnits' ? purchaseUnits : saleUnits)];
    rows[index] = { ...rows[index], [field]: value };
    onChange({ ...product, [key]: rows });
  };
  const add = (key) => onChange({
    ...product,
    [key]: [...(key === 'purchaseUnits' ? purchaseUnits : saleUnits), key === 'purchaseUnits' ? { ...emptyPurchase } : { ...emptySale, name: product.stockUnit || product.unit || '' }],
  });
  const remove = (key, index) => onChange({ ...product, [key]: (key === 'purchaseUnits' ? purchaseUnits : saleUnits).filter((_, rowIndex) => rowIndex !== index) });

  const renderSaleRules = () => (
    <div className="product-rules-section">
      <div className="product-rules-heading"><strong>Iibin / Selling units</strong><button type="button" className="btn btn-secondary btn-sm" onClick={() => add('saleUnits')}><Plus size={14} /> Ku dar unit</button></div>
      <p className="product-rules-help">Conversion-ku waa stock-ka laga jarayo hal selling unit.</p>
      {config.isMusbaar && <p className="product-rules-help" style={{ color: '#1d4ed8' }}>Musbaar: stock = Kg; Tumin = 0.125 Kg, minimum/step = 1. Kg-na waa la isticmaali karaa.</p>}
      {config.isShamito && <p className="product-rules-help" style={{ color: '#1d4ed8' }}>Shamito: Kg oo keliya, minimum/step = 1 Kg.</p>}
      {isNewRoofing && <p className="product-rules-help" style={{ color: '#b91c1c' }}>Jiingad cusub: full sheet oo keliya; Half/Bar lama oggola.</p>}
      {saleUnits.map((unit, index) => <div className="product-rule-row sale" key={`sale-${index}`}><input className="form-input" placeholder="Kg / Tumin / Full / Half" value={unit.name || ''} onChange={(event) => update('saleUnits', index, 'name', event.target.value)} /><input className="form-input" type="number" step="any" min="0.000001" placeholder="From stock" value={unit.fromStock ?? ''} onChange={(event) => update('saleUnits', index, 'fromStock', event.target.value)} /><input className="form-input" type="number" step="0.01" min="0" placeholder="Price" value={unit.price ?? ''} onChange={(event) => update('saleUnits', index, 'price', event.target.value)} /><input className="form-input" type="number" step="any" min="0.000001" placeholder="Min" value={unit.minQuantity ?? ''} onChange={(event) => update('saleUnits', index, 'minQuantity', event.target.value)} /><input className="form-input" type="number" step="any" min="0.000001" placeholder="Step" value={unit.step ?? ''} onChange={(event) => update('saleUnits', index, 'step', event.target.value)} /><button type="button" className="product-rule-remove" onClick={() => remove('saleUnits', index)}><Trash2 size={15} /></button></div>)}
      <div className="product-rules-summary"><strong>Summary:</strong> stock = <b>{product.stockUnit || product.unit || 'Xabbo'}</b>; {saleUnits.filter((unit) => unit.name).map((unit) => `${unit.name}: ${unit.fromStock || 0} stock, min ${unit.minQuantity || 0}, step ${unit.step || 0}`).join(' • ') || 'geli selling unit'}</div>
    </div>
  );

  return (
    <div className="product-rules-editor">
      {showSaleRules ? renderSaleRules() : <p className="product-rules-help" style={{ margin: '8px 0' }}>Selling unit-ka caadiga ah wuxuu la mid yahay stock unit-ka. Settings dheeraad ah ka fur Advanced.</p>}
      <details open={advancedOpen} onToggle={(event) => setAdvancedOpen(event.currentTarget.open)} style={{ marginTop: '10px' }}>
        <summary style={{ cursor: 'pointer', color: '#1e40af', fontWeight: 800 }}>Advanced unit settings</summary>
        <div className="product-rules-section" style={{ marginTop: '10px' }}>
          {!showSaleRules && renderSaleRules()}
          <div className="product-rules-heading"><strong>Soo-gelin / Purchase units</strong><button type="button" className="btn btn-secondary btn-sm" onClick={() => add('purchaseUnits')}><Plus size={14} /> Ku dar</button></div>
          {purchaseUnits.map((unit, index) => <div className="product-rule-row purchase" key={`purchase-${index}`}><input className="form-input" placeholder="Jawan / Box" value={unit.name || ''} onChange={(event) => update('purchaseUnits', index, 'name', event.target.value)} /><input className="form-input" type="number" step="any" min="0.000001" placeholder="Stock conversion" value={unit.toStock ?? ''} onChange={(event) => update('purchaseUnits', index, 'toStock', event.target.value)} /><input className="form-input" type="number" step="0.01" min="0" placeholder="Cost" value={unit.costPrice ?? ''} onChange={(event) => update('purchaseUnits', index, 'costPrice', event.target.value)} /><button type="button" className="product-rule-remove" onClick={() => remove('purchaseUnits', index)}><Trash2 size={15} /></button></div>)}
        </div>
      </details>
    </div>
  );
}
