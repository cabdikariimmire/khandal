import React, { useEffect, useState } from 'react';
import {
  X,
  Plus,
  Edit2,
  Trash2,
  Check,
  Layers,
  Scale,
  Save,
  AlertCircle,
  Tag,
} from 'lucide-react';
import { apiFetch } from '../api';

export default function ManageCategoriesUnitsModal({
  isOpen,
  onClose,
  initialCategories = [],
  initialUnits = [],
  onSaved,
}) {
  const [activeTab, setActiveTab] = useState('categories'); // 'categories' | 'units'
  const [categories, setCategories] = useState([...initialCategories]);
  const [units, setUnits] = useState([...initialUnits]);

  // Input states for adding new
  const [newCatInput, setNewCatInput] = useState('');
  const [newUnitInput, setNewUnitInput] = useState('');

  // Editing states
  const [editingCatIndex, setEditingCatIndex] = useState(null);
  const [editingCatValue, setEditingCatValue] = useState('');

  const [editingUnitIndex, setEditingUnitIndex] = useState(null);
  const [editingUnitValue, setEditingUnitValue] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setCategories([...initialCategories]);
      setUnits([...initialUnits]);
      setEditingCatIndex(null);
      setEditingUnitIndex(null);
    }
  }, [isOpen, initialCategories, initialUnits]);

  if (!isOpen) return null;

  // 1. Category Operations
  const handleAddCategory = (e) => {
    e.preventDefault();
    const trimmed = newCatInput.trim();
    if (!trimmed) return;
    if (categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      setErrorMsg(`Qaybta '${trimmed}' mar hore ayaa lagu daray.`);
      return;
    }
    setCategories([...categories, trimmed]);
    setNewCatInput('');
    setErrorMsg('');
  };

  const handleStartEditCat = (index) => {
    setEditingCatIndex(index);
    setEditingCatValue(categories[index]);
  };

  const handleSaveEditCat = (index) => {
    const trimmed = editingCatValue.trim();
    if (!trimmed) return;
    const updated = [...categories];
    updated[index] = trimmed;
    setCategories(updated);
    setEditingCatIndex(null);
    setEditingCatValue('');
  };

  const handleDeleteCategory = (index) => {
    if (categories.length <= 1) {
      alert('Waa in ugu yaraan hal qayb ay nidaamka ku jirtaa.');
      return;
    }
    const catName = categories[index];
    if (window.confirm(`Ma hubtaa inaad tirtirto qaybta '${catName}'?`)) {
      setCategories(categories.filter((_, i) => i !== index));
    }
  };

  // 2. Unit Operations
  const handleAddUnit = (e) => {
    e.preventDefault();
    const trimmed = newUnitInput.trim();
    if (!trimmed) return;
    if (units.some((u) => u.toLowerCase() === trimmed.toLowerCase())) {
      setErrorMsg(`Qiyaasta '${trimmed}' mar hore ayaa lagu daray.`);
      return;
    }
    setUnits([...units, trimmed]);
    setNewUnitInput('');
    setErrorMsg('');
  };

  const handleStartEditUnit = (index) => {
    setEditingUnitIndex(index);
    setEditingUnitValue(units[index]);
  };

  const handleSaveEditUnit = (index) => {
    const trimmed = editingUnitValue.trim();
    if (!trimmed) return;
    const updated = [...units];
    updated[index] = trimmed;
    setUnits(updated);
    setEditingUnitIndex(null);
    setEditingUnitValue('');
  };

  const handleDeleteUnit = (index) => {
    if (units.length <= 1) {
      alert('Waa in ugu yaraan hal qiyaas ay nidaamka ku jirtaa.');
      return;
    }
    const unitName = units[index];
    if (window.confirm(`Ma hubtaa inaad tirtirto qiyaasta '${unitName}'?`)) {
      setUnits(units.filter((_, i) => i !== index));
    }
  };

  // 3. Save to backend
  const handleSaveAll = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      const res = await apiFetch('/api/products/meta/categories-and-units', {
        method: 'PUT',
        body: JSON.stringify({ categories, units }),
      });

      if (res.success) {
        if (onSaved) onSaved({ categories, units });
        onClose();
      }
    } catch (err) {
      setErrorMsg(err.message || 'Khalad ayaa dhacay marka la kaydinayey.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-card" style={{ maxWidth: '580px', width: '100%', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
        {/* Modal Header */}
        <div className="modal-header">
          <div>
            <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Layers size={20} color="var(--primary)" />
              <span>Maamul Qaybaha &amp; Qiyaasaha</span>
            </h2>
            <p style={{ fontSize: '12.5px', color: '#64748b', marginTop: '2px' }}>
              Ku dar, wax ka beddel, ama tirtir Qaybaha alaabta iyo Qiyaasaha (sida Kg, Litar, Kiish...)
            </p>
          </div>
          <button type="button" className="modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* Tab Switcher */}
        <div
          style={{
            display: 'flex',
            gap: '8px',
            borderBottom: '2px solid #e2e8f0',
            padding: '0 24px',
            marginTop: '10px',
          }}
        >
          <button
            type="button"
            onClick={() => {
              setActiveTab('categories');
              setErrorMsg('');
            }}
            style={{
              padding: '12px 16px',
              background: 'none',
              border: 'none',
              borderBottom: activeTab === 'categories' ? '3px solid var(--primary)' : '3px solid transparent',
              color: activeTab === 'categories' ? 'var(--primary)' : '#64748b',
              fontWeight: activeTab === 'categories' ? 800 : 600,
              fontSize: '13.5px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              marginBottom: '-2px',
            }}
          >
            <Tag size={16} />
            <span>Qaybaha (Categories)</span>
            <span
              style={{
                background: activeTab === 'categories' ? 'var(--primary-light)' : '#f1f5f9',
                color: activeTab === 'categories' ? 'var(--primary)' : '#475569',
                padding: '2px 7px',
                borderRadius: '9999px',
                fontSize: '11px',
                fontWeight: 800,
              }}
            >
              {categories.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('units');
              setErrorMsg('');
            }}
            style={{
              padding: '12px 16px',
              background: 'none',
              border: 'none',
              borderBottom: activeTab === 'units' ? '3px solid var(--primary)' : '3px solid transparent',
              color: activeTab === 'units' ? 'var(--primary)' : '#64748b',
              fontWeight: activeTab === 'units' ? 800 : 600,
              fontSize: '13.5px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              marginBottom: '-2px',
            }}
          >
            <Scale size={16} />
            <span>Qiyaasaha (Units: Kg, Litar...)</span>
            <span
              style={{
                background: activeTab === 'units' ? 'var(--primary-light)' : '#f1f5f9',
                color: activeTab === 'units' ? 'var(--primary)' : '#475569',
                padding: '2px 7px',
                borderRadius: '9999px',
                fontSize: '11px',
                fontWeight: 800,
              }}
            >
              {units.length}
            </span>
          </button>
        </div>

        {/* Modal Body */}
        <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1 }}>
          {errorMsg && (
            <div
              style={{
                padding: '10px 14px',
                background: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: '10px',
                color: '#991b1b',
                fontSize: '12.5px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '16px',
              }}
            >
              <AlertCircle size={16} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* TAB 1: CATEGORIES */}
          {activeTab === 'categories' && (
            <div>
              {/* Add form */}
              <form onSubmit={handleAddCategory} style={{ display: 'flex', gap: '8px', marginBottom: '18px' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Qor magac qayb cusub (Tusaale: Qalabka Korontada)..."
                  value={newCatInput}
                  onChange={(e) => setNewCatInput(e.target.value)}
                  style={{ height: '40px', fontSize: '13.5px' }}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ padding: '0 16px', height: '40px', fontSize: '13px', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Plus size={16} />
                  <span>Ku dar</span>
                </button>
              </form>

              {/* List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {categories.map((cat, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 14px',
                      background: '#f8fafc',
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    {editingCatIndex === idx ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, marginRight: '10px' }}>
                        <input
                          type="text"
                          className="form-input"
                          value={editingCatValue}
                          onChange={(e) => setEditingCatValue(e.target.value)}
                          autoFocus
                          style={{ height: '34px', fontSize: '13px' }}
                        />
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleSaveEditCat(idx)}
                          style={{ padding: '6px 10px' }}
                        >
                          <Check size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setEditingCatIndex(null)}
                          style={{ padding: '6px 10px' }}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          style={{
                            width: '24px',
                            height: '24px',
                            borderRadius: '6px',
                            background: '#e0e7ff',
                            color: '#3730a3',
                            fontSize: '11px',
                            fontWeight: 800,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {idx + 1}
                        </span>
                        <span style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>{cat}</span>
                      </div>
                    )}

                    {editingCatIndex !== idx && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => handleStartEditCat(idx)}
                          style={{
                            padding: '6px 8px',
                            background: '#ffffff',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            color: '#475569',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                          }}
                          title="Wax ka beddel"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(idx)}
                          style={{
                            padding: '6px 8px',
                            background: '#fef2f2',
                            border: '1px solid #fecaca',
                            borderRadius: '6px',
                            color: '#dc2626',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                          }}
                          title="Tirtir"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: UNITS */}
          {activeTab === 'units' && (
            <div>
              {/* Unit Note highlighting Kg and Litar */}
              <div
                style={{
                  background: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  borderRadius: '10px',
                  padding: '10px 14px',
                  marginBottom: '16px',
                  fontSize: '12.5px',
                  color: '#166534',
                  lineHeight: 1.5,
                }}
              >
                ⚖️ <strong>Xusuusin:</strong> Waxaad ku dari kartaa qiyaas kasta sida <strong>Kg (Kilogram)</strong>,{' '}
                <strong>Litar (Liters)</strong>, <strong>Kiish</strong>, <strong>Xabbo</strong>, <strong>Baaldi</strong>,{' '}
                <strong>Mitir</strong>, iwm. Alaabtaada waxaa lagu gadan karaa qiyaasahan.
              </div>

              {/* Add form */}
              <form onSubmit={handleAddUnit} style={{ display: 'flex', gap: '8px', marginBottom: '18px' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Qor qiyaas cusub (Tusaale: Kg, Litar, Baako, Tan)..."
                  value={newUnitInput}
                  onChange={(e) => setNewUnitInput(e.target.value)}
                  style={{ height: '40px', fontSize: '13.5px' }}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ padding: '0 16px', height: '40px', fontSize: '13px', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Plus size={16} />
                  <span>Ku dar</span>
                </button>
              </form>

              {/* List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {units.map((unit, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 14px',
                      background: '#f8fafc',
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    {editingUnitIndex === idx ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, marginRight: '10px' }}>
                        <input
                          type="text"
                          className="form-input"
                          value={editingUnitValue}
                          onChange={(e) => setEditingUnitValue(e.target.value)}
                          autoFocus
                          style={{ height: '34px', fontSize: '13px' }}
                        />
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleSaveEditUnit(idx)}
                          style={{ padding: '6px 10px' }}
                        >
                          <Check size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setEditingUnitIndex(null)}
                          style={{ padding: '6px 10px' }}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          style={{
                            width: '24px',
                            height: '24px',
                            borderRadius: '6px',
                            background: '#fef3c7',
                            color: '#b45309',
                            fontSize: '11px',
                            fontWeight: 800,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {idx + 1}
                        </span>
                        <span style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>{unit}</span>
                        {(unit.toLowerCase() === 'kg' || unit.toLowerCase() === 'litar') && (
                          <span
                            style={{
                              fontSize: '10px',
                              background: '#ecfdf5',
                              color: '#065f46',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontWeight: 800,
                            }}
                          >
                            Weight/Volume
                          </span>
                        )}
                      </div>
                    )}

                    {editingUnitIndex !== idx && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => handleStartEditUnit(idx)}
                          style={{
                            padding: '6px 8px',
                            background: '#ffffff',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            color: '#475569',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                          }}
                          title="Wax ka beddel"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteUnit(idx)}
                          style={{
                            padding: '6px 8px',
                            background: '#fef2f2',
                            border: '1px solid #fecaca',
                            borderRadius: '6px',
                            color: '#dc2626',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                          }}
                          title="Tirtir"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="modal-footer" style={{ borderTop: '1px solid #e2e8f0', padding: '16px 24px' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
            Ka noqo
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSaveAll}
            disabled={saving}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: '160px', justifyContent: 'center' }}
          >
            <Save size={16} />
            <span>{saving ? 'La kaydinayaa...' : 'Kaydi Isbeddellada'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
