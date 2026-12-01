import React, { useState, useEffect, useMemo } from 'react';
import { Plus, X, Check, Layers, Save, Sparkles, Tag } from 'lucide-react';
import { apiFetch } from '../api';

const normalize = (v) => String(v || '').trim().toLowerCase();

const defaultPresetForCategory = (categoryName = '') => {
  const name = normalize(categoryName);
  if (/timber|alwaax|wood|qoryaha/.test(name)) {
    return {
      subtypes: ['Muraale', 'Steeli Queatro', 'Steeli Shinga', 'Taawul Finti', 'Taawul Kundish', 'Bulketi', 'Alwaax Caadi ah'],
      hasCondition: true,
      conditions: ['Cusub', 'Celis'],
      hasShape: true,
      shapes: ["Kab la'aan", 'Kab', 'Ligaajo'],
      hasLength: true,
      lengths: ['3 mitir', '4 mitir', '5 mitir', '6 mitir'],
    };
  }
  if (/jiingad|roof|sheet|saqaf/.test(name)) {
    return {
      subtypes: ['Jiingad Cad', 'Jiingad Midab (Color)', 'Jiingad Tayl (Tile)', 'Ashaamiito', 'Gutter / Biyo-mareen', 'Roodhi / Ridge Cap'],
      hasCondition: true,
      conditions: ['Cusub', 'Celis'],
      hasShape: false,
      shapes: [],
      hasLength: true,
      lengths: ['2m (6.5ft)', '2.5m (8ft)', '3m (10ft)', '3.6m (12ft)'],
    };
  }
  if (/\btiir\b|tiir/.test(name)) {
    return {
      subtypes: ['Tiir Qori', 'Tiir Bir ah', 'Tiir Shamiito'],
      hasCondition: true,
      conditions: ['Cusub', 'Celis'],
      hasShape: true,
      shapes: ["Kab la'aan", 'Kab'],
      hasLength: true,
      lengths: ['3 mitir', '3.5 mitir', '4 mitir', '5 mitir'],
    };
  }
  if (/pipe|tuubo/.test(name)) {
    return {
      subtypes: ['PVC Biyo', 'PVC Koronto', 'HDPE', 'PPR'],
      hasCondition: false,
      conditions: ['Cusub', 'Celis'],
      hasShape: false,
      shapes: [],
      hasLength: true,
      lengths: ['1/2 inch', '3/4 inch', '1 inch', '1.5 inch', '2 inch', '3 inch', '4 inch', '6 mitir'],
    };
  }
  if (/metal|bir|musbaar|hardware/.test(name)) {
    return {
      subtypes: ['Bir 6mm', 'Bir 8mm', 'Bir 10mm', 'Bir 12mm', 'Bir 14mm', 'Bir 16mm', 'Musbaar 2 inch', 'Musbaar 3 inch', 'Musbaar 4 inch'],
      hasCondition: true,
      conditions: ['Cusub', 'Celis'],
      hasShape: false,
      shapes: [],
      hasLength: true,
      lengths: ['6 mitir', '12 mitir'],
    };
  }
  if (/cement|shamiito|shamito|budada/.test(name)) {
    return {
      subtypes: ['Shamiito Cad', 'Shamiito Dambar (Grey)', 'Shamiito Degdeg ah', 'Gypsum / Basto'],
      hasCondition: true,
      conditions: ['Cusub', 'Celis'],
      hasShape: false,
      shapes: [],
      hasLength: false,
      lengths: [],
    };
  }
  if (/paint|rinji|finishing/.test(name)) {
    return {
      subtypes: ['Rinji Biyo (Water)', 'Rinji Saliid (Oil)', 'Primer', 'Undercoat', 'Rinji Dhalo'],
      hasCondition: false,
      conditions: ['Cusub', 'Celis'],
      hasShape: false,
      shapes: [],
      hasLength: false,
      lengths: ['1 Litar', '4 Litar (Gallon)', '20 Litar (Dhaami)'],
    };
  }
  return {
    subtypes: [],
    hasCondition: false,
    conditions: ['Cusub', 'Celis'],
    hasShape: false,
    shapes: ["Kab la'aan", 'Kab'],
    hasLength: false,
    lengths: [],
  };
};

export default function CategorySubtypesManager({ categories = [], categoryConfigs = [], onUpdated, notify }) {
  const [records, setRecords] = useState(categoryConfigs);
  const [selectedName, setSelectedName] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);

  // Editable draft for the selected category
  const [draft, setDraft] = useState({
    subtypes: [],
    hasCondition: false,
    conditions: ['Cusub', 'Celis'],
    hasShape: false,
    shapes: ["Kab la'aan", 'Kab'],
    hasLength: false,
    lengths: [],
  });
  const [newSubtypeInput, setNewSubtypeInput] = useState('');
  const [newConditionInput, setNewConditionInput] = useState('');
  const [newShapeInput, setNewShapeInput] = useState('');
  const [newLengthInput, setNewLengthInput] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (Array.isArray(categoryConfigs) && categoryConfigs.length > 0) {
      setRecords(categoryConfigs);
    }
  }, [categoryConfigs]);

  useEffect(() => {
    const fetchAllCategories = async () => {
      try {
        const res = await apiFetch('/api/products/categories');
        if (res.success && Array.isArray(res.data)) {
          setRecords(res.data.filter((c) => c.isActive !== false));
        }
      } catch (err) {
        console.error('Error loading category configs:', err);
      }
    };
    fetchAllCategories();
  }, []);

  const mergedCategories = useMemo(() => {
    const byKey = new Map();
    for (const cfg of records) {
      if (!cfg?.name || cfg.isActive === false) continue;
      const preset = defaultPresetForCategory(cfg.name);
      const subtypes = Array.isArray(cfg.subtypes) && cfg.subtypes.length > 0 ? cfg.subtypes : preset.subtypes;
      const hasCondition = cfg.hasCondition !== undefined ? Boolean(cfg.hasCondition) : preset.hasCondition;
      const conditions = Array.isArray(cfg.conditions) && cfg.conditions.length > 0 ? cfg.conditions : preset.conditions;
      const hasShape = cfg.hasShape !== undefined ? Boolean(cfg.hasShape) : preset.hasShape;
      const shapes = Array.isArray(cfg.shapes) && cfg.shapes.length > 0 ? cfg.shapes : preset.shapes;
      const hasLength = cfg.hasLength !== undefined ? Boolean(cfg.hasLength) : preset.hasLength;
      const lengths = Array.isArray(cfg.lengths) && cfg.lengths.length > 0 ? cfg.lengths : (preset.lengths || []);

      byKey.set(normalize(cfg.name), {
        ...cfg,
        subtypes,
        hasCondition,
        conditions,
        hasShape,
        shapes,
        hasLength,
        lengths,
      });
    }
    for (const name of categories) {
      const clean = String(name || '').trim();
      if (!clean) continue;
      const key = normalize(clean);
      if (!byKey.has(key)) {
        byKey.set(key, { name: clean, isActive: true, ...defaultPresetForCategory(clean) });
      }
    }
    return Array.from(byKey.values());
  }, [records, categories]);

  useEffect(() => {
    if (mergedCategories.length === 0) return;
    if (!selectedName || !mergedCategories.some((c) => normalize(c.name) === normalize(selectedName))) {
      setSelectedName(mergedCategories[0].name);
    }
  }, [mergedCategories, selectedName]);

  const activeCategoryObj = useMemo(
    () => mergedCategories.find((c) => normalize(c.name) === normalize(selectedName)) || null,
    [mergedCategories, selectedName]
  );

  useEffect(() => {
    if (!activeCategoryObj) return;
    const preset = defaultPresetForCategory(activeCategoryObj.name);
    setDraft({
      subtypes: Array.isArray(activeCategoryObj.subtypes) && activeCategoryObj.subtypes.length > 0
        ? activeCategoryObj.subtypes
        : (preset.subtypes || []),
      hasCondition: activeCategoryObj.hasCondition !== undefined ? Boolean(activeCategoryObj.hasCondition) : preset.hasCondition,
      conditions: Array.isArray(activeCategoryObj.conditions) && activeCategoryObj.conditions.length > 0
        ? activeCategoryObj.conditions
        : ['Cusub', 'Celis'],
      hasShape: activeCategoryObj.hasShape !== undefined ? Boolean(activeCategoryObj.hasShape) : preset.hasShape,
      shapes: Array.isArray(activeCategoryObj.shapes) && activeCategoryObj.shapes.length > 0
        ? activeCategoryObj.shapes
        : ["Kab la'aan", 'Kab'],
      hasLength: activeCategoryObj.hasLength !== undefined ? Boolean(activeCategoryObj.hasLength) : preset.hasLength,
      lengths: Array.isArray(activeCategoryObj.lengths) && activeCategoryObj.lengths.length > 0
        ? activeCategoryObj.lengths
        : (preset.lengths || []),
    });
    setNewSubtypeInput('');
    setNewConditionInput('');
    setNewShapeInput('');
    setNewLengthInput('');
  }, [activeCategoryObj]);

  const persistCategoryConfig = async (configPayload) => {
    if (!activeCategoryObj) return null;
    try {
      const payload = {
        name: activeCategoryObj.name,
        subtypes: Array.isArray(configPayload.subtypes) ? configPayload.subtypes : [],
        hasCondition: Boolean(configPayload.hasCondition),
        conditions: Array.isArray(configPayload.conditions) && configPayload.conditions.length > 0
          ? configPayload.conditions
          : ['Cusub', 'Celis'],
        hasShape: Boolean(configPayload.hasShape),
        shapes: Array.isArray(configPayload.shapes) ? configPayload.shapes : [],
        hasLength: Boolean(configPayload.hasLength),
        lengths: Array.isArray(configPayload.lengths) ? configPayload.lengths : [],
      };

      const res = activeCategoryObj._id
        ? await apiFetch(`/api/products/categories/${activeCategoryObj._id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await apiFetch('/api/products/categories', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      if (res.success && res.data) {
        setRecords((prev) => {
          const filtered = prev.filter(
            (c) => c._id !== res.data._id && normalize(c.name) !== normalize(res.data.name)
          );
          return [...filtered, res.data];
        });
        if (onUpdated) onUpdated();
        return res.data;
      }
    } catch (err) {
      console.error('Failed to save category config:', err);
    }
    return null;
  };

  const addChip = async (field, value, setter) => {
    const clean = String(value || '').trim();
    if (!clean) return;
    const list = Array.isArray(draft[field]) ? draft[field] : [];
    if (list.some((item) => normalize(item) === normalize(clean))) {
      setter('');
      return;
    }
    const nextList = [...list, clean];
    const nextDraft = { ...draft, [field]: nextList };
    setDraft(nextDraft);
    setter('');

    // Update records optimistically so sidebar badge updates immediately
    setRecords((prev) => {
      const exists = prev.some((c) => normalize(c.name) === normalize(activeCategoryObj?.name));
      if (!exists && activeCategoryObj) {
        return [...prev, { ...activeCategoryObj, [field]: nextList }];
      }
      return prev.map((c) => {
        if (normalize(c.name) === normalize(activeCategoryObj?.name)) {
          return { ...c, [field]: nextList };
        }
        return c;
      });
    });

    // Auto-save to server!
    const saved = await persistCategoryConfig(nextDraft);
    if (saved && notify) {
      notify(`'${clean}' waa lagu daray '${activeCategoryObj?.name}' waana la kaydiyey.`);
    }
  };

  const removeChip = async (field, index) => {
    const list = Array.isArray(draft[field]) ? draft[field] : [];
    const removedItem = list[index];
    const nextList = list.filter((_, i) => i !== index);
    const nextDraft = { ...draft, [field]: nextList };
    setDraft(nextDraft);

    setRecords((prev) => {
      return prev.map((c) => {
        if (normalize(c.name) === normalize(activeCategoryObj?.name)) {
          return { ...c, [field]: nextList };
        }
        return c;
      });
    });

    const saved = await persistCategoryConfig(nextDraft);
    if (saved && notify && removedItem) {
      notify(`'${removedItem}' waa laga saaray '${activeCategoryObj?.name}'.`);
    }
  };

  const toggleFeature = async (field, value) => {
    const nextDraft = { ...draft, [field]: value };
    setDraft(nextDraft);

    setRecords((prev) => {
      return prev.map((c) => {
        if (normalize(c.name) === normalize(activeCategoryObj?.name)) {
          return { ...c, [field]: value };
        }
        return c;
      });
    });

    await persistCategoryConfig(nextDraft);
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    const clean = newCategoryName.trim();
    if (!clean) return;
    setCreatingCat(true);
    try {
      const res = await apiFetch('/api/products/categories', {
        method: 'POST',
        body: JSON.stringify({ name: clean }),
      });
      if (res.success && res.data) {
        setRecords((prev) => {
          const filtered = prev.filter((c) => normalize(c.name) !== normalize(res.data.name));
          return [...filtered, res.data];
        });
        setSelectedName(res.data.name);
        setNewCategoryName('');
        if (onUpdated) await onUpdated();
        if (notify) notify(`Qaybta '${res.data.name}' waa la abuuray.`);
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setCreatingCat(false);
    }
  };

  const handleSaveConfig = async () => {
    if (!activeCategoryObj) return;
    setSaving(true);
    try {
      const saved = await persistCategoryConfig(draft);
      if (saved && notify) {
        notify(`Noocyada qaybta '${activeCategoryObj.name}' si guul leh ayaa loo kaydiyey!`);
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="subtypes-manager-grid">
      {/* Mobile Top Category Switcher Bar (Only visible on small screens for instant switching) */}
      <div className="subtypes-mobile-cat-bar">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
            <Layers size={15} color="var(--primary)" />
            <span>Dooro Qaybta (Category):</span>
          </div>
          <span style={{ fontSize: '11px', fontWeight: 700, color: '#2563eb', background: '#eff6ff', padding: '1px 8px', borderRadius: '9999px' }}>
            {mergedCategories.length} qaybood
          </span>
        </div>
        <select
          className="form-select"
          value={selectedName}
          onChange={(e) => setSelectedName(e.target.value)}
          style={{ height: '42px', fontSize: '14px', fontWeight: 700, borderRadius: '10px', borderColor: '#93c5fd', background: '#f8fbff' }}
        >
          {mergedCategories.map((c) => (
            <option key={c._id || c.name} value={c.name}>
              {c.name} {Array.isArray(c.subtypes) && c.subtypes.length > 0 ? `(${c.subtypes.length} nooc)` : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Left: Category List + Quick Add (Desktop Sidebar, Clean on Mobile) */}
      <div className="card subtypes-cat-card" style={{ padding: '16px', borderRadius: '14px', border: '1px solid #e2e8f0', boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: '28px', height: '28px', borderRadius: '8px', background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Layers size={15} color="#2563eb" />
            </div>
            <h3 style={{ margin: 0, fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>Qaybaha (Categories)</h3>
          </div>
          <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', background: '#f1f5f9', padding: '2px 8px', borderRadius: '9999px' }}>
            {mergedCategories.length}
          </span>
        </div>

        <form onSubmit={handleCreateCategory} style={{ display: 'flex', gap: '6px', marginBottom: '14px' }}>
          <input
            type="text"
            className="form-input"
            placeholder="Qayb cusub (tusaale: Tiir)..."
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            style={{ height: '38px', fontSize: '12.5px', padding: '6px 10px', borderRadius: '10px' }}
          />
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={creatingCat || !newCategoryName.trim()}
            style={{ height: '38px', width: '38px', padding: 0, flexShrink: 0, borderRadius: '10px', justifyContent: 'center' }}
            title="Ku dar qayb cusub"
          >
            <Plus size={16} />
          </button>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '520px', overflowY: 'auto', paddingRight: '2px' }}>
          {mergedCategories.map((cat) => {
            const isSelected = normalize(cat.name) === normalize(selectedName);
            const subtypeCount = Array.isArray(cat.subtypes) ? cat.subtypes.length : 0;
            return (
              <button
                key={cat._id || cat.name}
                type="button"
                className={`subtypes-cat-item ${isSelected ? 'active' : ''}`}
                onClick={() => setSelectedName(cat.name)}
              >
                <span style={{ lineHeight: 1.3, wordBreak: 'break-word' }}>{cat.name}</span>
                <span
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '9999px',
                    background: isSelected ? '#2563eb' : (subtypeCount > 0 || cat.hasCondition ? '#ecfdf5' : '#f1f5f9'),
                    color: isSelected ? '#ffffff' : (subtypeCount > 0 || cat.hasCondition ? '#059669' : '#64748b'),
                    flexShrink: 0,
                  }}
                >
                  {subtypeCount} nooc
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Configuration Editor for Selected Category */}
      {activeCategoryObj ? (
        <div className="card subtypes-editor-card" style={{ padding: '22px', borderRadius: '14px', border: '1px solid #e2e8f0', boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)' }}>
          <div className="subtypes-editor-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '14px', paddingBottom: '16px', borderBottom: '1px solid #e2e8f0', marginBottom: '18px' }}>
            <div style={{ flex: '1 1 240px', minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <div style={{ width: '30px', height: '30px', borderRadius: '9px', background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Sparkles size={16} color="#2563eb" />
                </div>
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
                  {activeCategoryObj.name}
                </h3>
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#2563eb', background: '#eff6ff', border: '1px solid #dbeafe', padding: '2px 8px', borderRadius: '9999px' }}>
                  Fududeeyaha Foomka
                </span>
              </div>
              <p style={{ margin: '6px 0 0', fontSize: '12.5px', color: '#64748b', lineHeight: 1.45 }}>
                Ku dar noocyada hoose (sida Muraale), shid Cusub/Celis, ama Kab/Kab la&apos;aan si ay ugu soo baxaan foomka Alaab Cusub.
              </p>
            </div>

            <button
              id="btn-save-category-subtypes"
              type="button"
              className="btn btn-primary subtypes-save-btn"
              disabled={saving}
              onClick={handleSaveConfig}
              style={{ gap: '7px', fontWeight: 700, flexShrink: 0, borderRadius: '10px', padding: '10px 18px', boxShadow: '0 4px 12px rgba(37, 99, 235, 0.2)' }}
            >
              <Save size={16} />
              <span>{saving ? 'Waa la kaydinayaa...' : 'Kaydi Noocyada'}</span>
            </button>
          </div>

          {/* 1. Sub-types */}
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', marginBottom: '14px' }}>
            <div style={{ fontWeight: 800, fontSize: '13.5px', color: '#0f172a', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ width: '22px', height: '22px', borderRadius: '6px', background: '#eff6ff', color: '#2563eb', fontSize: '12px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>1</span>
              <span>Noocyada Hoose (Sub-types)</span>
              <span style={{ fontSize: '12px', fontWeight: 500, color: '#64748b' }}>— tusaale: Muraale, Steeli Queatro</span>
            </div>

            <div className="subtypes-input-row" style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
              <input
                type="text"
                className="form-input"
                placeholder={`Qor nooc cusub oo ${activeCategoryObj.name} ah...`}
                value={newSubtypeInput}
                onChange={(e) => setNewSubtypeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addChip('subtypes', newSubtypeInput, setNewSubtypeInput);
                  }
                }}
                style={{ height: '40px', fontSize: '13px', borderRadius: '10px' }}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm subtypes-add-chip-btn"
                onClick={() => addChip('subtypes', newSubtypeInput, setNewSubtypeInput)}
                style={{ height: '40px', padding: '0 16px', whiteSpace: 'nowrap', gap: '5px', borderRadius: '10px', fontWeight: 700 }}
              >
                <Plus size={15} />
                <span>Ku dar Nooc</span>
              </button>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {draft.subtypes.map((sub, idx) => (
                <span
                  key={`${sub}-${idx}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    padding: '6px 11px',
                    borderRadius: '9999px',
                    background: '#eff6ff',
                    border: '1px solid #bfdbfe',
                    color: '#1e40af',
                    fontSize: '12.5px',
                    fontWeight: 700,
                  }}
                >
                  <Tag size={12} color="#2563eb" />
                  <span>{sub}</span>
                  <button
                    type="button"
                    onClick={() => removeChip('subtypes', idx)}
                    style={{ background: '#fee2e2', border: 'none', borderRadius: '9999px', width: '18px', height: '18px', color: '#dc2626', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    title="Ka saar"
                  >
                    <X size={11} />
                  </button>
                </span>
              ))}
              {draft.subtypes.length === 0 && (
                <span style={{ fontSize: '12.5px', color: '#94a3b8', fontStyle: 'italic' }}>
                  Weli wax nooc ah looma darin qaybtan. Qor mid kor si aad ugu darto.
                </span>
              )}
            </div>
          </div>

          {/* 2 & 3 Toggles */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '12px', marginBottom: '12px' }}>
            {/* Condition (Cusub / Celis) */}
            <div style={{ background: draft.hasCondition ? '#f0fdf4' : '#f8fafc', border: `1.5px solid ${draft.hasCondition ? '#86efac' : '#e2e8f0'}`, borderRadius: '12px', padding: '14px', transition: 'all 0.15s ease' }}>
              <div
                onClick={() => toggleFeature('hasCondition', !draft.hasCondition)}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', cursor: 'pointer', marginBottom: draft.hasCondition ? '10px' : 0 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '13.5px', color: '#0f172a' }}>
                  <span style={{ width: '22px', height: '22px', borderRadius: '6px', background: draft.hasCondition ? '#dcfce7' : '#e2e8f0', color: draft.hasCondition ? '#15803d' : '#475569', fontSize: '12px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>2</span>
                  <span>Xaaladda: Cusub / Celis</span>
                </div>
                <span className="subtype-switch-pill" style={{ background: draft.hasCondition ? '#10b981' : '#cbd5e1' }}>
                  <span className="subtype-switch-knob" style={{ transform: draft.hasCondition ? 'translateX(16px)' : 'translateX(0)' }} />
                </span>
              </div>

              {draft.hasCondition && (
                <>
                  <div style={{ display: 'flex', gap: '6px', marginBottom: '8px' }}>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Ku dar xaalad (tusaale: Jacbur)..."
                      value={newConditionInput}
                      onChange={(e) => setNewConditionInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addChip('conditions', newConditionInput, setNewConditionInput);
                        }
                      }}
                      style={{ height: '34px', fontSize: '12px', padding: '4px 10px', borderRadius: '8px', background: '#ffffff' }}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => addChip('conditions', newConditionInput, setNewConditionInput)}
                      style={{ height: '34px', padding: '0 10px', borderRadius: '8px' }}
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {draft.conditions.map((c, idx) => (
                      <span key={`${c}-${idx}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '4px 10px', borderRadius: '9999px', background: '#ffffff', border: '1px solid #86efac', fontSize: '12px', fontWeight: 700, color: '#065f46' }}>
                        <span>{c}</span>
                        {draft.conditions.length > 1 && (
                          <button type="button" onClick={() => removeChip('conditions', idx)} style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: 0, display: 'flex' }}>
                            <X size={12} />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Shape / 3rd field (Kab / Kab la'aan / etc.) */}
            <div style={{ background: draft.hasShape ? '#fffbeb' : '#f8fafc', border: `1.5px solid ${draft.hasShape ? '#fcd34d' : '#e2e8f0'}`, borderRadius: '12px', padding: '14px', transition: 'all 0.15s ease' }}>
              <div
                onClick={() => toggleFeature('hasShape', !draft.hasShape)}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', cursor: 'pointer', marginBottom: draft.hasShape ? '10px' : 0 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '13.5px', color: '#0f172a' }}>
                  <span style={{ width: '22px', height: '22px', borderRadius: '6px', background: draft.hasShape ? '#fef3c7' : '#e2e8f0', color: draft.hasShape ? '#b45309' : '#475569', fontSize: '12px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>3</span>
                  <span>Doorasho 3aad (Kab / Kab la&apos;aan)</span>
                </div>
                <span className="subtype-switch-pill" style={{ background: draft.hasShape ? '#f59e0b' : '#cbd5e1' }}>
                  <span className="subtype-switch-knob" style={{ transform: draft.hasShape ? 'translateX(16px)' : 'translateX(0)' }} />
                </span>
              </div>

              {draft.hasShape && (
                <>
                  <div style={{ display: 'flex', gap: '6px', marginBottom: '8px' }}>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Ku dar doorasho (tusaale: Ligaajo)..."
                      value={newShapeInput}
                      onChange={(e) => setNewShapeInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addChip('shapes', newShapeInput, setNewShapeInput);
                        }
                      }}
                      style={{ height: '34px', fontSize: '12px', padding: '4px 10px', borderRadius: '8px', background: '#ffffff' }}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => addChip('shapes', newShapeInput, setNewShapeInput)}
                      style={{ height: '34px', padding: '0 10px', borderRadius: '8px' }}
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {draft.shapes.map((s, idx) => (
                      <span key={`${s}-${idx}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '4px 10px', borderRadius: '9999px', background: '#ffffff', border: '1px solid #fcd34d', fontSize: '12px', fontWeight: 700, color: '#92400e' }}>
                        <span>{s}</span>
                        <button type="button" onClick={() => removeChip('shapes', idx)} style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: 0, display: 'flex' }}>
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* 4. Length / Measurements Toggle */}
          <div style={{ background: draft.hasLength ? '#eef2ff' : '#f8fafc', border: `1.5px solid ${draft.hasLength ? '#a5b4fc' : '#e2e8f0'}`, borderRadius: '12px', padding: '14px', marginBottom: '16px', transition: 'all 0.15s ease' }}>
            <div
              onClick={() => toggleFeature('hasLength', !draft.hasLength)}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', cursor: 'pointer', marginBottom: draft.hasLength ? '10px' : 0 }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '13.5px', color: '#1e293b' }}>
                <span style={{ width: '22px', height: '22px', borderRadius: '6px', background: draft.hasLength ? '#e0e7ff' : '#e2e8f0', color: draft.hasLength ? '#4338ca' : '#475569', fontSize: '12px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>4</span>
                <span>4. Cabbirka / Dhererka (Sizes &amp; Lengths)</span>
              </div>
              <span className="subtype-switch-pill" style={{ background: draft.hasLength ? '#4f46e5' : '#cbd5e1' }}>
                <span className="subtype-switch-knob" style={{ transform: draft.hasLength ? 'translateX(16px)' : 'translateX(0)' }} />
              </span>
            </div>

            {draft.hasLength && (
              <>
                <p style={{ margin: '0 0 8px', fontSize: '12px', color: '#4338ca' }}>
                  Ku dar cabbiraadaha/dhererka la doorto (tusaale: 3m, 4m, 6m, 12mm, 2x4, iwm.)
                </p>
                <div style={{ display: 'flex', gap: '6px', marginBottom: '8px' }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ku dar cabbir (tusaale: 4 mitir ama 1/2 inch)..."
                    value={newLengthInput}
                    onChange={(e) => setNewLengthInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addChip('lengths', newLengthInput, setNewLengthInput);
                      }
                    }}
                    style={{ height: '34px', fontSize: '12px', padding: '4px 10px', borderRadius: '8px', background: '#ffffff' }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => addChip('lengths', newLengthInput, setNewLengthInput)}
                    style={{ height: '34px', padding: '0 10px', borderRadius: '8px' }}
                  >
                    <Plus size={14} />
                  </button>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {(draft.lengths || []).map((l, idx) => (
                    <span key={`${l}-${idx}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '4px 10px', borderRadius: '9999px', background: '#ffffff', border: '1px solid #a5b4fc', fontSize: '12px', fontWeight: 700, color: '#3730a3' }}>
                      <span>{l}</span>
                      <button type="button" onClick={() => removeChip('lengths', idx)} style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: 0, display: 'flex' }}>
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                  {(!draft.lengths || draft.lengths.length === 0) && (
                    <span style={{ fontSize: '12px', color: '#6366f1', fontStyle: 'italic' }}>
                      Wax cabbir go&apos;an ah looma darin (foomku wuxuu noqon doonaa qoraal toos ah). Ku dar cabbiraado kor haddii aad rabto in la doorto.
                    </span>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Live Preview */}
          <div style={{ background: 'linear-gradient(135deg, #f0f9ff 0%, #f8fafc 100%)', border: '1.5px dashed #7dd3fc', borderRadius: '12px', padding: '14px 16px' }}>
            <div style={{ fontSize: '12px', fontWeight: 800, color: '#0369a1', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Check size={14} />
              <span>Tusaalaha sida uu uga soo muuqanayo &quot;Alaab Cusub&quot; ({activeCategoryObj.name}):</span>
            </div>
            {(draft.subtypes.length > 0 || draft.hasCondition || draft.hasShape || draft.hasLength) ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '8px' }}>
                {draft.subtypes.length > 0 && (
                  <select className="form-select" defaultValue="">
                    <option value="">Dooro nooca {activeCategoryObj.name}...</option>
                    {draft.subtypes.map((sub) => <option key={sub} value={sub}>{sub}</option>)}
                  </select>
                )}
                {draft.hasCondition && (
                  <select className="form-select">
                    {draft.conditions.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                )}
                {draft.hasShape && draft.shapes.length > 0 && (
                  <select className="form-select">
                    {draft.shapes.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                )}
                {draft.hasLength && (
                  (draft.lengths && draft.lengths.length > 0) ? (
                    <select className="form-select">
                      <option value="">Dooro cabbirka/dhererka...</option>
                      {draft.lengths.map((l) => <option key={l} value={l}>{l}</option>)}
                    </select>
                  ) : (
                    <input className="form-input" type="text" readOnly placeholder="Dhererka / Cabbirka (tusaale: 4m)" />
                  )
                )}
              </div>
            ) : (
              <div style={{ fontSize: '12.5px', color: '#64748b' }}>
                Fududeeyaha weli looma shidin qaybtan — ku dar noocyo ama shid Cusub/Celis kor.
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

