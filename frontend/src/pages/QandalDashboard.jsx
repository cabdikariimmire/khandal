import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../utils/i18n';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  CreditCard,
  Users,
  TrendingDown,
  UserPlus,
  Plus,
  Search,
  AlertTriangle,
  CheckCircle2,
  Receipt,
  ArrowDownCircle,
  X,
  Printer,
  Trash2,
  Building,
  Coins,
  BarChart3,
  TrendingUp,
  Calendar,
  FileSpreadsheet,
  PieChart,
  Phone,
  Filter,
  Settings,
  Edit,
  Check,
  Power,
  ShieldCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Activity,
  Building2,
  ShoppingBag,
  User as UserIcon,
  Bell,
  Clock,
  CalendarDays,
  MessageSquare,
  Sliders,
  History,
  Layers,
  Upload,
  Download,
  RotateCcw,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { apiFetch } from '../api';
import ReceiptModal from '../components/ReceiptModal';
import SettingsView from '../components/SettingsView';
import TopHeader from '../components/TopHeader';
import DebtTimelineCalendar from '../components/DebtTimelineCalendar';
import ManageCategoriesUnitsModal from '../components/ManageCategoriesUnitsModal';
import WebsiteOrdersView from '../components/WebsiteOrdersView';
import ProductRegistrationFields from '../components/ProductRegistrationFields';
import CategorySubtypesManager from '../components/CategorySubtypesManager';
import {
  saveCachedProducts,
  getCachedProducts,
  getOfflineCountdown,
  assertCanMakeOfflineSale,
  enqueueOfflineSale,
  updateLocalProductStock,
  getPendingCounts,
  setMeta,
} from '../utils/offlineDb';
import { syncOfflineQueue } from '../utils/syncEngine';

export const FUNCTIONAL_PERMISSIONS = [
  { key: 'sales', label: 'Sales / Iibka & POS', desc: 'Diiwaangelinta iibka, daabacaadda rasiidhada, iyo POS' },
  { key: 'inventory', label: 'Inventory / Alaabta & Bakhaarka', desc: 'Aragtida iyo maareynta stock-ga iyo alaabta cusub' },
  { key: 'debts', label: 'Debts / Deymaha & Bixinta', desc: 'Diiwaanka deymaha macaamiisha iyo lacag-qabashada' },
  { key: 'customers', label: 'Customers / Macaamiisha', desc: 'Diiwaangelinta xogta macaamiisha iyo xiriirka' },
  { key: 'expenses', label: 'Expenses / Kharashaadka', desc: 'Diiwaangelinta kharashaadka maalinlaha ah ee qandalka' },
  { key: 'reports', label: 'Reports / Warbixinnada', desc: 'Aragtida warbixinnada faahfaahsan iyo xisaabaadka iibka' },
];

const CATEGORIES = ['Dhammaan', 'Shamiito', 'Biraha', 'Rinji', 'Tuubooyin', 'Qalab Guud'];

const CATEGORY_DISPLAY_MAP = {
  dhammaan: { chip: 'Dhammaan', badge: 'Dhammaan' },
  'cement and construction powders': { chip: '🧱 Shamiito', badge: 'Shamiito' },
  shamiito: { chip: '🧱 Shamiito', badge: 'Shamiito' },
  shamito: { chip: '🧱 Shamiito', badge: 'Shamiito' },
  'shamiito & budada': { chip: '🧱 Shamiito', badge: 'Shamiito' },
  'general construction materials': { chip: '📦 Qalab Guud', badge: 'Qalab Guud' },
  'qalab guud': { chip: '📦 Qalab Guud', badge: 'Qalab Guud' },
  'qalabka dhismaha': { chip: '📦 Qalab Guud', badge: 'Qalab Guud' },
  guud: { chip: '📦 Qalab Guud', badge: 'Qalab Guud' },
  'metals and metal hardware': { chip: '🔩 Biraha & Musbaar', badge: 'Biraha & Musbaar' },
  biraha: { chip: '🔩 Biraha & Musbaar', badge: 'Biraha' },
  musbaar: { chip: '🔩 Biraha & Musbaar', badge: 'Musbaar' },
  'biraha & musbaar': { chip: '🔩 Biraha & Musbaar', badge: 'Biraha & Musbaar' },
  'timber and wood': { chip: '🪵 Alwaax', badge: 'Alwaax' },
  alwaax: { chip: '🪵 Alwaax', badge: 'Alwaax' },
  qoryaha: { chip: '🪵 Alwaax', badge: 'Alwaax' },
  'roofing sheets (jiingado)': { chip: '🏠 Jiingado', badge: 'Jiingado' },
  jiingado: { chip: '🏠 Jiingado', badge: 'Jiingado' },
  jiingad: { chip: '🏠 Jiingado', badge: 'Jiingado' },
  'pipes and plumbing accessories': { chip: '🔧 Tuubooyin', badge: 'Tuubooyin' },
  tuubooyin: { chip: '🔧 Tuubooyin', badge: 'Tuubooyin' },
  tuubo: { chip: '🔧 Tuubooyin', badge: 'Tuubooyin' },
  'paint and finishing materials': { chip: '🎨 Rinji', badge: 'Rinji' },
  rinji: { chip: '🎨 Rinji', badge: 'Rinji' },
  'other materials': { chip: '✨ Alaab Kale', badge: 'Alaab Kale' },
  kale: { chip: '✨ Alaab Kale', badge: 'Kale' },
  'alaab kale': { chip: '✨ Alaab Kale', badge: 'Alaab Kale' },
};

const formatCategoryChipLabel = (cat = '') => {
  const key = String(cat || '').trim().toLowerCase();
  return CATEGORY_DISPLAY_MAP[key]?.chip || cat;
};

const formatCategoryBadgeLabel = (cat = '') => {
  const key = String(cat || '').trim().toLowerCase();
  return CATEGORY_DISPLAY_MAP[key]?.badge || cat;
};

const productFieldVisibility = (category = '', name = '') => {
  const text = `${category} ${name}`.toLowerCase();
  const isRoofing = /jiingad|roof|sheet|saqaf/.test(text);
  const isTimber = /timber|alwaax|wood/.test(text);
  const isPipe = /pipe|tuubo|plumbing/.test(text);
  const isMetal = /metal|bir|musbaar|shamato/.test(text);
  return {
    condition: isRoofing || isTimber || isPipe,
    length: isRoofing || isTimber || isPipe,
    width: isRoofing || isTimber,
    thickness: isRoofing || isTimber || isMetal,
    diameter: isPipe,
    weight: /musbaar|nail|metal|bir|cement|shamiito|kg|powder/.test(text),
    offcut: isRoofing || isTimber || isPipe,
  };
};

const categoryDefaultUnit = (category = '', units = [], current = 'Xabbo') => {
  const text = `${category}`.toLowerCase();
  if (/timber|wood|alwaax|jiingad|roof|sheet|saqaf/.test(text)) return 'Xabbo';
  if (/pipe|tuubo|plumbing/.test(text)) return 'Xabbo';
  if (/metal|bir|cement|shamiito|powder|musbaar/.test(text) && units.some((unit) => unit.toLowerCase() === 'kg')) return 'Kg';
  return current || units[0] || 'Xabbo';
};
const normalizeUnit = (value) => String(value || '').trim().toLowerCase();
const legacyEditMarkupEnabled = false;

const isNewRoofingProduct = (product) => {
  const text = `${product.category || ''} ${product.name || ''} ${product.variantName || ''}`.toLowerCase();
  return /jiingad|roof|sheet|saqaf/.test(text) && ['new', 'cusub', 'fresh'].includes(String(product.condition || '').trim().toLowerCase());
};

const isHalfSaleUnit = (unit) => /half|bar|1\/2/.test(String(unit?.name || '').toLowerCase()) || Number(unit?.fromStock) < 1;

const isPipeItem = (product = {}) => (
  product.behaviorMode === 'pipe_cuttable'
  || product.productKind === 'pipe'
  || /pipe|tuubo|tubo|plumbing/i.test(`${product.category || ''} ${product.name || ''} ${product.materialType || ''}`)
);

const isMeterItem = (product = {}) => (
  product.behaviorMode === 'meter_cuttable'
  || product.productKind === 'meter'
  || /mitir|meter/i.test(String(product.stockUnit || product.unit || ''))
);

const saleUnitsForProduct = (product) => {
  const baseUnitName = product.stockUnit || product.unit || 'Xabbo';
  const basePrice = Number(product.sellingPrice) || 0;
  let units = Array.isArray(product.saleUnits) && product.saleUnits.length > 0
    ? [...product.saleUnits]
    : [{ name: baseUnitName, fromStock: 1, price: basePrice, minQuantity: 1, step: 1 }];

  if (isPipeItem(product)) {
    if (!product.saleUnits || product.saleUnits.length <= 1) {
      const pieceLen = Number(product.pieceLength || product.dimensions?.length) || 6;
      const first = units[0] || { name: baseUnitName, fromStock: 1, price: basePrice, minQuantity: 1, step: 1 };
      units = [
        { ...first, name: `${baseUnitName} (${pieceLen}m)`, minQuantity: 1, step: 1 },
        { name: `Nus Tuubo (1/2 - ${(pieceLen * 0.5).toFixed(1)}m)`, fromStock: 0.5, price: Math.round(((basePrice * 0.5) + Number.EPSILON) * 100) / 100, minQuantity: 1, step: 1 },
        { name: `Rubuc Tuubo (1/4 - ${(pieceLen * 0.25).toFixed(1)}m)`, fromStock: 0.25, price: Math.round(((basePrice * 0.25) + Number.EPSILON) * 100) / 100, minQuantity: 1, step: 1 },
        { name: `1/6 Tuubo (${(pieceLen / 6).toFixed(1)}m)`, fromStock: Math.round((1 / 6 + Number.EPSILON) * 1000000) / 1000000, price: Math.round(((basePrice / 6) + Number.EPSILON) * 100) / 100, minQuantity: 1, step: 1 },
        { name: 'Mitir (m)', fromStock: Math.round((1 / pieceLen + Number.EPSILON) * 1000000) / 1000000, price: Math.round(((basePrice / pieceLen) + Number.EPSILON) * 100) / 100, minQuantity: 0.1, step: 0.01 },
      ];
    }
  }

  if (isMeterItem(product)) {
    const pieceLen = Number(product.pieceLength || product.length || 5.8) || 5.8;
    const baseMeterPrice = Number(product.sellingPrice) || 0;
    const ensureUnit = (name, fromStock, customPrice) => {
      if (!units.some((u) => Number(u.fromStock) === fromStock || String(u.name || '').toLowerCase() === name.toLowerCase())) {
        units.push({
          name,
          fromStock,
          price: customPrice ?? Math.round(((baseMeterPrice * fromStock) + Number.EPSILON) * 100) / 100,
          minQuantity: 0.1,
          step: 0.1,
        });
      }
    };
    ensureUnit('Mitir (1m)', 1, baseMeterPrice);
    ensureUnit(`Xabbo Dhan (${pieceLen}m)`, pieceLen, Math.round(baseMeterPrice * pieceLen * 100) / 100);
    ensureUnit('Nus Mitir (50cm)', 0.5, Math.round(baseMeterPrice * 0.5 * 100) / 100);
    ensureUnit('20cm', 0.2, Math.round(baseMeterPrice * 0.2 * 100) / 100);
    ensureUnit('10cm', 0.1, Math.round(baseMeterPrice * 0.1 * 100) / 100);
  }

  return isNewRoofingProduct(product) ? units.filter((unit) => !isHalfSaleUnit(unit)) : units;
};

const makeProductForm = (category = '', unit = 'Xabbo') => {
  const text = category.toLowerCase();
  const isPipe = /pipe|tuubo|tubo|plumbing/.test(text);
  const isTimber = /timber|alwaax|wood/.test(text);
  const isRoofing = /jiingad|roof|sheet|saqaf/.test(text);
  const isMusbaarCat = /musbaar/.test(text);
  const isShamatoCat = /shamato|cement|shamiito|powder/.test(text);
  const isWeight = isMusbaarCat || isShamatoCat || /metal|bir/.test(text);

  const defaultUnit = isWeight ? 'Kg' : 'Xabbo';
  const resolvedUnit = isWeight ? 'Kg' : (unit || defaultUnit);
  const productKind = isTimber ? 'timber' : isPipe ? 'pipe' : isRoofing ? 'roofing' : isMusbaarCat ? 'musbaar' : isShamatoCat ? 'shamato' : '';
  const behaviorMode = isPipe ? 'pipe_cuttable' : isWeight ? 'bulk_weight' : 'piece_whole';
  const bulkSubtype = isMusbaarCat ? 'musbaar' : isShamatoCat ? 'shamato' : isWeight ? 'other_weight' : undefined;

  return {
    name: '',
    sku: '',
    status: 'active',
    behaviorMode,
    bulkSubtype,
    productKind,
    category,
    unit: resolvedUnit,
    variantName: '',
    condition: isTimber || isRoofing ? 'Cusub' : '',
    shape: isTimber ? "Kab la'aan" : '',
    materialType: '',
    dimensions: { length: '', width: '', thickness: '', diameter: '', weight: '' },
    customAttributes: [],
    offcutPolicy: isPipe ? 'track_remaining' : 'none',
    stockTracking: isPipe ? 'remaining_ledger' : 'quantity',
    pieceLength: isPipe ? 1 : '',
    initialPieceLengths: [],
    stockUnit: resolvedUnit,
    costPrice: '',
    sellingPrice: '',
    stockQuantity: '',
    alertQuantity: isShamatoCat ? 50 : isMusbaarCat ? 10 : 5,
    description: '',
    purchaseUnits: [],
    saleUnits: [{ name: resolvedUnit, fromStock: 1, price: '', minQuantity: isPipe ? 0.25 : 1, step: isPipe ? 0.25 : 1 }],
    sellByAmount: false,
    amountStep: 0.25,
  };
};

const prepareProductPayload = (product) => {
  const text = `${product.category || ''} ${product.name || ''} ${product.materialType || ''}`.toLowerCase();
  const mode = product.behaviorMode || (
    product.productKind === 'pipe' || /pipe|tuubo|tubo|plumbing/.test(text)
      ? 'pipe_cuttable'
      : (product.productKind === 'musbaar' || product.productKind === 'shamato' || /shamato|shamiito|cement|musbaar|miisaan/.test(text))
        ? 'bulk_weight'
        : 'piece_whole'
  );

  const isPipe = mode === 'pipe_cuttable';
  const isTimber = mode === 'piece_whole' && (product.productKind === 'timber' || /timber|alwaax|wood|muraale|steeli/.test(text));
  const isRoofing = mode === 'piece_whole' && (product.productKind === 'roofing' || /jiingad|roof|sheet|saqaf/.test(text));
  const isMusbaar = mode === 'bulk_weight' && (product.productKind === 'musbaar' || product.bulkSubtype === 'musbaar' || /(^|\s)musbaar(\s|$)/i.test(String(product.name || '').trim()));
  const isShamato = mode === 'bulk_weight' && (product.productKind === 'shamato' || product.bulkSubtype === 'shamato' || /shamato|shamiito|cement/.test(text));

  const stockUnit = mode === 'bulk_weight' ? 'Kg' : (product.stockUnit || product.unit || 'Xabbo');
  const legacyPrice = Number(product.sellingPrice) || 0;

  let saleUnits = (Array.isArray(product.saleUnits) ? product.saleUnits : []).filter((r) => r?.name);

  if (isMusbaar) {
    const hasMusbaarUnits = saleUnits.some((u) => normalizeUnit(u.name) === 'tumin') && saleUnits.some((u) => normalizeUnit(u.name) === 'kg');
    if (hasMusbaarUnits) {
      saleUnits = saleUnits.map((u) => {
        const uName = normalizeUnit(u.name);
        if (uName === 'tumin') {
          return { ...u, fromStock: 0.125, price: Number((legacyPrice * 0.125).toFixed(2)), minQuantity: 1, step: 1 };
        }
        if (uName === 'kg') {
          return { ...u, fromStock: 1, price: legacyPrice, minQuantity: 0.125, step: 0.125 };
        }
        return { ...u, price: Number((legacyPrice * (Number(u.fromStock) || 10)).toFixed(2)) };
      });
    } else {
      saleUnits = [
        { name: 'Tumin', fromStock: 0.125, price: Number((legacyPrice * 0.125).toFixed(2)), minQuantity: 1, step: 1 },
        { name: 'Kg', fromStock: 1, price: legacyPrice, minQuantity: 0.125, step: 0.125 },
        { name: 'Kartoon (10 Kg)', fromStock: 10, price: Number((legacyPrice * 10).toFixed(2)), minQuantity: 1, step: 1 },
      ];
    }
  } else if (isShamato) {
    const hasShamatoUnits = saleUnits.some((u) => normalizeUnit(u.name) === 'kg')
      && saleUnits.some((u) => normalizeUnit(u.name).includes('jawaan'));
    if (hasShamatoUnits) {
      saleUnits = saleUnits.map((u) => {
        const uName = normalizeUnit(u.name);
        if (uName === 'kg') {
          return { ...u, fromStock: 1, price: legacyPrice, minQuantity: Math.max(1, Number(u.minQuantity) || 1), step: 1 };
        }
        return { ...u, price: Number((legacyPrice * (Number(u.fromStock) || 50)).toFixed(2)), minQuantity: 1, step: 1 };
      });
    } else {
      saleUnits = [
        { name: 'Kg', fromStock: 1, price: legacyPrice, minQuantity: 1, step: 1 },
        { name: 'Nus Jawaan (25 Kg)', fromStock: 25, price: Number((legacyPrice * 25).toFixed(2)), minQuantity: 1, step: 1 },
        { name: 'Jawaan (50 Kg)', fromStock: 50, price: Number((legacyPrice * 50).toFixed(2)), minQuantity: 1, step: 1 },
      ];
    }
  } else if (mode === 'bulk_weight') {
    const minQ = Number(product.minQuantity || product.saleUnits?.[0]?.minQuantity) || 1;
    const kgUnit = { name: 'Kg', fromStock: 1, price: legacyPrice, minQuantity: minQ, step: minQ <= 0.5 ? minQ : 1 };
    const extraUnits = saleUnits.filter((u) => normalizeUnit(u.name) !== 'kg');
    saleUnits = [kgUnit, ...extraUnits];
  } else if (isPipe) {
    if (saleUnits.length === 0) {
      const pieceLen = Number(product.pieceLength || product.dimensions?.length) || 6;
      saleUnits = [
        { name: `${stockUnit} (${pieceLen}m)`, fromStock: 1, price: legacyPrice, minQuantity: 1, step: 1 },
        { name: `Nus Tuubo (1/2 - ${(pieceLen * 0.5).toFixed(1)}m)`, fromStock: 0.5, price: Math.round(((legacyPrice * 0.5) + Number.EPSILON) * 100) / 100, minQuantity: 1, step: 1 },
        { name: `Rubuc Tuubo (1/4 - ${(pieceLen * 0.25).toFixed(1)}m)`, fromStock: 0.25, price: Math.round(((legacyPrice * 0.25) + Number.EPSILON) * 100) / 100, minQuantity: 1, step: 1 },
        { name: `1/6 Tuubo (${(pieceLen / 6).toFixed(1)}m)`, fromStock: Math.round((1 / 6 + Number.EPSILON) * 1000000) / 1000000, price: Math.round(((legacyPrice / 6) + Number.EPSILON) * 100) / 100, minQuantity: 1, step: 1 },
        { name: 'Mitir (m)', fromStock: Math.round((1 / pieceLen + Number.EPSILON) * 1000000) / 1000000, price: Math.round(((legacyPrice / pieceLen) + Number.EPSILON) * 100) / 100, minQuantity: 0.1, step: 0.01 },
      ];
    }
  } else if (saleUnits.length === 0) {
    const minQ = Number(product.minQuantity || 1);
    saleUnits = [{ name: stockUnit, fromStock: 1, price: legacyPrice, minQuantity: minQ, step: 1 }];
  } else {
    const minQ = Math.max(1, Number(product.minQuantity || saleUnits[0]?.minQuantity || 1));
    saleUnits[0] = {
      ...saleUnits[0],
      name: stockUnit,
      fromStock: 1,
      price: legacyPrice,
      minQuantity: minQ,
      step: 1,
    };
  }

  const pieceLen = isPipe ? (Number(product.pieceLength || product.dimensions?.length) || 6) : null;

  return {
    ...product,
    behaviorMode: mode,
    productKind: product.productKind || (isTimber ? 'timber' : isPipe ? 'pipe' : isRoofing ? 'roofing' : isMusbaar ? 'musbaar' : isShamato ? 'shamato' : 'general'),
    stockUnit,
    unit: stockUnit,
    costPrice: Number(product.costPrice) || 0,
    sellingPrice: legacyPrice,
    stockQuantity: Number(product.stockQuantity) || 0,
    alertQuantity: product.alertQuantity !== undefined && product.alertQuantity !== '' ? Number(product.alertQuantity) : 5,
    saleUnits,
    purchaseUnits: Array.isArray(product.purchaseUnits) ? product.purchaseUnits.filter((r) => r?.name) : [],
    stockTracking: isPipe ? (product.stockTracking || 'quantity') : 'quantity',
    offcutPolicy: isPipe ? (product.offcutPolicy || 'none') : 'none',
    pieceLength: pieceLen,
    status: product.status || 'active',
  };
};

const validateProductForm = (product) => {
  const text = `${product.category || ''} ${product.name || ''} ${product.materialType || ''}`.toLowerCase();
  const mode = product.behaviorMode || (
    product.productKind === 'pipe' || /pipe|tuubo|tubo|plumbing/.test(text)
      ? 'pipe_cuttable'
      : (product.productKind === 'musbaar' || product.productKind === 'shamato' || /shamato|shamiito|cement|musbaar|miisaan/.test(text))
        ? 'bulk_weight'
        : 'piece_whole'
  );
  const isTimber = mode === 'piece_whole' && (product.productKind === 'timber' || /timber|alwaax|wood|muraale|steeli\s+(queatro|shinga)/.test(text));

  if (!product.category) return 'Fadlan dooro qaybta alaabta (Category).';
  if (!product.name?.trim()) return 'Fadlan geli magaca alaabta.';
  if (product.sellingPrice === undefined || product.sellingPrice === '' || Number(product.sellingPrice) <= 0) {
    return 'Fadlan geli qiimaha iibka oo ka weyn eber.';
  }
  if (isTimber && (product.costPrice === undefined || product.costPrice === '' || Number(product.costPrice) < 0)) {
    return 'Alwaaxda waxay u baahan tahay qiimaha soo-iibka (Cost per Piece).';
  }
  if (Number(product.stockQuantity || 0) < 0) return 'Stock-gu kama yaraan karo eber.';

  const normalizedCondition = String(product.condition || '').trim().toLowerCase();
  if (isTimber && normalizedCondition && !['cusub', 'new', 'celis', 'reused'].includes(normalizedCondition)) {
    return 'Timber-ku wuxuu noqon karaa Cusub ama Celis oo keliya.';
  }
  if (isTimber && product.shape && !['kab', "kab la'aan", 'ligaajo'].includes(String(product.shape).trim().toLowerCase().replace(/[’]/g, "'"))) {
    return "Qaabka timber-ku waa Kab, Kab la'aan, ama Ligaajo oo keliya.";
  }
  return '';
};

export default function QandalDashboard({
  user,
  qandal,
  navTargetTab,
  onClearNavTargetTab,
  onUserUpdated,
  onLogout,
  onOpenSettings,
  mobileMenuOpen,
  setMobileMenuOpen,
}) {
  const enabledModules = qandal?.modules || [];
  const { lang, setLang, t } = useLanguage();
  const isEn = lang === 'en';
  const [currentTab, setCurrentTab] = useState('overview');

  // Handle external navigation (e.g. from Navbar)
  useEffect(() => {
    if (navTargetTab) {
      setCurrentTab(navTargetTab);
      if (onClearNavTargetTab) onClearNavTargetTab();
    }
  }, [navTargetTab]);

  // Check if current user has permission for a specific functional menu
  const hasMenuPermission = (menuKey) => {
    if (!enabledModules.includes(menuKey)) return false;
    if (user.role === 'qandal_admin' || user.role === 'superadmin') return true;
    if (user.role === 'staff') {
      const perms = user.permissions || [];
      if (perms.includes(menuKey)) return true;
      if (menuKey === 'sales' && (perms.includes('sales_create') || perms.includes('sales_view'))) return true;
      if (menuKey === 'inventory' && perms.includes('inventory_manage')) return true;
      if (menuKey === 'debts' && perms.includes('debts_manage')) return true;
      if (menuKey === 'customers' && perms.includes('partners_manage')) return true;
      if (menuKey === 'expenses' && perms.includes('expenses_manage')) return true;
      if (menuKey === 'reports' && perms.includes('reports_view')) return true;
    }
    return false;
  };

  // If user is staff, ensure they land on an accessible tab
  useEffect(() => {
    if (user.role === 'staff') {
      const accessible = [
        hasMenuPermission('reports') ? 'overview' : null,
        hasMenuPermission('sales') ? 'sales' : null,
        hasMenuPermission('sales') ? 'website-orders' : null,
        hasMenuPermission('inventory') ? 'inventory' : null,
        hasMenuPermission('debts') ? 'debts' : null,
        hasMenuPermission('customers') ? 'customers' : null,
        hasMenuPermission('expenses') ? 'expenses' : null,
        hasMenuPermission('reports') ? 'reports' : null,
        'settings',
      ].filter(Boolean);

      if (accessible.length > 0 && !accessible.includes(currentTab)) {
        setCurrentTab(accessible[0]);
      }
    }
  }, [user]);

  // Metrics
  const [metrics, setMetrics] = useState(null);
  const [dashboardPeriod, setDashboardPeriod] = useState('today');

  // Products & Dynamic Categories / Units
  const [categoriesList, setCategoriesList] = useState([
    'Metals and Metal Hardware',
    'Timber and Wood',
    'Roofing Sheets (Jiingado)',
    'Pipes and Plumbing Accessories',
    'Cement and Construction Powders',
    'Paint and Finishing Materials',
    'General Construction Materials',
    'Other Materials',
  ]);
  const [unitsList, setUnitsList] = useState([
    'Kiish',
    'Xabbo',
    'Baaldi',
    'Mitir',
    'Kartoon',
    'Kg',
    'Litar',
  ]);
  const [categoryConfigs, setCategoryConfigs] = useState([]);
  const [inventorySubTab, setInventorySubTab] = useState('items'); // 'items' | 'subtypes'
  const [showManageCatModal, setShowManageCatModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  const [products, setProducts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('Dhammaan');
  const [selectedCondition, setSelectedCondition] = useState('all');
  const [selectedVariant, setSelectedVariant] = useState('all');
  const [productSearch, setProductSearch] = useState('');
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [isSubmittingProduct, setIsSubmittingProduct] = useState(false);
  const isSubmittingProductRef = useRef(false);
  const [stockReceivingProduct, setStockReceivingProduct] = useState(null);
  const [stockReceiveForm, setStockReceiveForm] = useState({ quantity: '', purchaseUnit: '', pieceLengths: '', totalCost: '', note: '' });
  const [restockHistoryModal, setRestockHistoryModal] = useState(null);
  const [newProduct, setNewProduct] = useState(makeProductForm());

  // POS State
  const [cart, setCart] = useState([]);
  const [posDrawerOpen, setPosDrawerOpen] = useState(false);
  const [posSaleUnitByProduct, setPosSaleUnitByProduct] = useState({});
  const [paymentMode, setPaymentMode] = useState('cash'); // 'cash' | 'credit'
  const [saleCustomerName, setSaleCustomerName] = useState('');
  const [saleCustomerPhone, setSaleCustomerPhone] = useState('');
  const [saleAmountPaid, setSaleAmountPaid] = useState('');
  const [saleOrderDiscount, setSaleOrderDiscount] = useState('');
  const [saleDueDate, setSaleDueDate] = useState('');
  const [salePaymentNote, setSalePaymentNote] = useState('');
  const [showOptionalNote, setShowOptionalNote] = useState(false);
  const [showRecentInvoices, setShowRecentInvoices] = useState(false);
  const [completedSale, setCompletedSale] = useState(null);
  const [isSubmittingSale, setIsSubmittingSale] = useState(false);
  const isSubmittingSaleRef = useRef(false);
  const saleRequestKeyRef = useRef(null);
  const [salesHistory, setSalesHistory] = useState([]);
  const [websiteOrders, setWebsiteOrders] = useState([]);
  const [websiteOrderFilter, setWebsiteOrderFilter] = useState('pending');
  const [loadingWebsiteOrders, setLoadingWebsiteOrders] = useState(false);

  // Offline & Sync Engine State
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [offlineCountdown, setOfflineCountdown] = useState({ isExpired: false, remainingFormatted: '3 maalmood', remainingMs: 72 * 3600 * 1000 });
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isSyncingOffline, setIsSyncingOffline] = useState(false);

  // Debts State & Creation
  const [debts, setDebts] = useState([]);
  const [debtSummary, setDebtSummary] = useState(null);
  const [payingDebt, setPayingDebt] = useState(null);
  const [repayAmount, setRepayAmount] = useState('');
  const [repayNote, setRepayNote] = useState('');
  const [debtSearch, setDebtSearch] = useState('');
  const [debtFilterType, setDebtFilterType] = useState('all'); // 'all' | 'customer_debt' | 'supplier_payable' | 'active' | 'cleared'
  const [debtViewMode, setDebtViewMode] = useState('table'); // 'table' | 'calendar'
  const [timelineFilter, setTimelineFilter] = useState('all'); // 'all' | 'today' | 'overdue' | 'week' | 'month'
  const [editingDueDateDebt, setEditingDueDateDebt] = useState(null);
  const [newDueDateVal, setNewDueDateVal] = useState('');
  const [showCreateDebt, setShowCreateDebt] = useState(false);
  const [newDebt, setNewDebt] = useState({
    type: 'customer_debt',
    partyName: '',
    partyPhone: '',
    customerId: '',
    supplierId: '',
    title: '',
    amount: '',
    dueDate: '',
    notes: '',
  });

  // Partners
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '', address: '', notes: '' });

  // Expenses
  const [expenses, setExpenses] = useState([]);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [newExpense, setNewExpense] = useState({ title: '', category: 'Guud', amount: '', notes: '' });

  // Staff & Functional Permissions
  const [staffList, setStaffList] = useState([]);
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [newStaff, setNewStaff] = useState({
    fullName: '',
    username: '',
    password: '',
    phone: '',
    permissions: ['sales'],
  });
  const [showEditStaff, setShowEditStaff] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);

  // Detailed Reports State
  const [reportPeriod, setReportPeriod] = useState('month'); // 'today' | 'week' | 'month' | 'year' | 'all' | 'custom'
  const [reportStartDate, setReportStartDate] = useState('');
  const [reportEndDate, setReportEndDate] = useState('');
  const [detailedReport, setDetailedReport] = useState(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [reportSearch, setReportSearch] = useState('');
  const [reportSubTab, setReportSubTab] = useState('overview'); // 'overview' | 'sales' | 'inventory' | 'debts' | 'expenses' | 'customers'

  // Excel Bulk Import & Export State (Admin only)
  const [showImportExcelModal, setShowImportExcelModal] = useState(false);
  const [excelImportFile, setExcelImportFile] = useState(null);
  const [excelPreviewRows, setExcelPreviewRows] = useState([]);
  const [isImportingExcel, setIsImportingExcel] = useState(false);

  const isAdmin = user.role === 'qandal_admin' || user.role === 'admin' || user.role === 'superadmin';

  // Excel Export Products
  const handleExportProductsExcel = () => {
    if (!isAdmin) {
      alert('Kaliya Maamulaha (Admin) ayaa loo oggol yahay inuu dabsado ama soo dejiyo xogta Excel.');
      return;
    }
    if (products.length === 0) {
      alert('Ma jirto alaab ku jirta bakhaarka oo la dhoofin karo.');
      return;
    }
    const exportData = products.map((p, idx) => ({
      '#': idx + 1,
      'Magaca Alaabta': p.name || '',
      'Qaybta (Category)': p.category || '',
      'Nooca (Subtype)': p.materialType || '',
      'Tirada Stock-ga': Number(p.stockQuantity) || 0,
      'Halbeegga (Unit)': p.stockUnit || p.unit || 'Xabbo',
      'Qiimaha Soo-iibka ($)': Number(p.costPrice) || 0,
      'Qiimaha Iibka ($)': Number(p.sellingPrice) || 0,
      'Digniinta Stock-ga': Number(p.alertQuantity) || 5,
      'Xaaladda': p.condition || 'Cusub',
      'Qaabka': p.shape || '',
      'Cabbir/Variant': p.variantName || '',
      'SKU / Koodhka': p.sku || '',
    }));
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Alaabta Al Nuur');
    XLSX.writeFile(workbook, `Alaabta_Al_Nuur_Construction_${new Date().toISOString().split('T')[0]}.xlsx`);
    notify('Xogta alaabta si guul leh ayaa loogu soo dejiyey qaab Excel (.xlsx)!');
  };

  // Download Sample Template for Products
  const handleDownloadExcelTemplate = () => {
    const sampleData = [
      {
        'Magaca Alaabta': 'Bir Qafiif 12mm',
        'Qaybta (Category)': 'Metals and Metal Hardware',
        'Nooca (Subtype)': 'Bir',
        'Tirada Stock-ga': 100,
        'Halbeegga (Unit)': 'Xabbo',
        'Qiimaha Soo-iibka ($)': 6.5,
        'Qiimaha Iibka ($)': 8.0,
        'Digniinta Stock-ga': 10,
        'Xaaladda': 'Cusub',
        'Qaabka': 'Dhegdheer',
        'Cabbir/Variant': '12mm',
        'SKU / Koodhka': 'BIR-12MM-01',
      },
      {
        'Magaca Alaabta': 'Shamiito Caadi',
        'Qaybta (Category)': 'Cement and Construction Powders',
        'Nooca (Subtype)': 'Shamiito',
        'Tirada Stock-ga': 200,
        'Halbeegga (Unit)': 'Kiish',
        'Qiimaha Soo-iibka ($)': 8.0,
        'Qiimaha Iibka ($)': 9.5,
        'Digniinta Stock-ga': 20,
        'Xaaladda': 'Cusub',
        'Qaabka': '',
        'Cabbir/Variant': '50kg',
        'SKU / Koodhka': 'SHAM-50KG',
      },
      {
        'Magaca Alaabta': 'Alwaax Muraale 4m',
        'Qaybta (Category)': 'Timber and Wood',
        'Nooca (Subtype)': 'Muraale',
        'Tirada Stock-ga': 50,
        'Halbeegga (Unit)': 'Xabbo',
        'Qiimaha Soo-iibka ($)': 4.2,
        'Qiimaha Iibka ($)': 5.5,
        'Digniinta Stock-ga': 5,
        'Xaaladda': 'Cusub',
        'Qaabka': '',
        'Cabbir/Variant': '4 mitir',
        'SKU / Koodhka': 'ALW-MUR-4M',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sample_Template');
    XLSX.writeFile(wb, 'Al_Nuur_Alaab_Template.xlsx');
  };

  // Parse Excel File on Selection
  const handleExcelFileChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    setExcelImportFile(file);
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rows = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
        if (!rows || rows.length === 0) {
          alert('Faylka Excel ma laha xog ama waa faaruq.');
          setExcelPreviewRows([]);
          return;
        }
        setExcelPreviewRows(rows);
      } catch (err) {
        console.error('Error parsing excel:', err);
        alert('Khalad ayaa ku dhacay akhrinta faylka Excel. Hubi inuu yahay .xlsx ama .xls sax ah.');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // Submit Bulk Import to Backend
  const handleConfirmImportExcel = async () => {
    if (!isAdmin) {
      alert('Kaliya Maamulaha (Admin) ayaa loo oggol yahay inuu soo geliyo alaabta Excel.');
      return;
    }
    if (excelPreviewRows.length === 0) {
      alert('Fadlan marka hore dooro fayl Excel oo sax ah.');
      return;
    }
    try {
      setIsImportingExcel(true);
      const res = await apiFetch('/api/products/bulk-import', {
        method: 'POST',
        body: JSON.stringify({ products: excelPreviewRows }),
      });
      if (res.success) {
        notify(res.message || 'Alaabta si guul leh ayaa loogu shubay nidaamka!');
        setShowImportExcelModal(false);
        setExcelImportFile(null);
        setExcelPreviewRows([]);
        await loadProducts();
      } else {
        alert(res.message || 'Khalad ayaa ku dhacay shubista alaabta.');
      }
    } catch (err) {
      console.error('Bulk import error:', err);
      alert('Cilad ayaa dhacday xilliga shubista alaabta: ' + (err.message || ''));
    } finally {
      setIsImportingExcel(false);
    }
  };

  const [notification, setNotification] = useState('');

  const productConditions = [...new Set(products.map((product) => product.condition).filter(Boolean))];
  const productVariants = [...new Set(products.map((product) => product.variantName).filter(Boolean))];
  const visibleProducts = products.filter((product) => (
    (selectedCondition === 'all' || product.condition === selectedCondition)
    && (selectedVariant === 'all' || product.variantName === selectedVariant)
  ));

  const notify = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(''), 4000);
  };

  const updateOfflineState = async () => {
    try {
      const counts = await getPendingCounts();
      setPendingSyncCount(counts.salesCount + counts.ordersCount);
      const countdown = await getOfflineCountdown();
      setOfflineCountdown(countdown);
    } catch {}
  };

  const handleManualSync = async () => {
    if (!navigator.onLine) {
      alert('Weli ma jiro internet. Fadlan hubi xiriirka internet-kaaga.');
      return;
    }
    setIsSyncingOffline(true);
    try {
      const result = await syncOfflineQueue({
        notify,
        refreshData: () => {
          loadProducts();
          loadSales();
          loadDebts();
          loadPartners();
          loadMetrics();
          loadDetailedReport();
        },
      });
      await updateOfflineState();
      if (result.success) {
        notify(`Sync-ga wuxuu ku dhammaaday si guul leh! (${result.syncedSales} iib, ${result.syncedOrders} dalab)`);
      }
    } finally {
      setIsSyncingOffline(false);
    }
  };

  const loadMetrics = async (period = dashboardPeriod) => {
    if (!enabledModules.includes('reports')) return;
    try {
      const res = await apiFetch(`/api/reports/dashboard?period=${encodeURIComponent(period)}`);
      if (res.success) setMetrics(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const dashboardPeriodLabels = isEn
    ? {
        today: 'Today',
        yesterday: 'Yesterday',
        month: 'This Month',
        all: 'All',
      }
    : {
        today: 'Maanta',
        yesterday: 'Shalay',
        month: 'Bishan',
        all: 'Dhammaan',
      };
  const dashboardPeriodLabel = dashboardPeriodLabels[dashboardPeriod] || (isEn ? 'Today' : 'Maanta');

  const loadDetailedReport = async (period = reportPeriod, sDate = reportStartDate, eDate = reportEndDate) => {
    if (!hasMenuPermission('reports') && !enabledModules.includes('reports')) return;
    setLoadingReport(true);
    try {
      const activePeriod = period || reportPeriod || 'month';
      let query = `?period=${activePeriod}`;
      if (activePeriod === 'custom') {
        if (sDate) query += `&startDate=${sDate}`;
        if (eDate) query += `&endDate=${eDate}`;
      }
      const res = await apiFetch(`/api/reports/detailed${query}`);
      if (res && res.success) {
        setDetailedReport(res.data);
        setMeta('lastOnlineSyncTime', Date.now()).catch(() => {});
      }
    } catch (err) {
      console.error('Detailed report fetch error:', err);
    } finally {
      setLoadingReport(false);
    }
  };

  const loadCategoriesAndUnits = async () => {
    if (!hasMenuPermission('inventory')) return;
    try {
      const res = await apiFetch('/api/products/meta/categories-and-units');
      if (res.success) {
        if (Array.isArray(res.categories) && res.categories.length > 0) {
          setCategoriesList(res.categories);
        }
        if (Array.isArray(res.categoryConfigs)) {
          setCategoryConfigs(res.categoryConfigs);
        }
        if (Array.isArray(res.units) && res.units.length > 0) {
          setUnitsList(res.units);
        }
      }
    } catch (err) {
      console.error('Error loading categories and units:', err);
    }
  };

  const loadProducts = async (overrideSearch = null, overrideCat = null) => {
    if (!hasMenuPermission('inventory') && !hasMenuPermission('sales')) return;
    try {
      const activeSearch = overrideSearch !== null ? overrideSearch : productSearch;
      const activeCat = overrideCat !== null ? overrideCat : selectedCategory;
      const catParam = activeCat !== 'Dhammaan' ? `&category=${encodeURIComponent(activeCat)}` : '';
      const res = await apiFetch(`/api/products?search=${encodeURIComponent(activeSearch)}${catParam}`);
      if (res.success) {
        setProducts(res.data);
        saveCachedProducts(res.data).catch(() => {});
        setMeta('lastOnlineSyncTime', Date.now()).catch(() => {});
      }
    } catch (err) {
      console.error(err);
      try {
        const cached = await getCachedProducts();
        if (cached && cached.length) {
          setProducts(cached);
        }
      } catch (cacheErr) {}
    }
  };

  const loadSales = async () => {
    if (!enabledModules.includes('sales')) return;
    try {
      const res = await apiFetch('/api/sales');
      if (res.success) setSalesHistory(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const loadWebsiteOrders = async () => {
    if (!hasMenuPermission('sales')) return;
    setLoadingWebsiteOrders(true);
    try {
      const res = await apiFetch('/api/website/orders');
      if (res.success) setWebsiteOrders(res.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingWebsiteOrders(false);
    }
  };

  const loadDebts = async () => {
    if (!enabledModules.includes('debts')) return;
    try {
      const res = await apiFetch('/api/debts');
      if (res.success) setDebts(res.data);
      const sumRes = await apiFetch('/api/debts/summary');
      if (sumRes.success) setDebtSummary(sumRes.data);
    } catch (err) {
      console.error(err);
    }
  };

  const loadPartners = async () => {
    try {
      const cRes = await apiFetch('/api/partners/customers');
      if (cRes.success) setCustomers(cRes.data);
      const sRes = await apiFetch('/api/partners/suppliers');
      if (sRes.success) setSuppliers(sRes.data);
    } catch (err) {
      console.error(err);
    }
  };

  const loadExpenses = async () => {
    if (!enabledModules.includes('expenses')) return;
    try {
      const res = await apiFetch('/api/expenses');
      if (res.success) setExpenses(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const loadStaff = async () => {
    if (!enabledModules.includes('users') || user.role !== 'qandal_admin') return;
    try {
      const res = await apiFetch('/api/qandal-users');
      if (res.success) setStaffList(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadMetrics();
    loadCategoriesAndUnits();
    loadProducts();
    loadSales();
    loadWebsiteOrders();
    loadDebts();
    loadPartners();
    loadExpenses();
    loadStaff();
    loadDetailedReport('month');

    // Initialize Offline Sync & Countdown monitoring
    const handleOnlineEvent = () => {
      setIsOnline(true);
      updateOfflineState();
      syncOfflineQueue({
        notify,
        refreshData: () => {
          loadProducts();
          loadSales();
          loadDebts();
          loadPartners();
          loadMetrics();
          loadDetailedReport();
        },
      }).then(() => updateOfflineState());
    };

    const handleOfflineEvent = () => {
      setIsOnline(false);
      updateOfflineState();
    };

    const handleSyncDone = () => {
      updateOfflineState();
    };

    window.addEventListener('online', handleOnlineEvent);
    window.addEventListener('offline', handleOfflineEvent);
    window.addEventListener('khandal:offline-sync-completed', handleSyncDone);

    updateOfflineState();
    const interval = setInterval(() => {
      updateOfflineState();
    }, 15000);

    return () => {
      window.removeEventListener('online', handleOnlineEvent);
      window.removeEventListener('offline', handleOfflineEvent);
      window.removeEventListener('khandal:offline-sync-completed', handleSyncDone);
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (currentTab === 'website-orders') loadWebsiteOrders(websiteOrderFilter);
    if (currentTab === 'reports') loadDetailedReport(reportPeriod);
  }, [currentTab, websiteOrderFilter]);

  useEffect(() => {
    loadProducts();
  }, [productSearch, selectedCategory]);

  useEffect(() => {
    if (cart.length === 0 || currentTab !== 'sales') {
      setPosDrawerOpen(false);
    }
  }, [cart.length, currentTab]);

  useEffect(() => {
    if (!posDrawerOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setPosDrawerOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [posDrawerOpen]);

  // Cart logic with strict stock limit check
  const addToCart = (product, selectedSaleUnit = null) => {
    if (product.status === 'inactive') {
      alert(`Alaabta '${product.name}' waa inactive oo lama iibin karo.`);
      return;
    }
    const availableStock = Number(product.stockQuantity) || 0;
    const saleUnits = saleUnitsForProduct(product);
    if (saleUnits.length === 0) {
      alert(`Alaabta '${product.name}' ma laha selling unit sax ah.`);
      return;
    }
    const saleUnit = selectedSaleUnit || saleUnits[0];
    const saleUnitPrice = Number(saleUnit.price ?? product.sellingPrice) || 0;
    const conversion = Number(saleUnit.fromStock) || 1;
    const amountStep = Number(product.amountStep) || 0.25;
    const minSaleQty = Number(saleUnit.minQuantity) || 1;
    const saleStep = Number(saleUnit.step) || 1;
    if (availableStock <= 0) {
      alert(`Alaabta '${product.name}' bakhaarka waa ay ka dhamaatay (0 ${product.stockUnit || product.unit}).`);
      return;
    }

    const existing = cart.find((item) => item.productId === product._id);
    if (product.sellByAmount) {
      const amount = Number(window.prompt(`Geli lacagta ${product.name} (ugu yar $${amountStep.toFixed(2)})`, amountStep.toFixed(2)));
      if (!Number.isFinite(amount) || amount < amountStep || Math.abs((amount - amountStep) / amountStep - Math.round((amount - amountStep) / amountStep)) > 0.00001) {
        alert(`Lacagtu waa inay ka bilaabataa ${amountStep} oo ay ku socotaa tallaabooyin sax ah.`);
        return;
      }
      const stockUsed = saleUnitPrice > 0 ? (amount / saleUnitPrice) * conversion : Infinity;
      if (stockUsed > availableStock) {
        alert(`Lacagtaas waxay ka badan tahay stock-ga hadda yaalla.`);
        return;
      }
      const amountItem = {
        productId: product._id,
        productName: product.name,
        unit: saleUnit.name,
        saleUnit: saleUnit.name,
        unitConversion: conversion,
        unitPrice: saleUnitPrice,
        quantity: 1,
        amount,
        rawSubtotal: amount,
        discountAmount: '',
        isAmountSale: true,
        subtotal: amount,
      };
      setCart(existing ? cart.map((item) => {
        if (item.productId !== product._id) return item;
        const nextAmt = item.amount + amount;
        const itemDisc = Math.min(nextAmt, Math.max(0, Number(item.discountAmount) || 0));
        return { ...item, amount: nextAmt, rawSubtotal: nextAmt, subtotal: Math.max(0, nextAmt - itemDisc) };
      }) : [...cart, amountItem]);
      return;
    }

    const availableSaleQty = availableStock / conversion;
    if (!existing && minSaleQty > availableSaleQty + 0.000001) {
      alert(`Stock-ga kuma filna minimum-ka iibka (${minSaleQty} ${saleUnit.name}).`);
      return;
    }
    if (existing) {
      if (existing.quantity + saleStep > availableSaleQty + 0.000001) {
        alert(
          `Ma qaadi kartid wax ka badan tirada stock-ga! Stock-ga hadda yaalla waa ${availableStock} ${product.stockUnit || product.unit}.`
        );
        return;
      }
      const nextQty = existing.quantity + saleStep;
      setCart(
        cart.map((item) => {
          if (item.productId !== product._id) return item;
          const rawSub = nextQty * item.unitPrice;
          const itemDisc = Math.min(rawSub, Math.max(0, Number(item.discountAmount) || 0));
          return { ...item, quantity: nextQty, rawSubtotal: rawSub, subtotal: Math.max(0, rawSub - itemDisc) };
        })
      );
    } else {
      const rawSub = minSaleQty * saleUnitPrice;
      setCart([
        ...cart,
        {
          productId: product._id,
          productName: product.name,
          unit: saleUnit.name,
          saleUnit: saleUnit.name,
          unitConversion: conversion,
          unitPrice: saleUnitPrice,
          quantity: minSaleQty,
          rawSubtotal: rawSub,
          discountAmount: '',
          subtotal: rawSub,
        },
      ]);
    }
  };

  const updateCartQty = (productId, delta) => {
    const prod = products.find((p) => p._id === productId);
    const availableStock = prod ? Number(prod.stockQuantity) || 0 : Infinity;

    setCart(
      cart
        .map((item) => {
          if (item.productId === productId) {
            if (item.isAmountSale) {
              const amountStep = Number(prod?.amountStep) || 0.25;
              const newAmount = Math.max(amountStep, Number(item.amount || amountStep) + (delta * amountStep));
              const stockUsed = Number(item.unitPrice) > 0 ? (newAmount / Number(item.unitPrice)) * (Number(item.unitConversion) || 1) : Infinity;
              if (stockUsed > availableStock + 0.000001) return item;
              const itemDisc = Math.min(newAmount, Math.max(0, Number(item.discountAmount) || 0));
              return { ...item, amount: newAmount, rawSubtotal: newAmount, subtotal: Math.max(0, newAmount - itemDisc) };
            }
            const conversion = Number(item.unitConversion) || 1;
            const maxSaleQty = availableStock / conversion;
            const activeUnitDef = prod ? saleUnitsForProduct(prod).find((u) => u.name === item.saleUnit) : null;
            const step = Number(activeUnitDef?.step) || 1;
            if (delta > 0 && item.quantity + step > maxSaleQty + 0.000001) {
              alert(
                `Ma dhaafi kartid tirada stock-ga! Stock-ga ugu badan ee yaalla waa ${availableStock} ${prod?.stockUnit || prod?.unit}.`
              );
              return item;
            }
            const minQty = Number(activeUnitDef?.minQuantity) || 1;
            const newQty = Math.round(Math.max(minQty, Math.min(maxSaleQty, item.quantity + (delta * step))) * 10000) / 10000;
            const rawSub = Math.round((newQty * item.unitPrice + Number.EPSILON) * 100) / 100;
            const itemDisc = Math.min(rawSub, Math.max(0, Number(item.discountAmount) || 0));
            return { ...item, quantity: newQty, rawSubtotal: rawSub, subtotal: Math.max(0, rawSub - itemDisc) };
          }
          return item;
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const setCartItemQty = (productId, exactQty) => {
    const prod = products.find((p) => p._id === productId);
    const availableStock = prod ? Number(prod.stockQuantity) || 0 : Infinity;
    setCart(
      cart.map((item) => {
        if (item.productId !== productId || item.isAmountSale) return item;
        const conversion = Number(item.unitConversion) || 1;
        const maxSaleQty = availableStock / conversion;
        if (exactQty === '' || exactQty === null || exactQty === undefined) {
          return { ...item, quantity: '', rawSubtotal: 0, subtotal: 0 };
        }
        const parsed = Number(exactQty);
        if (!Number.isFinite(parsed) || parsed < 0) return item;
        let nextQty = Math.round(parsed * 10000) / 10000;
        if (nextQty > maxSaleQty + 0.000001) {
          nextQty = Math.floor(maxSaleQty * 100) / 100;
        }
        const rawSub = Math.round((nextQty * item.unitPrice + Number.EPSILON) * 100) / 100;
        const itemDisc = Math.min(rawSub, Math.max(0, Number(item.discountAmount) || 0));
        return { ...item, quantity: exactQty, rawSubtotal: rawSub, subtotal: Math.max(0, rawSub - itemDisc) };
      })
    );
  };

  const updateCartItemDiscount = (productId, rawDiscountVal) => {
    setCart(
      cart.map((item) => {
        if (item.productId !== productId) return item;
        const rawSub = Number(item.rawSubtotal ?? (item.isAmountSale ? item.amount : item.quantity * item.unitPrice)) || 0;
        if (rawDiscountVal === '') {
          return { ...item, discountAmount: '', subtotal: rawSub };
        }
        const parsedDisc = Math.max(0, Math.min(rawSub, Number(rawDiscountVal) || 0));
        return {
          ...item,
          discountAmount: rawDiscountVal,
          rawSubtotal: rawSub,
          subtotal: Math.max(0, rawSub - parsedDisc),
        };
      })
    );
  };

  const removeFromCart = (productId) => {
    setCart(cart.filter((item) => item.productId !== productId));
  };

  const cartRawSubtotal = cart.reduce((sum, item) => sum + (Number(item.rawSubtotal ?? (item.isAmountSale ? item.amount : item.quantity * item.unitPrice)) || 0), 0);
  const cartItemDiscounts = cart.reduce((sum, item) => {
    const rawSub = Number(item.rawSubtotal ?? (item.isAmountSale ? item.amount : item.quantity * item.unitPrice)) || 0;
    return sum + Math.max(0, Math.min(rawSub, Number(item.discountAmount) || 0));
  }, 0);
  const cartSubtotalAfterItemDiscounts = Math.max(0, cartRawSubtotal - cartItemDiscounts);
  const orderDiscountNum = Math.max(0, Math.min(cartSubtotalAfterItemDiscounts, Number(saleOrderDiscount) || 0));
  const cartTotal = Math.max(0, cartSubtotalAfterItemDiscounts - orderDiscountNum);
  const cartTotalQty = Number(cart.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0).toFixed(3));
  const isCash = paymentMode === 'cash';
  const isPending = paymentMode === 'pending';
  const isCredit = paymentMode === 'credit';
  const paidVal = isCash ? cartTotal : isPending ? 0 : (saleAmountPaid !== '' ? Number(saleAmountPaid) : 0);
  const debtRemainder = isPending ? 0 : Math.max(0, cartTotal - paidVal);
  const pendingSales = salesHistory.filter((s) => s.paymentStatus === 'pending');

  // Submit Sale (guarded against double-click duplicate sales)
  const handleCompleteSale = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (isSubmittingSaleRef.current) return;
    if (cart.length === 0) {
      alert('Fadlan ku dar alaab la iibinayo.');
      return;
    }

    const invalidItem = cart.find(
      (item) => !item.isAmountSale && (item.quantity === '' || Number(item.quantity) <= 0 || !Number.isFinite(Number(item.quantity)))
    );
    if (invalidItem) {
      alert(`Fadlan geli tiro sax ah alaabta '${invalidItem.productName}'.`);
      return;
    }

    if (isCredit && !saleCustomerName.trim()) {
      alert('Fadlan qor magaca macmiilka deynta qaadanaya.');
      return;
    }

    if (isCredit && !saleCustomerPhone.trim()) {
      alert('Fadlan qor lambarka taleefanka macmiilka deynta qaadanaya.');
      return;
    }

    isSubmittingSaleRef.current = true;
    setIsSubmittingSale(true);

    const executeOfflineSale = async () => {
      const offlineCheck = await assertCanMakeOfflineSale();
      if (!offlineCheck.allowed) {
        alert('🔴 Muddadii 3-da Maalmood (72h) ee Offline-ka way dhammaatay! Fadlan internet ku xir si xogta loo hubiyo.');
        return false;
      }

      const offlineInvoiceNumber = `INV-OFF-${Date.now().toString().slice(-6)}`;
      const idempotencyKey = saleRequestKeyRef.current || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const custName = isCash
        ? 'Macmiil Toos ah'
        : isPending
        ? (saleCustomerName.trim() || 'Macmiil (Pending)')
        : saleCustomerName.trim();
      const custPhone = isCredit ? saleCustomerPhone.trim() : saleCustomerPhone;

      const offlineSaleData = {
        customerName: custName,
        customerPhone: custPhone,
        items: cart.map((item) => ({
          ...item,
          discountAmount: Math.max(0, Number(item.discountAmount) || 0),
        })),
        orderDiscount: orderDiscountNum,
        discountAmount: orderDiscountNum,
        totalAmount: cartTotal,
        amountPaid: paidVal,
        debtAmount: debtRemainder,
        isPending,
        paymentStatus: isPending ? 'pending' : (debtRemainder > 0 && paidVal > 0 ? 'partial' : debtRemainder > 0 ? 'debt' : 'paid'),
        paymentNote: salePaymentNote || (isCash ? 'Kaash Toos ah' : isPending ? 'Dalab Pending ah (Sugaya bixinta)' : 'Deyn'),
        dueDate: isCredit && saleDueDate ? saleDueDate : null,
        idempotencyKey,
        invoiceNumber: offlineInvoiceNumber,
        isOfflineSale: true,
        offlineCreatedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };

      // 1. Deduct local stock in state
      setProducts((prev) =>
        prev.map((prod) => {
          const cartItem = cart.find((c) => (c.productId || c._id) === (prod.id || prod._id));
          if (!cartItem) return prod;
          const currentQty = Number(prod.stockQuantity ?? prod.stock ?? 0);
          const soldQty = Number(cartItem.quantity || 1);
          return {
            ...prod,
            stockQuantity: Math.max(0, currentQty - soldQty),
            stock: Math.max(0, currentQty - soldQty),
          };
        })
      );

      // 2. Deduct local stock in offlineDb
      for (const item of cart) {
        const prodId = item.productId || item._id;
        if (prodId) {
          updateLocalProductStock(prodId, Number(item.quantity) || 1).catch(() => {});
        }
      }

      // 3. Enqueue to IndexedDB offline queue
      await enqueueOfflineSale(offlineSaleData);
      await updateOfflineState();

      // 4. Open receipt modal and notify
      notify(`🟡 Iibka (${offlineInvoiceNumber}) waxaa lagu fuliyey qaabka Offline! Rasiidka waa la jaray.`);
      setCompletedSale(offlineSaleData);

      // 5. Clear cart and reset form
      setCart([]);
      setPosDrawerOpen(false);
      setSaleCustomerName('');
      setSaleCustomerPhone('');
      setSaleAmountPaid('');
      setSaleOrderDiscount('');
      setSaleDueDate('');
      setSalePaymentNote('');
      setShowOptionalNote(false);
      if (isPending) setPaymentMode('cash');
      saleRequestKeyRef.current = null;
      return true;
    };

    if (!navigator.onLine) {
      await executeOfflineSale();
      isSubmittingSaleRef.current = false;
      setIsSubmittingSale(false);
      return;
    }

    try {
      const idempotencyKey = saleRequestKeyRef.current || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      saleRequestKeyRef.current = idempotencyKey;
      const res = await apiFetch('/api/sales', {
        method: 'POST',
        body: JSON.stringify({
          customerName: isCash
            ? 'Macmiil Toos ah'
            : isPending
            ? (saleCustomerName.trim() || 'Macmiil (Pending)')
            : saleCustomerName.trim(),
          customerPhone: isCredit ? saleCustomerPhone.trim() : saleCustomerPhone,
          items: cart.map((item) => ({
            ...item,
            discountAmount: Math.max(0, Number(item.discountAmount) || 0),
          })),
          orderDiscount: orderDiscountNum,
          discountAmount: orderDiscountNum,
          amountPaid: paidVal,
          isPending,
          paymentStatus: isPending ? 'pending' : undefined,
          paymentNote: salePaymentNote || (isCash ? 'Kaash Toos ah' : isPending ? 'Dalab Pending ah (Sugaya bixinta)' : 'Deyn'),
          dueDate: isCredit && saleDueDate ? saleDueDate : null,
          idempotencyKey,
        }),
      });

      if (res.success) {
        notify(
          isPending
            ? `Dalabka ${res.data.invoiceNumber} waxaa la geliyey Pending! Marka uu lacagta bixiyo guji Approve.`
            : `Iibka ${res.data.invoiceNumber} si guul leh ayaa loo fuliyey!`
        );
        if (res.customer && res.customer._id) {
          setCustomers((prev) => {
            const exists = prev.some((c) => c._id === res.customer._id);
            return exists
              ? prev.map((c) => (c._id === res.customer._id ? res.customer : c))
              : [res.customer, ...prev];
          });
        }
        setCompletedSale(res.data);
        setCart([]);
        setPosDrawerOpen(false);
        setSaleCustomerName('');
        setSaleCustomerPhone('');
        setSaleAmountPaid('');
        setSaleOrderDiscount('');
        setSaleDueDate('');
        setSalePaymentNote('');
        setShowOptionalNote(false);
        if (isPending) setPaymentMode('cash');
        saleRequestKeyRef.current = null;
        loadProducts();
        loadSales();
        loadDebts();
        loadPartners();
        loadMetrics();
        loadDetailedReport();
      }
    } catch (err) {
      if (!navigator.onLine || err.message?.includes('Failed to fetch') || err.message?.includes('NetworkError') || err.message?.includes('network')) {
        await executeOfflineSale();
      } else {
        alert(err.message);
      }
    } finally {
      isSubmittingSaleRef.current = false;
      setIsSubmittingSale(false);
    }
  };

  const handleApprovePendingSale = async (sale) => {
    if (!sale?._id) return;
    try {
      const res = await apiFetch(`/api/sales/${sale._id}/approve`, {
        method: 'PATCH',
      });
      if (res.success) {
        notify(res.message || `Dalabka ${sale.invoiceNumber} waa la Approve-gareeyey!`);
        setCompletedSale((prev) => (prev && prev._id === sale._id ? res.data : prev));
        loadSales();
        loadProducts();
        loadMetrics();
        loadDetailedReport();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCancelSale = async (sale) => {
    if (!sale?._id) return;
    if (sale.paymentStatus === 'cancelled') {
      alert('Iibkan hore ayaa loo baajiyey/dib loogu celiyey.');
      return;
    }

    const isPending = sale.paymentStatus === 'pending';
    const createdAt = sale.createdAt ? new Date(sale.createdAt) : new Date();
    const hoursElapsed = Math.max(0, (Date.now() - createdAt.getTime()) / (1000 * 60 * 60));

    if (!isPending && hoursElapsed > 24) {
      alert(`Iibkan lagama noqon karo sababtoo ah waxaa ka soo wareegtay in ka badan 24 saacadood (${Math.floor(hoursElapsed)} saac ayaa laga joogaa).`);
      return;
    }

    const hoursRemaining = Math.max(0, Math.floor(24 - hoursElapsed));
    const confirmPrompt = isPending
      ? `Ma hubtaa inaad baajiso dalabka Pending-ka ah (${sale.invoiceNumber}) oo alaabta bakhaarka lagu celiyo?`
      : `⚠️ DIGTOONI: Ma hubtaa inaad DIB U CELISO / BAAJISO iibkan (${sale.invoiceNumber})?

• Wadarta: $${Number(sale.totalAmount || 0).toFixed(2)}
• Macmiilka: ${sale.customerName || 'Macmiil Toos ah'}
• Waqtiga ka harsan 24-ka saac: ${hoursRemaining} saacadood

Natiijada:
1. Dhammaan alaabtii ku jirtay rasiidkan waxay DIB UGU LAABANAYSA BAKHAARKA (Stock-ga).
2. Haddii deyn ku jirtay, xisaabta macmiilka waa laga goynayaa.
3. Warbixinta dakhliga iyo xisaabaadka iibka waa laga jari doonaa.`;

    if (!window.confirm(confirmPrompt)) return;

    const defaultReason = isPending ? 'Dalab pending ah oo la baajiyey' : 'Iib khaldan oo dib loo celiyey (24h)';
    const reason = window.prompt(
      'Fadlan qor sababta dib-u-celinta (tusaale: Qalad baa ku dhacay / Iib labalaabmay / Macmiilku waa celiyey):',
      defaultReason
    );
    if (reason === null) return;

    try {
      const res = await apiFetch(`/api/sales/${sale._id}/cancel`, {
        method: 'PATCH',
        body: JSON.stringify({ reason: reason.trim() || defaultReason }),
      });
      if (res.success) {
        notify(res.message || `Iibka ${sale.invoiceNumber} waa la baajiyey, alaabtiina bakhaarka ayaa lagu celiyey.`);
        setCompletedSale((prev) => (prev && prev._id === sale._id ? null : prev));
        loadSales();
        loadProducts();
        loadDebts();
        loadPartners();
        loadMetrics();
        loadDetailedReport();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCancelPendingSale = handleCancelSale;

  const renderSaleStatusBadge = (status) => {
    if (status === 'paid') {
      return <span className="badge badge-active">{isEn ? 'Paid' : 'La Bixiyey'}</span>;
    }
    if (status === 'pending') {
      return <span className="badge badge-blue">{isEn ? 'Pending' : 'Pending (Sugaya)'}</span>;
    }
    if (status === 'partial') {
      return <span className="badge badge-warning">{isEn ? 'Partial' : 'Qayb La Bixiyey'}</span>;
    }
    if (status === 'cancelled') {
      return <span className="badge badge-suspended" style={{ background: '#fef2f2', color: '#dc2626', borderColor: '#fca5a5' }}>{isEn ? 'Voided / Cancelled' : 'La Baajiyey / Celiyey'}</span>;
    }
    return <span className="badge badge-suspended">{isEn ? 'Debt' : 'Deyn'}</span>;
  };

  const renderSaleActionButtons = (sale) => {
    const isCancelled = sale.paymentStatus === 'cancelled';
    const isPending = sale.paymentStatus === 'pending';
    const createdAt = sale.createdAt ? new Date(sale.createdAt) : new Date();
    const hoursElapsed = Math.max(0, (Date.now() - createdAt.getTime()) / (1000 * 60 * 60));
    const canVoid = !isCancelled && (isPending || hoursElapsed <= 24);
    const hoursRemaining = Math.max(0, Math.floor(24 - hoursElapsed));

    return (
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
        {isPending && (
          <button
            type="button"
            className="btn btn-success btn-sm"
            style={{ padding: '4px 10px', fontSize: '11.5px', gap: '4px', height: 'auto' }}
            onClick={() => handleApprovePendingSale(sale)}
            title={isEn ? 'Approve & Mark Paid' : 'Approve / Waa Bixiyey'}
          >
            <Check size={13} />
            <span>{isEn ? 'Approve' : 'Approve'}</span>
          </button>
        )}
        <button
          type="button"
          className="btn btn-secondary"
          style={{ padding: '4px 10px', fontSize: '11.5px', gap: '4px', height: 'auto' }}
          onClick={() => setCompletedSale(sale)}
          title="Fiiri & Daabac Rasiidka"
        >
          <Receipt size={13} color="#2563eb" />
          <span>Rasiid</span>
        </button>
        {canVoid ? (
          <button
            type="button"
            className="btn btn-outline-danger btn-sm"
            style={{
              padding: '4px 9px',
              fontSize: '11.5px',
              gap: '4px',
              height: 'auto',
              borderRadius: '6px',
              borderColor: '#f87171',
              color: '#dc2626',
              background: '#fff',
            }}
            onClick={() => handleCancelSale(sale)}
            title={isPending ? 'Baaji dalabka pending-ka ah' : `Dib u celi iibkan (${hoursRemaining} saac ayaa ka harsan 24-ka saac)`}
          >
            <RotateCcw size={13} />
            <span>{isPending ? (isEn ? 'Cancel' : 'Baaji') : (isEn ? 'Return (24h)' : 'Dib u celi (24h)')}</span>
          </button>
        ) : isCancelled ? (
          <span style={{ fontSize: '11px', color: '#94a3b8', fontStyle: 'italic', padding: '2px 6px' }}>
            {isEn ? 'Voided' : 'La Celiyey'}
          </span>
        ) : null}
      </div>
    );
  };

  // Add Product (with strict double-tap guard)
  const handleAddProductSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingProductRef.current) return;
    const validationMessage = validateProductForm(newProduct);
    if (validationMessage) {
      alert(validationMessage);
      return;
    }
    isSubmittingProductRef.current = true;
    setIsSubmittingProduct(true);
    try {
      const res = await apiFetch('/api/products', {
        method: 'POST',
        body: JSON.stringify(prepareProductPayload(newProduct)),
      });
      if (res.success) {
        notify(res.message);
        setShowAddProduct(false);
        setNewProduct(makeProductForm('', unitsList[0] || 'Xabbo'));

        // Reset all search and filter conditions so newly added product is immediately visible
        setProductSearch('');
        setSelectedCondition('all');
        setSelectedVariant('all');
        setSelectedCategory('Dhammaan');
        setInventorySubTab('items');

        await loadCategoriesAndUnits();
        await loadProducts('', 'Dhammaan');
        loadMetrics();
      }
    } catch (err) {
      alert(err.message);
    } finally {
      isSubmittingProductRef.current = false;
      setIsSubmittingProduct(false);
    }
  };

  // Update Product
  const handleUpdateProductSubmit = async (e) => {
    e.preventDefault();
    if (!editingProduct) return;
    const validationMessage = validateProductForm(editingProduct);
    if (validationMessage) {
      alert(validationMessage);
      return;
    }
    try {
      const res = await apiFetch(`/api/products/${editingProduct._id}`, {
        method: 'PUT',
        body: JSON.stringify(prepareProductPayload(editingProduct)),
      });
      if (res.success) {
        notify(res.message);
        setEditingProduct(null);
        await loadCategoriesAndUnits();
        await loadProducts();
        loadMetrics();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  // Delete Product
  const handleDeleteProduct = async (product) => {
    if (!window.confirm(`Ma hubtaa inaad tirtirto alaabta '${product.name}'?`)) return;
    try {
      const res = await apiFetch(`/api/products/${product._id}`, {
        method: 'DELETE',
      });
      if (res.success) {
        notify(res.message);
        loadProducts();
        loadMetrics();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const handleReceiveStock = async (e) => {
    e.preventDefault();
    if (!stockReceivingProduct || !stockReceiveForm.quantity) return;
    try {
      const pieceLengths = String(stockReceiveForm.pieceLengths || '')
        .split(/[\n,]+/)
        .map((value) => Number(value.trim()))
        .filter((value) => Number.isFinite(value) && value > 0);
      const res = await apiFetch(`/api/products/${stockReceivingProduct._id}/adjust-stock`, {
        method: 'POST',
        body: JSON.stringify({
          receivedQuantity: Number(stockReceiveForm.quantity),
          purchaseUnit: stockReceiveForm.purchaseUnit || undefined,
          ...(pieceLengths.length > 0 ? { pieceLengths } : {}),
          ...(stockReceiveForm.totalCost !== '' && Number(stockReceiveForm.totalCost) >= 0 ? { totalCost: Number(stockReceiveForm.totalCost) } : {}),
          ...(stockReceiveForm.note ? { note: stockReceiveForm.note } : {}),
        }),
      });
      if (res.success) {
        notify(res.message);
        setStockReceivingProduct(null);
        setStockReceiveForm({ quantity: '', purchaseUnit: '', pieceLengths: '', totalCost: '', note: '' });
        loadProducts();
        loadMetrics();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const openRestockHistoryModal = async (product) => {
    setRestockHistoryModal({ loading: true, product, summary: null, logs: [] });
    try {
      const res = await apiFetch(`/api/products/${product._id}/restock-history`);
      if (res.success) {
        setRestockHistoryModal({
          loading: false,
          product: res.data.product,
          summary: res.data.summary,
          logs: res.data.logs || [],
        });
      } else {
        setRestockHistoryModal(null);
      }
    } catch (err) {
      alert(err.message);
      setRestockHistoryModal(null);
    }
  };

  // Repay Debt
  const handleRepayDebtSubmit = async (e) => {
    e.preventDefault();
    if (!payingDebt || !repayAmount) return;

    try {
      const res = await apiFetch(`/api/debts/${payingDebt._id}/pay`, {
        method: 'POST',
        body: JSON.stringify({ amount: Number(repayAmount), paymentNote: repayNote }),
      });
      if (res.success) {
        notify(res.message);
        setPayingDebt(null);
        setRepayAmount('');
        setRepayNote('');
        await Promise.all([
          loadDebts(),
          loadPartners(),
          loadMetrics(),
          loadDetailedReport(),
        ]);
      }
    } catch (err) {
      alert(err.message);
    }
  };

  // Update Debt Due Date (Ballanta Bixinta)
  const handleUpdateDebtDueDate = async (debtId, newDueDate) => {
    try {
      const res = await apiFetch(`/api/debts/${debtId}/due-date`, {
        method: 'PATCH',
        body: JSON.stringify({ dueDate: newDueDate || null }),
      });
      if (res.success) {
        notify('Taariikhda ballanta bixinta deynta si guul leh ayaa loo beddelay.');
        setEditingDueDateDebt(null);
        setNewDueDateVal('');
        loadDebts();
      }
    } catch (err) {
      alert(err.message || 'Khalad ayaa dhacay.');
    }
  };

  // Create Manual Debt
  const handleCreateDebtSubmit = async (e) => {
    e.preventDefault();
    if (!newDebt.partyName.trim() || !newDebt.title.trim() || !newDebt.amount) {
      alert('Fadlan buuxi magaca, sababta, iyo lacagta deynta / Please fill party name, title, and amount');
      return;
    }
    if (Number(newDebt.amount) <= 0) {
      alert('Lacagtu waa inay ka weynaataa $0 / Amount must be greater than $0');
      return;
    }

    try {
      const res = await apiFetch('/api/debts', {
        method: 'POST',
        body: JSON.stringify(newDebt),
      });
      if (res.success) {
        notify(res.message || 'Deynta cusub si guul leh ayaa loo diiwaangeliyey / Debt recorded successfully');
        setShowCreateDebt(false);
        setNewDebt({
          type: 'customer_debt',
          partyName: '',
          partyPhone: '',
          customerId: '',
          supplierId: '',
          title: '',
          amount: '',
          dueDate: '',
          notes: '',
        });
        loadDebts();
        loadPartners();
        loadMetrics();
        loadDetailedReport();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const isDebtDueTodayOrOverdue = (d) => {
    if (!d?.dueDate || d.status === 'cleared') return false;
    const due = new Date(d.dueDate);
    due.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return due.getTime() <= today.getTime();
  };

  const isDebtOverdue = (d) => {
    if (!d?.dueDate || d.status === 'cleared') return false;
    const due = new Date(d.dueDate);
    due.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return due.getTime() < today.getTime();
  };

  const isDebtDueToday = (d) => {
    if (!d?.dueDate || d.status === 'cleared') return false;
    const due = new Date(d.dueDate);
    due.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return due.getTime() === today.getTime();
  };

  // Filtered Debts List
  const filteredDebts = debts.filter((d) => {
    if (debtFilterType === 'customer_debt' && d.type !== 'customer_debt') return false;
    if (debtFilterType === 'supplier_payable' && d.type !== 'supplier_payable') return false;
    if (debtFilterType === 'active' && d.status === 'cleared') return false;
    if (debtFilterType === 'overdue_today' && !isDebtDueTodayOrOverdue(d)) return false;
    if (debtFilterType === 'cleared' && d.status !== 'cleared') return false;

    if (debtSearch.trim()) {
      const q = debtSearch.toLowerCase();
      const matchName = (d.partyName || '').toLowerCase().includes(q);
      const matchPhone = (d.partyPhone || '').toLowerCase().includes(q);
      const matchTitle = (d.title || '').toLowerCase().includes(q);
      return matchName || matchPhone || matchTitle;
    }
    return true;
  });

  const dueTodayOrOverdueDebts = debts.filter((d) => isDebtDueTodayOrOverdue(d));
  const dueTodayOrOverdueTotal = dueTodayOrOverdueDebts.reduce(
    (sum, d) => sum + (Number(d.remainingAmount) || 0),
    0
  );

  const renderDebtDueDateControl = (d) => {
    const overdue = isDebtOverdue(d);
    const dueToday = isDebtDueToday(d);

    if (editingDueDateDebt === d._id) {
      return (
        <div className="debt-inline-date-edit" onClick={(e) => e.stopPropagation()}>
          <input
            type="date"
            className="form-input"
            value={newDueDateVal}
            onChange={(e) => setNewDueDateVal(e.target.value)}
            style={{ height: '30px', padding: '2px 6px', fontSize: '11.5px', width: '130px' }}
          />
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ height: '30px', padding: '0 8px', fontSize: '11px' }}
            onClick={() => handleUpdateDebtDueDate(d._id, newDueDateVal)}
            title="Kaydi Ballanta"
          >
            <Check size={13} />
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ height: '30px', padding: '0 8px', fontSize: '11px' }}
            onClick={() => {
              setEditingDueDateDebt(null);
              setNewDueDateVal('');
            }}
            title="Ka noqo"
          >
            <X size={13} />
          </button>
        </div>
      );
    }

    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
        {d.dueDate ? (
          <span
            className={`debt-due-pill ${
              d.status === 'cleared'
                ? 'cleared'
                : overdue
                ? 'overdue'
                : dueToday
                ? 'today'
                : 'upcoming'
            }`}
          >
            <Calendar size={11} />
            <span>
              {d.status !== 'cleared' && overdue
                ? `Dhaafay (${new Date(d.dueDate).toLocaleDateString()})`
                : d.status !== 'cleared' && dueToday
                ? 'Maanta'
                : new Date(d.dueDate).toLocaleDateString()}
            </span>
          </span>
        ) : (
          <span style={{ color: '#94a3b8', fontSize: '11.5px' }}>Ballan la&apos;aan</span>
        )}
        {d.status !== 'cleared' && (
          <button
            type="button"
            className="debt-date-edit-btn"
            onClick={() => {
              setEditingDueDateDebt(d._id);
              setNewDueDateVal(d.dueDate ? new Date(d.dueDate).toISOString().split('T')[0] : '');
            }}
            title="Beddel ama u qabo taariikhda ballanta"
          >
            <CalendarDays size={12} />
          </button>
        )}
      </div>
    );
  };

  // Filtered Report Sales List (uses period sales from detailedReport, fallback to all sales)
  const filteredReportSales = (detailedReport?.recentSales || detailedReport?.sales || salesHistory || []).filter((s) => {
    if (!reportSearch.trim()) return true;
    const q = reportSearch.toLowerCase();
    const matchInv = (s.invoiceNumber || '').toLowerCase().includes(q);
    const matchCust = (s.customerName || '').toLowerCase().includes(q);
    const matchPhone = (s.customerPhone || '').toLowerCase().includes(q);
    const matchStatus = (s.paymentStatus || '').toLowerCase().includes(q);
    const matchItems = (s.items || []).some((it) => (it.productName || '').toLowerCase().includes(q));
    return matchInv || matchCust || matchPhone || matchStatus || matchItems;
  });

  // Filtered Top Products for Report
  const filteredTopProducts = (detailedReport?.productsSold || detailedReport?.topProducts || []).filter((tp) => {
    if (!reportSearch.trim()) return true;
    const q = reportSearch.toLowerCase();
    return (
      (tp.name || '').toLowerCase().includes(q) ||
      (tp.category || '').toLowerCase().includes(q) ||
      (tp.details || '').toLowerCase().includes(q)
    );
  });

  // Filtered Modules for Dedicated Reports
  const filteredReportDebts = debts.filter((d) => {
    if (!reportSearch.trim()) return true;
    const q = reportSearch.toLowerCase();
    return (
      (d.customerName || d.partyName || '').toLowerCase().includes(q) ||
      (d.customerPhone || d.partyPhone || '').toLowerCase().includes(q) ||
      (d.title || '').toLowerCase().includes(q) ||
      (d.notes || '').toLowerCase().includes(q) ||
      (d.status || '').toLowerCase().includes(q)
    );
  });

  const filteredReportExpenses = (detailedReport?.expenses && detailedReport.expenses.length > 0 ? detailedReport.expenses : expenses).filter((e) => {
    if (!reportSearch.trim()) return true;
    const q = reportSearch.toLowerCase();
    return (
      (e.title || '').toLowerCase().includes(q) ||
      (e.category || '').toLowerCase().includes(q) ||
      (e.description || '').toLowerCase().includes(q) ||
      (e.recordedByName || '').toLowerCase().includes(q)
    );
  });

  const filteredReportCustomers = customers.filter((c) => {
    if (!reportSearch.trim()) return true;
    const q = reportSearch.toLowerCase();
    return (
      (c.name || '').toLowerCase().includes(q) ||
      (c.phone || '').toLowerCase().includes(q) ||
      (c.address || '').toLowerCase().includes(q)
    );
  });

  const filteredReportInventory = products.filter((p) => {
    if (!reportSearch.trim()) return true;
    const q = reportSearch.toLowerCase();
    return (
      (p.name || '').toLowerCase().includes(q) ||
      (p.category || '').toLowerCase().includes(q) ||
      (p.materialType || '').toLowerCase().includes(q) ||
      (p.sku || '').toLowerCase().includes(q)
    );
  });

  // Excel Export for Report Module Subtabs
  const handleExportReportExcel = () => {
    try {
      const pLabel = reportPeriod === 'custom'
        ? `Custom_${reportStartDate || 'start'}_to_${reportEndDate || 'end'}`
        : reportPeriod;
      const wb = XLSX.utils.book_new();

      if (reportSubTab === 'overview' || reportSubTab === 'sales') {
        const salesRows = filteredReportSales.map((s, idx) => ({
          '#': idx + 1,
          'Invoice': s.invoiceNumber || '',
          'Customer': s.customerName || '',
          'Phone': s.customerPhone || '',
          'Items': (s.items || []).map((it) => `${it.productName} (${it.quantity || 1} ${it.unit || ''})`).join(', '),
          'Total Amount ($)': Number(s.totalAmount || 0).toFixed(2),
          'Amount Paid ($)': Number(s.amountPaid || 0).toFixed(2),
          'Debt Balance ($)': Number(s.debtAmount || 0).toFixed(2),
          'Payment Status': s.paymentStatus || '',
          'Date': new Date(s.createdAt).toLocaleString(),
        }));
        const ws = XLSX.utils.json_to_sheet(salesRows);
        XLSX.utils.book_append_sheet(wb, ws, 'Sales');
      }

      if (reportSubTab === 'overview' || reportSubTab === 'inventory') {
        const invRows = filteredReportInventory.map((p, idx) => {
          const qty = Number(p.stockQuantity) || 0;
          const cost = Number(p.costPrice) || 0;
          const sell = Number(p.sellingPrice) || 0;
          return {
            '#': idx + 1,
            'Product Name': p.name || '',
            'Category': p.category || '',
            'Subtype': p.materialType || p.variantName || '',
            'Stock Quantity': qty,
            'Unit': p.stockUnit || p.unit || 'Xabbo',
            'Cost Price ($)': cost.toFixed(2),
            'Selling Price ($)': sell.toFixed(2),
            'Total Cost ($)': (qty * cost).toFixed(2),
            'Total Retail ($)': (qty * sell).toFixed(2),
            'Status': qty <= 0 ? 'Dhammaaday' : qty <= (Number(p.alertQuantity) || 5) ? 'Gabaabsan' : 'Diyaar ah',
          };
        });
        const ws = XLSX.utils.json_to_sheet(invRows);
        XLSX.utils.book_append_sheet(wb, ws, 'Inventory');
      }

      if (reportSubTab === 'overview' || reportSubTab === 'debts') {
        const debtsRows = filteredReportDebts.map((d, idx) => {
          const orig = Number(d.originalAmount ?? d.amount) || 0;
          const rem = Number(d.remainingAmount ?? d.balance ?? d.amount) || 0;
          return {
            '#': idx + 1,
            'Customer': d.customerName || d.partyName || '',
            'Phone': d.customerPhone || d.partyPhone || '',
            'Reason / Invoice': d.title || d.notes || (d.invoiceNumber ? `Invoice #${d.invoiceNumber}` : 'Deyn Iib ah'),
            'Original Debt ($)': orig.toFixed(2),
            'Amount Paid ($)': Math.max(0, orig - rem).toFixed(2),
            'Remaining Balance ($)': rem.toFixed(2),
            'Due Date': d.dueDate ? new Date(d.dueDate).toLocaleDateString() : '',
            'Status': d.status || '',
          };
        });
        const ws = XLSX.utils.json_to_sheet(debtsRows);
        XLSX.utils.book_append_sheet(wb, ws, 'Debts');
      }

      if (reportSubTab === 'overview' || reportSubTab === 'expenses') {
        const expRows = filteredReportExpenses.map((e, idx) => ({
          '#': idx + 1,
          'Title': e.title || '',
          'Category': e.category || '',
          'Amount ($)': Number(e.amount || 0).toFixed(2),
          'Recorded By': e.recordedByName || 'Admin',
          'Notes': e.description || e.notes || '',
          'Date': new Date(e.expenseDate || e.createdAt).toLocaleDateString(),
        }));
        const ws = XLSX.utils.json_to_sheet(expRows);
        XLSX.utils.book_append_sheet(wb, ws, 'Expenses');
      }

      if (reportSubTab === 'overview' || reportSubTab === 'customers') {
        const custRows = filteredReportCustomers.map((c, idx) => ({
          '#': idx + 1,
          'Customer Name': c.name || '',
          'Phone': c.phone || '',
          'Address': c.address || '',
          'Total Orders': c.ordersCount || c.totalOrders || 0,
          'Total Spent ($)': Number(c.totalSpent || 0).toFixed(2),
          'Outstanding Debt ($)': Number(c.outstandingDebt || 0).toFixed(2),
        }));
        const ws = XLSX.utils.json_to_sheet(custRows);
        XLSX.utils.book_append_sheet(wb, ws, 'Customers');
      }

      XLSX.writeFile(wb, `Report_${reportSubTab}_${pLabel}_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (err) {
      console.error('Error exporting report:', err);
      alert('Khalad ayaa dhacay xilliga dhoofinta warbixinta.');
    }
  };

  // Add Customer
  const handleAddCustomerSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/partners/customers', {
        method: 'POST',
        body: JSON.stringify(newCustomer),
      });
      if (res.success) {
        notify(res.message);
        setShowAddCustomer(false);
        setNewCustomer({ name: '', phone: '', address: '', notes: '' });
        loadPartners();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  // Add Expense
  const handleAddExpenseSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/expenses', {
        method: 'POST',
        body: JSON.stringify(newExpense),
      });
      if (res.success) {
        notify(res.message);
        setShowAddExpense(false);
        setNewExpense({ title: '', category: 'Guud', amount: '', notes: '' });
        loadExpenses();
        loadMetrics();
        loadDetailedReport();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  // Toggle permissions for new staff
  const toggleNewStaffPerm = (key) => {
    const current = newStaff.permissions || [];
    if (current.includes(key)) {
      setNewStaff({ ...newStaff, permissions: current.filter((p) => p !== key) });
    } else {
      setNewStaff({ ...newStaff, permissions: [...current, key] });
    }
  };

  // Add Staff Submit
  const handleAddStaffSubmit = async (e) => {
    e.preventDefault();
    if (!newStaff.permissions || newStaff.permissions.length === 0) {
      alert('Fadlan ugu yaraan hal awood (permission) sii shaqaalaha.');
      return;
    }
    try {
      const res = await apiFetch('/api/qandal-users', {
        method: 'POST',
        body: JSON.stringify(newStaff),
      });
      if (res.success) {
        notify(res.message);
        setShowAddStaff(false);
        setNewStaff({
          fullName: '',
          username: '',
          password: '',
          phone: '',
          permissions: ['sales'],
        });
        loadStaff();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  // Open Edit Staff Modal
  const handleOpenEditStaff = (staff) => {
    const rawPerms = staff.permissions || [];
    const normalizedPerms = rawPerms.map((p) => {
      if (p.startsWith('sales_')) return 'sales';
      if (p.startsWith('inventory_')) return 'inventory';
      if (p.startsWith('debts_')) return 'debts';
      if (p.startsWith('partners_')) return 'customers';
      if (p.startsWith('expenses_')) return 'expenses';
      if (p.startsWith('reports_')) return 'reports';
      return p;
    });
    setEditingStaff({
      _id: staff._id,
      fullName: staff.fullName,
      username: staff.username,
      phone: staff.phone || '',
      password: '',
      permissions: Array.from(new Set(normalizedPerms)),
      status: staff.status,
    });
    setShowEditStaff(true);
  };

  // Toggle permissions for editing staff
  const toggleEditingStaffPerm = (key) => {
    if (!editingStaff) return;
    const current = editingStaff.permissions || [];
    if (current.includes(key)) {
      setEditingStaff({ ...editingStaff, permissions: current.filter((p) => p !== key) });
    } else {
      setEditingStaff({ ...editingStaff, permissions: [...current, key] });
    }
  };

  // Submit Update Staff (Permissions, Info, Password)
  const handleUpdateStaffSubmit = async (e) => {
    e.preventDefault();
    if (!editingStaff) return;
    if (!editingStaff.permissions || editingStaff.permissions.length === 0) {
      alert('Fadlan ugu yaraan hal awood (permission) sii shaqaalaha.');
      return;
    }
    try {
      const payload = {
        fullName: editingStaff.fullName,
        phone: editingStaff.phone,
        permissions: editingStaff.permissions,
      };
      if (editingStaff.password && editingStaff.password.trim()) {
        payload.password = editingStaff.password.trim();
      }
      const res = await apiFetch(`/api/qandal-users/${editingStaff._id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      if (res.success) {
        notify(res.message);
        setShowEditStaff(false);
        setEditingStaff(null);
        loadStaff();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  // Toggle Staff Status (Active / Suspended)
  const handleToggleStaffStatus = async (staff) => {
    const newStatus = staff.status === 'active' ? 'suspended' : 'active';
    const actionText = newStatus === 'suspended' ? 'xannibto' : 'dib u hawlgeliso';
    if (!window.confirm(`Ma hubtaa inaad rabto inaad ${actionText} shaqaalaha '${staff.fullName}'?`)) return;
    try {
      const res = await apiFetch(`/api/qandal-users/${staff._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.success) {
        notify(res.message);
        loadStaff();
      }
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="dashboard-layout">
      {/* Backdrop for mobile drawer */}
      {mobileMenuOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileMenuOpen && setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar - Cawiye Admin Style */}
      <aside className={`sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        {/* Brand Header */}
        <div className="sidebar-brand">
          <div className="sidebar-logo-box">
            {qandal?.name?.charAt(0)?.toUpperCase() || 'Q'}
          </div>
          <div className="sidebar-brand-text">
            <div
              className="sidebar-brand-name"
              title={qandal?.name || 'QANDAL'}
              style={{
                fontSize: (qandal?.name || '').length > 22
                  ? '12px'
                  : (qandal?.name || '').length > 16
                    ? '13px'
                    : '14.5px',
              }}
            >
              {qandal?.name || 'QANDAL'}
            </div>
            <div className="sidebar-brand-sub">{t('erpSubtitle')}</div>
          </div>
        </div>

        {/* Section Heading */}
        <div className="sidebar-section-title">
          <span>{t('mainMenu')}</span>
        </div>

        {hasMenuPermission('reports') && (
          <button
            id="btn-nav-overview"
            className={`nav-link ${currentTab === 'overview' ? 'active' : ''}`}
            onClick={() => {
              setCurrentTab('overview');
              if (setMobileMenuOpen) setMobileMenuOpen(false);
            }}
          >
            <LayoutDashboard size={18} />
            <span>{t('overview')}</span>
          </button>
        )}

        {hasMenuPermission('sales') && (
          <button
            id="btn-nav-sales"
            className={`nav-link ${currentTab === 'sales' ? 'active' : ''}`}
            onClick={() => {
              setCurrentTab('sales');
              if (setMobileMenuOpen) setMobileMenuOpen(false);
            }}
          >
            <ShoppingCart size={18} />
            <span>{t('sales')}</span>
            {cart.length > 0 && (
              <span
                style={{
                  marginLeft: 'auto',
                  background: '#ef4444',
                  color: 'white',
                  borderRadius: '9999px',
                  padding: '2px 8px',
                  fontSize: '11px',
                  fontWeight: 800,
                }}
              >
                {cart.length}
              </span>
            )}
          </button>
        )}

        {hasMenuPermission('sales') && (
          <button
            id="btn-nav-website-orders"
            className={`nav-link ${currentTab === 'website-orders' ? 'active' : ''}`}
            onClick={() => {
              setCurrentTab('website-orders');
              setWebsiteOrderFilter('pending');
              loadWebsiteOrders('pending');
              if (setMobileMenuOpen) setMobileMenuOpen(false);
            }}
          >
            <ShoppingBag size={18} />
            <span>{t('websiteOrders')}</span>
            {websiteOrders.filter((order) => order.status === 'pending').length > 0 && (
              <span style={{ marginLeft: 'auto', background: '#ef4444', color: '#fff', borderRadius: '9999px', padding: '2px 8px', fontSize: '11px', fontWeight: 800 }}>
                {websiteOrders.filter((order) => order.status === 'pending').length}
              </span>
            )}
          </button>
        )}

        {hasMenuPermission('inventory') && (
          <button
            id="btn-nav-inventory"
            className={`nav-link ${currentTab === 'inventory' ? 'active' : ''}`}
            onClick={() => {
              setCurrentTab('inventory');
              if (setMobileMenuOpen) setMobileMenuOpen(false);
            }}
          >
            <Package size={18} />
            <span>{t('inventory')}</span>
          </button>
        )}

        {hasMenuPermission('debts') && (
          <button
            id="btn-nav-debts"
            className={`nav-link ${currentTab === 'debts' ? 'active' : ''}`}
            onClick={() => {
              setCurrentTab('debts');
              if (setMobileMenuOpen) setMobileMenuOpen(false);
            }}
          >
            <CreditCard size={18} />
            <span>{t('debts')}</span>
          </button>
        )}

        {hasMenuPermission('customers') && (
          <button
            id="btn-nav-customers"
            className={`nav-link ${currentTab === 'customers' ? 'active' : ''}`}
            onClick={() => {
              setCurrentTab('customers');
              if (setMobileMenuOpen) setMobileMenuOpen(false);
            }}
          >
            <Users size={18} />
            <span>{t('customers')}</span>
          </button>
        )}

        {hasMenuPermission('expenses') && (
          <button
            id="btn-nav-expenses"
            className={`nav-link ${currentTab === 'expenses' ? 'active' : ''}`}
            onClick={() => {
              setCurrentTab('expenses');
              if (setMobileMenuOpen) setMobileMenuOpen(false);
            }}
          >
            <TrendingDown size={18} />
            <span>{t('expenses')}</span>
          </button>
        )}

        {hasMenuPermission('reports') && (
          <button
            id="btn-nav-reports"
            className={`nav-link ${currentTab === 'reports' ? 'active' : ''}`}
            onClick={() => {
              setCurrentTab('reports');
              loadDetailedReport();
              if (setMobileMenuOpen) setMobileMenuOpen(false);
            }}
          >
            <BarChart3 size={18} />
            <span>{t('reports')}</span>
          </button>
        )}

        {enabledModules.includes('users') && user.role === 'qandal_admin' && (
          <button
            id="btn-nav-staff"
            className={`nav-link ${currentTab === 'staff' ? 'active' : ''}`}
            onClick={() => {
              setCurrentTab('staff');
              if (setMobileMenuOpen) setMobileMenuOpen(false);
            }}
          >
            <UserPlus size={18} />
            <span>{t('staff')}</span>
          </button>
        )}

        <button
          id="btn-nav-settings"
          className={`nav-link ${currentTab === 'settings' ? 'active' : ''}`}
          onClick={() => {
            setCurrentTab('settings');
            if (setMobileMenuOpen) setMobileMenuOpen(false);
          }}
        >
          <Settings size={18} />
          <span>{t('settings')}</span>
        </button>

        {/* Sidebar Language Switcher at Bottom */}
        <div style={{ marginTop: 'auto', padding: '14px 12px 6px', borderTop: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 700 }}>{t('language')}:</span>
            <div style={{ display: 'inline-flex', background: '#f1f5f9', borderRadius: '16px', padding: '2px', border: '1px solid #cbd5e1' }}>
              <button
                type="button"
                onClick={() => setLang('en')}
                style={{
                  padding: '3px 8px',
                  fontSize: '11px',
                  fontWeight: lang === 'en' ? 800 : 600,
                  borderRadius: '14px',
                  border: 'none',
                  background: lang === 'en' ? 'var(--primary, #0284c7)' : 'transparent',
                  color: lang === 'en' ? '#ffffff' : '#64748b',
                  cursor: 'pointer',
                }}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('so')}
                style={{
                  padding: '3px 8px',
                  fontSize: '11px',
                  fontWeight: lang === 'so' ? 800 : 600,
                  borderRadius: '14px',
                  border: 'none',
                  background: lang === 'so' ? 'var(--primary, #0284c7)' : 'transparent',
                  color: lang === 'so' ? '#ffffff' : '#64748b',
                  cursor: 'pointer',
                }}
              >
                SO
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content View in Wrapper */}
      <div className="main-wrapper">
        {(!isOnline || pendingSyncCount > 0 || offlineCountdown.isExpired) && (
          <div
            id="offline-countdown-banner"
            style={{
              position: 'sticky',
              top: 0,
              zIndex: 9999,
              background: offlineCountdown.isExpired ? '#dc2626' : '#d97706',
              color: '#ffffff',
              padding: '10px 18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
              fontSize: '13px',
              fontWeight: 600,
              boxShadow: '0 2px 10px rgba(0, 0, 0, 0.12)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {offlineCountdown.isExpired ? (
                <>
                  <span style={{ fontSize: '15px' }}>🔴</span>
                  <span>Muddadii 3-da Maalmood (72h) ee Offline-ka way dhammaatay! Fadlan internet ku xir si xogta loo hubiyo.</span>
                </>
              ) : (
                <>
                  <span style={{ fontSize: '14px' }}>🟡</span>
                  <span>Qaabka Bilaa Internet-ka (Offline)</span>
                  <span style={{ opacity: 0.7 }}>•</span>
                  <span>⏳ Waxaa kuu haray: <strong>{offlineCountdown.remainingFormatted}</strong></span>
                  <span style={{ opacity: 0.7 }}>•</span>
                  <span>📦 <strong>{pendingSyncCount}</strong> iib baa sugaya Sync</span>
                </>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button
                id="btn-sync-offline-now"
                type="button"
                onClick={handleManualSync}
                disabled={!isOnline || isSyncingOffline}
                style={{
                  background: isOnline ? '#ffffff' : 'rgba(255, 255, 255, 0.3)',
                  color: isOnline ? (offlineCountdown.isExpired ? '#dc2626' : '#b45309') : '#e2e8f0',
                  border: 'none',
                  padding: '6px 14px',
                  borderRadius: '6px',
                  fontWeight: 700,
                  fontSize: '12px',
                  cursor: isOnline ? 'pointer' : 'not-allowed',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.2s ease',
                }}
              >
                <span>🔄</span>
                <span>{isSyncingOffline ? 'Isku-xiraya...' : 'Isku-xir (Sync Now)'}</span>
              </button>
            </div>
          </div>
        )}
        <TopHeader
          user={user}
          qandal={qandal}
          currentTabName={
            currentTab === 'overview'
              ? t('overview')
              : currentTab === 'sales'
              ? t('sales')
              : currentTab === 'website-orders'
              ? t('websiteOrders')
              : currentTab === 'inventory'
              ? t('inventory')
              : currentTab === 'debts'
              ? t('debts')
              : currentTab === 'customers'
              ? t('customers')
              : currentTab === 'expenses'
              ? t('expenses')
              : currentTab === 'reports'
              ? t('reports')
              : currentTab === 'staff'
              ? t('staff')
              : t('settings')
          }
          searchPlaceholder={t('searchPlaceholder')}
          onOpenSettings={onOpenSettings}
          onLogout={onLogout}
          onNavigate={(tab) => {
            setCurrentTab(tab);
            if (setMobileMenuOpen) setMobileMenuOpen(false);
          }}
          mobileMenuOpen={mobileMenuOpen}
          onToggleMobileMenu={() => setMobileMenuOpen && setMobileMenuOpen(!mobileMenuOpen)}
        />

        <main className="content-area">
        {notification && (
          <div
            style={{
              background: '#ecfdf5',
              border: '1px solid #a7f3d0',
              color: '#065f46',
              padding: '14px 18px',
              borderRadius: '12px',
              fontSize: '14px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '24px',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <CheckCircle2 size={20} color="#059669" />
            <span>{notification}</span>
          </div>
        )}

        {/* 1. DULMAR GUUD / OVERVIEW */}
        {currentTab === 'overview' && (
          <div>
            {/* Top Qandal Hero Banner Card */}
            <div className="hero-banner-card">
              <div className="hero-banner-left">
                <div className="hero-banner-icon-box">
                  <Building2 size={24} color="#f59e0b" />
                </div>
                <div>
                  <div className="hero-banner-title-row">
                    <span className="hero-banner-name">{qandal?.name?.toLowerCase() || 'qandal'}</span>
                    <span className="hero-banner-badge">QANDAL OPERATIONS</span>
                  </div>
                  <div className="hero-banner-subtitle">
                    Ku soo dhowow, <strong>{user?.fullName || 'Maamule'}</strong> • Maamulka iibka tooska ah, bakhaarka alaabta dhismaha, deymaha &amp; xisaabaadka
                  </div>
                </div>
              </div>

              <div className="hero-banner-right">
                <div className="hero-month-widget">
                  <button
                    type="button"
                    className="hero-month-nav"
                    title="Bishii hore"
                    onClick={() => {
                      setDashboardPeriod('last_month');
                      loadMetrics('last_month');
                    }}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span className="hero-month-label">
                    <Calendar size={15} style={{ marginRight: '6px', verticalAlign: '-2px' }} />
                    {(() => {
                      const d = new Date();
                      if (dashboardPeriod === 'last_month') d.setMonth(d.getMonth() - 1);
                      return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
                    })()}
                  </span>
                  <button
                    type="button"
                    className="hero-month-nav"
                    title="Bishan"
                    onClick={() => {
                      setDashboardPeriod('month');
                      loadMetrics('month');
                    }}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="hero-action-btn primary"
                    onClick={() => setCurrentTab('sales')}
                    title="Bilow Iib Cusub"
                  >
                    <Plus size={15} />
                    <span>Iib Cusub / New Sale</span>
                  </button>
                  <button
                    type="button"
                    className="hero-action-btn secondary"
                    onClick={() => setCurrentTab('inventory')}
                    title="Eeg Alaabta & Socodka"
                  >
                    <Package size={15} />
                    <span>Bakhaarka &amp; Stock</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="dashboard-period-toolbar">
              <span className="dashboard-period-title">{isEn ? 'Period:' : 'Muddada:'}</span>
              <div className="dashboard-period-switcher">
                {[
                  { key: 'today', label: isEn ? 'Today' : 'Maanta' },
                  { key: 'yesterday', label: isEn ? 'Yesterday' : 'Shalay' },
                  { key: 'month', label: isEn ? 'This Month' : 'Bishan' },
                  { key: 'last_month', label: isEn ? 'Last Month' : 'Bishii Hore' },
                  { key: 'all', label: isEn ? 'All' : 'Dhammaan' },
                ].map((periodOption) => (
                  <button
                    key={periodOption.key}
                    type="button"
                    className={dashboardPeriod === periodOption.key ? 'active' : ''}
                    onClick={() => {
                      setDashboardPeriod(periodOption.key);
                      loadMetrics(periodOption.key);
                    }}
                  >
                    {periodOption.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 5-Card Stat Row (Qandal Construction ERP) */}
            <div className="cawiye-stat-grid">
              {/* 1. SALES FOR SELECTED PERIOD */}
              <div className="cawiye-stat-card">
                <div className="stat-header-row">
                  <span className="stat-label">IIBKA {dashboardPeriodLabel.toUpperCase()}</span>
                  <div className="stat-icon-square emerald">
                    <ShoppingCart size={18} />
                  </div>
                </div>
                <div className="stat-main-value">
                  ${Number(metrics?.periodSalesRevenue || 0).toFixed(2)}
                </div>
                <div className="stat-sub-text emerald">
                  {metrics?.periodSalesCount || 0} iib
                </div>
              </div>

              {/* 2. NET PROFIT FOR SELECTED PERIOD */}
              <div className="cawiye-stat-card">
                <div className="stat-header-row">
                  <span className="stat-label">NET PROFIT</span>
                  <div className="stat-icon-square blue">
                    <TrendingUp size={18} />
                  </div>
                </div>
                <div className="stat-main-value">
                  ${Number(metrics?.netProfit || 0).toFixed(2)}
                </div>
                <div className="stat-sub-text blue">
                  iibka - COGS - kharash
                </div>
              </div>

              {/* 3. STOCK / INVENTORY */}
              <div className="cawiye-stat-card">
                <div className="stat-header-row">
                  <span className="stat-label">ALAABTA BAKHAARKA</span>
                  <div className="stat-icon-square purple">
                    <Package size={18} />
                  </div>
                </div>
                <div className="stat-main-value">
                  {products?.length || 0}
                </div>
                <div className="stat-sub-text purple">
                  {metrics?.lowStockCount || 0} ku dhow inay dhamaato
                </div>
              </div>

              {/* 4. DEYMAHA MACAAMIISHA */}
              <div className="cawiye-stat-card">
                <div className="stat-header-row">
                  <span className="stat-label">DEYMAHA MACAAMIISHA</span>
                  <div className="stat-icon-square amber">
                    <CreditCard size={18} />
                  </div>
                </div>
                <div className="stat-main-value">
                  ${metrics?.totalCustomerDebtBalance ? Math.round(metrics.totalCustomerDebtBalance) : '0'}
                </div>
                <div className="stat-sub-text amber">
                  deymaha hadda maqan
                </div>
              </div>

              {/* 5. EXPENSES */}
              <div className="cawiye-stat-card">
                <div className="stat-header-row">
                  <span className="stat-label">KHARASHAADKA</span>
                  <div className="stat-icon-square rose">
                    <TrendingDown size={18} />
                  </div>
                </div>
                <div className="stat-main-value">
                  ${Number(metrics?.periodExpenses || 0).toFixed(2)}
                </div>
                <div className="stat-sub-text orange">
                  kharash guud
                </div>
              </div>
            </div>

            {/* 3 Overview Panels */}
            <div className="overview-panels-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '20px', marginBottom: '24px' }}>
              {/* Card 1: Today's Orders / Sales */}
              <div className="card overview-panel overview-panel-orders" style={{ padding: '22px', borderRadius: '18px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
                  <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '15px' }}>Iibkii Ugu Dambeeyey ee Maanta</div>
                  <button
                    type="button"
                    onClick={() => setCurrentTab('sales')}
                    style={{ background: 'none', border: 'none', color: '#ea580c', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Eeg Dhammaan &rarr;
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '170px', color: '#94a3b8' }}>
                  <ShoppingBag size={40} strokeWidth={1.5} style={{ marginBottom: '12px', color: '#cbd5e1' }} />
                  <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>
                    {metrics?.periodSalesCount > 0
                      ? `${metrics.periodSalesCount} iib ayaa la diiwaangeliyey ${dashboardPeriodLabel.toLowerCase()}`
                      : `Ma jiro iib la sameeyey ${dashboardPeriodLabel.toLowerCase()}.`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCurrentTab('sales')}
                    className="btn btn-primary"
                    style={{ marginTop: '14px', height: '34px', fontSize: '12px', padding: '0 16px', borderRadius: '8px' }}
                  >
                    + Bilow Iib Cusub (POS)
                  </button>
                </div>
              </div>

              {/* Card 2: Revenue Overview Trajectory */}
              <div className="card overview-panel overview-panel-revenue" style={{ padding: '22px', borderRadius: '18px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '16px' }}>
                  <div>
                    <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '15px' }}>Dakhliga &amp; Lacag-qabashada</div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>Socodka dakhliga tooska ah ee 7-dii maalmood ee u dambeeyey</div>
                  </div>
                  <span className="badge badge-active" style={{ fontSize: '11px', fontWeight: 800, borderRadius: '6px' }}>
                    ${Number(metrics?.periodCashCollected || 0).toFixed(2)} ({dashboardPeriodLabel})
                  </span>
                </div>

                {/* Visual Trajectory Graph SVG */}
                <div style={{ position: 'relative', marginTop: '16px' }}>
                  <svg width="100%" height="140" viewBox="0 0 380 140" fill="none">
                    <line x1="0" y1="20" x2="380" y2="20" stroke="#f1f5f9" strokeDasharray="3 3" />
                    <line x1="0" y1="55" x2="380" y2="55" stroke="#f1f5f9" strokeDasharray="3 3" />
                    <line x1="0" y1="90" x2="380" y2="90" stroke="#f1f5f9" strokeDasharray="3 3" />
                    <line x1="0" y1="120" x2="380" y2="120" stroke="#cbd5e1" strokeWidth="1.5" />
                    
                    <text x="5" y="24" fontSize="10" fill="#94a3b8" fontFamily="sans-serif">$50</text>
                    <text x="5" y="59" fontSize="10" fill="#94a3b8" fontFamily="sans-serif">$33</text>
                    <text x="5" y="94" fontSize="10" fill="#94a3b8" fontFamily="sans-serif">$17</text>
                    <text x="5" y="124" fontSize="10" fill="#94a3b8" fontFamily="sans-serif">$0</text>

                    {/* Gradient fill under trajectory */}
                    <path
                      d="M 40 120 L 95 120 L 150 120 L 205 120 L 260 120 L 315 105 L 360 120"
                      stroke="#ea580c"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* Nodes */}
                    <circle cx="40" cy="120" r="3.5" fill="#ea580c" />
                    <circle cx="95" cy="120" r="3.5" fill="#ea580c" />
                    <circle cx="150" cy="120" r="3.5" fill="#ea580c" />
                    <circle cx="205" cy="120" r="3.5" fill="#ea580c" />
                    <circle cx="260" cy="120" r="3.5" fill="#ea580c" />
                    <circle cx="315" cy="105" r="4.5" fill="#181411" stroke="#ea580c" strokeWidth="2" />
                    <circle cx="360" cy="120" r="3.5" fill="#ea580c" />

                    {/* Today tooltip badge */}
                    <rect x="290" y="65" width="50" height="26" rx="6" fill="#181411" />
                    <text x="315" y="76" fontSize="9" fill="#94a3b8" textAnchor="middle" fontWeight="bold">Maanta</text>
                    <text x="315" y="87" fontSize="9.5" fill="#ffffff" textAnchor="middle" fontWeight="bold">${metrics?.todaySalesRevenue ? Math.round(metrics.todaySalesRevenue) : '0'}</text>
                  </svg>

                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: '35px', fontSize: '10px', color: '#94a3b8' }}>
                    <span>Oct 21</span>
                    <span>Oct 22</span>
                    <span>Oct 23</span>
                    <span>Oct 24</span>
                    <span>Oct 25</span>
                    <span>Oct 26</span>
                    <span>Oct 27</span>
                  </div>
                </div>
              </div>

              {/* Card 3: Stock Status Overview */}
              <div className="card overview-panel overview-panel-stock" style={{ padding: '22px', borderRadius: '18px' }}>
                <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '15px', marginBottom: '16px' }}>Xaaladda Bakhaarka &amp; Stock-ga</div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '170px' }}>
                  <div
                    style={{
                      width: '124px',
                      height: '124px',
                      borderRadius: '50%',
                      border: '10px solid #e2e8f0',
                      borderTopColor: '#ea580c',
                      borderRightColor: '#f97316',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <span style={{ fontSize: '24px', fontWeight: 900, color: '#0f172a' }}>{products?.length || 0}</span>
                    <span style={{ fontSize: '9px', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>ALAAB GUUD</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', marginTop: '16px', fontSize: '11.5px' }}>
                    <span style={{ color: '#059669', fontWeight: 700 }}>● {Math.max(0, (products?.length || 0) - (metrics?.lowStockCount || 0))} Ku Filan</span>
                    <span style={{ color: '#d97706', fontWeight: 700 }}>● {metrics?.lowStockCount || 0} Ku Dhow Dhamaad</span>
                  </div>
                </div>
              </div>
            </div>

                {metrics?.lowStockCount > 0 && (
                  <div
                    style={{
                      background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
                      border: '1.5px solid #fde68a',
                      borderRadius: '16px',
                      padding: '18px 24px',
                      marginBottom: '26px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      boxShadow: 'var(--shadow-sm)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                      <div
                        style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '12px',
                          background: 'rgba(217, 119, 6, 0.15)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <AlertTriangle color="#d97706" size={24} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, color: '#92400e', fontSize: '15px' }}>
                          Digniin: {metrics?.lowStockCount} alaab ayaa ku dhow inay ka dhamaato bakhaarka!
                        </div>
                        <div style={{ fontSize: '13px', color: '#b45309', marginTop: '2px' }}>
                          Fadlan xaqiiji alaabta oo dalbo inta aysan shaqadu istaagin.
                        </div>
                      </div>
                    </div>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => setCurrentTab('inventory')}
                      style={{ background: '#ffffff', fontWeight: 700 }}
                    >
                      Eeg Alaabta
                    </button>
                  </div>
                )}

            <div className="card">
              <div className="card-header" style={{ marginBottom: '16px' }}>
                <h2 className="card-title" style={{ fontSize: '17px' }}>
                  Iibkii Ugu Dambeeyey
                </h2>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => setCurrentTab('sales')}
                >
                  Iib Cusub Samee
                </button>
              </div>

              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Invoice</th>
                      <th>Macmiilka</th>
                      <th>Wadarta</th>
                      <th>La Bixiyey</th>
                      <th>Deyn Hadhay</th>
                      <th>Xaaladda</th>
                      <th>Taariikhda</th>
                      <th>Rasiid</th>
                    </tr>
                  </thead>
                  <tbody>
                    {salesHistory.slice(0, 5).map((sale) => (
                      <tr key={sale._id}>
                        <td>
                          <code style={{ color: '#2563eb', fontWeight: 700 }}>{sale.invoiceNumber}</code>
                        </td>
                        <td style={{ fontWeight: 700, color: '#0f172a' }}>{sale.customerName}</td>
                        <td style={{ fontWeight: 800 }}>${Number(sale.totalAmount || 0).toFixed(2)}</td>
                        <td style={{ color: '#059669', fontWeight: 700 }}>${Number(sale.amountPaid || 0).toFixed(2)}</td>
                        <td>
                          {Number(sale.debtAmount || 0) > 0 ? (
                            <span style={{ color: '#dc2626', fontWeight: 800 }}>${Number(sale.debtAmount || 0).toFixed(2)}</span>
                          ) : (
                            <span style={{ color: '#94a3b8' }}>$0.00</span>
                          )}
                        </td>
                        <td>
                          {renderSaleStatusBadge(sale.paymentStatus)}
                        </td>
                        <td style={{ fontSize: '12.5px', color: '#64748b' }}>
                          {new Date(sale.createdAt).toLocaleDateString()}
                        </td>
                        <td>
                          {renderSaleActionButtons(sale)}
                        </td>
                      </tr>
                    ))}
                    {salesHistory.length === 0 && (
                      <tr>
                        <td colSpan="7" style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                          Weli wax iib ah lama diiwaangelin.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 2. IIBKA & POS (POINT OF SALE) */}
        {currentTab === 'sales' && (
          <div>
            {/* Header with Quick Stats & History Toggle */}
            <div className="card-header" style={{ marginBottom: '18px' }}>
              <div>
                <h1 className="card-title">Sales / Iibka (POS)</h1>
                <p className="card-subtitle">
                  Xulo alaabta dhismaha, fuli iibka degdegga ah ama deyn ugu xir macmiilka
                </p>
              </div>

              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setShowRecentInvoices(!showRecentInvoices)}
                style={{ fontWeight: 700 }}
              >
                <Receipt size={16} />
                <span>{showRecentInvoices ? 'Qari Iibkii Hore' : `Iibkii Hore (${salesHistory.length})`}</span>
              </button>
            </div>

            {/* Optional Collapsible: Recent Invoices Table */}
            {showRecentInvoices && (
              <div className="card" style={{ marginBottom: '22px', border: '1.5px solid #cbd5e1' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h3 className="card-title" style={{ fontSize: '16px', margin: 0 }}>
                    Iibkii Ugu Dambeeyey ee Maanta
                  </h3>
                  <span style={{ fontSize: '12.5px', color: '#64748b' }}>Wadarta: {salesHistory.length} rasiid</span>
                </div>
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Invoice</th>
                        <th>Macmiilka</th>
                        <th>Wadarta</th>
                        <th>La Bixiyey</th>
                        <th>Deyn</th>
                        <th>Xaalad</th>
                        <th>Taariikhda</th>
                        <th>Rasiid</th>
                      </tr>
                    </thead>
                    <tbody>
                      {salesHistory.slice(0, 8).map((s) => (
                        <tr key={s._id}>
                          <td>
                            <code style={{ color: '#2563eb', fontWeight: 700 }}>{s.invoiceNumber}</code>
                          </td>
                          <td style={{ fontWeight: 700 }}>{s.customerName}</td>
                          <td style={{ fontWeight: 800 }}>${Number(s.totalAmount || 0).toFixed(2)}</td>
                          <td style={{ color: '#059669', fontWeight: 700 }}>${Number(s.amountPaid || 0).toFixed(2)}</td>
                          <td>
                            {Number(s.debtAmount || 0) > 0 ? (
                              <span style={{ color: '#dc2626', fontWeight: 800 }}>${Number(s.debtAmount || 0).toFixed(2)}</span>
                            ) : (
                              <span style={{ color: '#94a3b8' }}>$0.00</span>
                            )}
                          </td>
                          <td>
                            {renderSaleStatusBadge(s.paymentStatus)}
                          </td>
                          <td style={{ fontSize: '12px', color: '#64748b' }}>
                            {new Date(s.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td>
                            {renderSaleActionButtons(s)}
                          </td>
                        </tr>
                      ))}
                      {salesHistory.length === 0 && (
                        <tr>
                          <td colSpan="8" style={{ textAlign: 'center', padding: '24px', color: '#94a3b8' }}>
                            Weli wax iib ah lama diiwaangelin maanta.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Pending Orders Queue Card (Sugaya Bixinta -> Approve) */}
            {pendingSales.length > 0 && (
              <div
                className="card"
                style={{
                  marginBottom: '18px',
                  border: '1.5px solid #93c5fd',
                  background: 'linear-gradient(135deg, #f8fbff 0%, #eff6ff 100%)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Clock size={18} color="#2563eb" />
                    <h3 className="card-title" style={{ fontSize: '15.5px', margin: 0, color: '#1e3a8a' }}>
                      {isEn
                        ? `Pending Orders (${pendingSales.length})`
                        : `Dalabyada Pending-ka ah ee Sugaya Bixinta (${pendingSales.length})`}
                    </h3>
                  </div>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#1d4ed8' }}>
                    {isEn
                      ? `Total Pending: $${pendingSales.reduce((sum, s) => sum + (Number(s.totalAmount) || 0), 0).toFixed(2)}`
                      : `Wadarta Sugaysa: $${pendingSales.reduce((sum, s) => sum + (Number(s.totalAmount) || 0), 0).toFixed(2)}`}
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {pendingSales.map((s) => (
                    <div
                      key={s._id}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #bfdbfe',
                        borderRadius: '12px',
                        padding: '10px 12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '10px',
                      }}
                    >
                      <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <code style={{ color: '#2563eb', fontWeight: 800, fontSize: '12.5px' }}>{s.invoiceNumber}</code>
                          <span style={{ fontWeight: 800, color: '#0f172a', fontSize: '13.5px' }}>{s.customerName}</span>
                          <span style={{ fontWeight: 800, color: '#1e40af', fontSize: '14px' }}>${Number(s.totalAmount || 0).toFixed(2)}</span>
                          <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                            {new Date(s.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px', overflowWrap: 'anywhere' }}>
                          {(s.items || []).map((it) => `${it.productName} (${it.quantity} ${it.unit || ''})`).join(', ')}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          style={{ padding: '6px 11px', fontSize: '12px', fontWeight: 700 }}
                          onClick={() => handleApprovePendingSale(s)}
                        >
                          <Check size={14} />
                          <span>{isEn ? 'Approve (Paid)' : 'Approve (Waa Bixiyey)'}</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '6px 10px', fontSize: '12px' }}
                          onClick={() => setCompletedSale(s)}
                        >
                          <Receipt size={14} color="#2563eb" />
                          <span>Rasiid</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          style={{ padding: '6px 10px', fontSize: '12px' }}
                          onClick={() => handleCancelPendingSale(s)}
                        >
                          <X size={14} />
                          <span>{isEn ? 'Cancel' : 'Baaji'}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* POS Main Terminal Layout */}
            <div className="pos-container">
              {/* Left Column: Product Selection & Catalog */}
              <div className={`pos-catalog-panel ${cart.length > 0 ? 'has-floating-cart' : ''}`}>
                <div className="card" style={{ padding: '18px' }}>
                  {/* Category Chips Bar */}
                  <div className="category-chips">
                    {Array.from(
                      ['Dhammaan', ...categoriesList].reduce((acc, cat) => {
                        const chipLabel = formatCategoryChipLabel(cat);
                        if (!acc.has(chipLabel)) acc.set(chipLabel, { raw: cat, label: chipLabel });
                        return acc;
                      }, new Map()).values()
                    ).map(({ raw, label }) => {
                      const isActive =
                        selectedCategory === raw ||
                        formatCategoryChipLabel(selectedCategory) === label;
                      return (
                        <button
                          key={raw}
                          type="button"
                          className={`category-chip ${isActive ? 'active' : ''}`}
                          onClick={() => setSelectedCategory(raw)}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Search Bar */}
                  <div style={{ position: 'relative', marginBottom: '18px' }}>
                    <input
                      id="pos-search-product"
                      type="text"
                      className="form-input"
                      placeholder="Raadi alaabta dhismaha (Shamiito, Biro, Rinji, Tuubooyin...)"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      style={{ paddingLeft: '40px', height: '46px', fontSize: '14.5px' }}
                    />
                    <Search
                      size={19}
                      style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
                    />
                    {productSearch && (
                      <button
                        type="button"
                        onClick={() => setProductSearch('')}
                        style={{
                          position: 'absolute',
                          right: '12px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          color: '#94a3b8',
                          cursor: 'pointer',
                        }}
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>

                  {/* Products Grid */}
                  <div
                    className="pos-products-grid"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(215px, 1fr))',
                      gap: '14px',
                      maxHeight: '560px',
                      overflowY: 'auto',
                      padding: '4px',
                    }}
                  >
                    {products.map((p) => {
                      const isLow = p.stockQuantity <= p.alertQuantity;
                      const isOutOfStock = p.stockQuantity <= 0;
                      const inCartItem = cart.find((item) => item.productId === p._id);
                      const saleUnits = saleUnitsForProduct(p);
                      const hasSaleUnits = saleUnits.length > 0;
                      const selectedSaleUnit = saleUnits.find((unit) => unit.name === posSaleUnitByProduct[p._id]) || saleUnits[0] || { name: p.stockUnit || p.unit || 'Xabbo', fromStock: 1, price: p.sellingPrice, minQuantity: 1, step: 1 };
                      const displayName = [p.name, p.variantName, p.shape].filter(Boolean).join(' · ');

                      return (
                        <div
                          key={p._id}
                          id={`pos-product-${p._id}`}
                          className="pos-product-card"
                          style={{
                            borderColor: inCartItem ? '#2563eb' : isLow ? '#fde68a' : undefined,
                            background: inCartItem ? 'linear-gradient(135deg, #ffffff 0%, #eff6ff 100%)' : '#ffffff',
                            opacity: isOutOfStock ? 0.6 : 1,
                          }}
                        >
                          <div>
                            {/* Category & Stock Indicators */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                              <span style={{ fontSize: '11px', fontWeight: 800, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.3px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
                                {formatCategoryBadgeLabel(p.category)}
                              </span>
                              <span
                                style={{
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  color: isOutOfStock ? '#dc2626' : isLow ? '#b45309' : '#059669',
                                  background: isOutOfStock ? '#fee2e2' : isLow ? '#fffbeb' : '#ecfdf5',
                                  padding: '2px 7px',
                                  borderRadius: '6px',
                                }}
                              >
                                {isOutOfStock ? 'Dhamaaday' : `${p.stockQuantity} ${p.stockUnit || p.unit}${isPipeItem(p) && Number(p.pieceLength) > 0 ? ` (${(Number(p.stockQuantity) * Number(p.pieceLength)).toFixed(1)}m)` : ''}`}
                              </span>
                            </div>

                            {/* Product Title */}
                            <div style={{ fontWeight: 800, fontSize: '15px', color: '#0f172a', margin: '4px 0', lineHeight: 1.3 }}>
                              {displayName}
                            </div>
                            {(p.condition || p.sellByAmount || saleUnits.length > 1) && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap', marginTop: '5px' }}>
                                {p.condition && <span style={{ fontSize: '10px', color: '#64748b' }}>{p.condition}</span>}
                                {p.sellByAmount && <span style={{ fontSize: '10px', color: '#b45309', fontWeight: 800 }}>Lacag ahaan</span>}
                                {saleUnits.length > 1 && (
                                  <select
                                    className="form-select"
                                    value={selectedSaleUnit.name}
                                    onChange={(e) => setPosSaleUnitByProduct((prev) => ({ ...prev, [p._id]: e.target.value }))}
                                    onClick={(e) => e.stopPropagation()}
                                    style={{ height: '25px', padding: '2px 6px', fontSize: '10px', width: 'auto', maxWidth: '115px' }}
                                  >
                                    {saleUnits.map((unit) => <option key={unit.name} value={unit.name}>{unit.name}</option>)}
                                  </select>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Price & Action */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '14px', paddingTop: '10px', borderTop: '1px solid #f1f5f9' }}>
                            <div>
                              <div style={{ fontSize: '18px', fontWeight: 800, color: '#1e40af' }}>
                                ${(Number(selectedSaleUnit.price ?? p.sellingPrice) || 0).toFixed(2)}
                              </div>
                              <div style={{ fontSize: '11px', color: '#64748b' }}>halkii {selectedSaleUnit.name}</div>
                            </div>

                            {inCartItem ? (
                              <div
                                className="pos-qty-controls"
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  background: '#dbeafe',
                                  borderRadius: '8px',
                                  padding: '2px 4px',
                                }}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm pos-qty-btn"
                                  style={{ padding: '2px 7px', height: '26px', minWidth: '24px' }}
                                  onClick={() => updateCartQty(p._id, -1)}
                                >
                                  -
                                </button>
                                {inCartItem.isAmountSale ? (
                                  <span className="pos-qty-value" style={{ fontWeight: 800, fontSize: '13px', minWidth: '24px', textAlign: 'center', color: '#1e40af' }}>
                                    ${Number(inCartItem.amount || 0).toFixed(2)}
                                  </span>
                                ) : (
                                  <input
                                    type="number"
                                    min="0.01"
                                    step="any"
                                    className="pos-qty-input"
                                    value={inCartItem.quantity}
                                    onChange={(e) => setCartItemQty(p._id, e.target.value)}
                                    onBlur={(e) => {
                                      if (!e.target.value || Number(e.target.value) <= 0) {
                                        setCartItemQty(p._id, 1);
                                      }
                                    }}
                                    onClick={(e) => e.stopPropagation()}
                                    title="Geli tirada tooska ah (tusaale 10 ama 20)"
                                    style={{
                                      width: '54px',
                                      height: '26px',
                                      textAlign: 'center',
                                      fontWeight: 800,
                                      fontSize: '13px',
                                      border: '1.5px solid #93c5fd',
                                      borderRadius: '6px',
                                      background: '#ffffff',
                                      color: '#1e40af',
                                      padding: '0 2px',
                                    }}
                                  />
                                )}
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm pos-qty-btn"
                                  style={{
                                    padding: '2px 7px',
                                    height: '26px',
                                    minWidth: '24px',
                                    opacity: inCartItem.isAmountSale ? 1 : (inCartItem.quantity >= (p.stockQuantity / (Number(inCartItem.unitConversion) || 1)) ? 0.4 : 1),
                                    cursor: inCartItem.isAmountSale ? 'pointer' : (inCartItem.quantity >= (p.stockQuantity / (Number(inCartItem.unitConversion) || 1)) ? 'not-allowed' : 'pointer'),
                                  }}
                                  disabled={!inCartItem.isAmountSale && inCartItem.quantity >= (p.stockQuantity / (Number(inCartItem.unitConversion) || 1))}
                                  onClick={() => updateCartQty(p._id, 1)}
                                  title={inCartItem.quantity >= p.stockQuantity ? 'Stock-ga waa ka dhammaaday (Ugu badan)' : 'Ku dar 1'}
                                >
                                  +
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                style={{ padding: '6px 12px', borderRadius: '8px', fontWeight: 700 }}
                                disabled={isOutOfStock || !hasSaleUnits}
                                onClick={() => addToCart(p, selectedSaleUnit)}
                              >
                                {p.sellByAmount ? '+ Lacag ku dar' : '+ Ku dar'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {products.length === 0 && (
                      <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
                        Alaab lagama helin raadinta ama qeybta aad dooratay.
                      </div>
                    )}
                  </div>
                </div>

                {/* 1. Floating Bottom Cart Bar (Mobile only) */}
                {cart.length > 0 && (
                  <div className="pos-mobile-cart-wrap">
                    <button
                      type="button"
                      className="pos-mobile-cart-bar"
                      onClick={() => setPosDrawerOpen(true)}
                    >
                      <div className="pos-mobile-cart-left">
                        <div className="pos-mobile-cart-icon-box">
                          <ShoppingCart size={20} />
                          <span className="pos-mobile-cart-badge">{cart.length}</span>
                        </div>
                        <div className="pos-mobile-cart-text">
                          <p className="pos-mobile-cart-title">Rasiidka &amp; Bixinta</p>
                          <p className="pos-mobile-cart-sub">{cartTotalQty} xabbo</p>
                        </div>
                      </div>

                      <div className="pos-mobile-cart-right">
                        <span className="pos-mobile-cart-total">
                          ${Number(cartTotal || 0).toFixed(2)}
                        </span>
                        <span className="pos-mobile-cart-cta">Fur →</span>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {/* 2. Right Column (Desktop) / Bottom Sheet Drawer (Mobile) */}
              <div
                className={`pos-register-drawer-root ${posDrawerOpen ? 'is-open' : ''}`}
                role={posDrawerOpen ? 'dialog' : undefined}
                aria-modal={posDrawerOpen ? 'true' : undefined}
                aria-label="Rasiidka Iibka"
              >
                <div
                  className="pos-register-backdrop"
                  onClick={() => setPosDrawerOpen(false)}
                />
                <div id="pos-register-panel" className="pos-register-panel">
                  <div className="pos-drawer-handle-wrap" aria-hidden="true">
                    <span className="pos-drawer-handle" />
                  </div>
                  {/* Register Header */}
                  <div className="pos-register-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Receipt size={22} color="#2563eb" />
                      <h2 className="card-title" style={{ margin: 0, fontSize: '18px' }}>
                        Rasiidka Iibka
                      </h2>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="badge badge-blue">
                        {cartTotalQty} xabbo
                      </span>
                      {cart.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setCart([]);
                            setSaleOrderDiscount('');
                            setPosDrawerOpen(false);
                          }}
                          title="Faaruqi Cart-ka"
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#ef4444',
                            cursor: 'pointer',
                            padding: '4px',
                            display: 'flex',
                            alignItems: 'center',
                          }}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="pos-drawer-close-btn"
                        onClick={() => setPosDrawerOpen(false)}
                        aria-label="Xir Rasiidka"
                      >
                        <X size={18} />
                      </button>
                    </div>
                  </div>

                  {/* Scrollable Register Body */}
                  <div className="pos-register-body">

                {/* Cart Items List */}
                {cart.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '40px 14px', color: '#94a3b8' }}>
                    <ShoppingCart size={40} style={{ margin: '0 auto 12px', opacity: 0.4 }} />
                    <div style={{ fontWeight: 700, fontSize: '14.5px', color: '#64748b' }}>Rasiidku waa faaruq</div>
                    <div style={{ fontSize: '12.5px', marginTop: '4px' }}>
                      Guji alaabta si aad ugu darto rasiidka
                    </div>
                  </div>
                ) : (
                  <div className="pos-cart-list">
                    {cart.map((item) => {
                      const rawSub = Number(item.rawSubtotal ?? (item.isAmountSale ? item.amount : item.quantity * item.unitPrice)) || 0;
                      const itemDisc = Number(item.discountAmount) || 0;
                      return (
                        <div key={item.productId} className="pos-cart-item" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {item.productName}
                              </div>
                              <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                                ${Number(item.unitPrice || 0).toFixed(2)} / {item.unit}{item.isAmountSale ? ' · lacag ahaan' : ''}
                              </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ padding: '2px 7px', height: '26px' }}
                                onClick={() => updateCartQty(item.productId, -1)}
                              >
                                -
                              </button>
                              {item.isAmountSale ? (
                                <span style={{ fontWeight: 800, minWidth: '22px', textAlign: 'center', fontSize: '13px' }}>
                                  ${Number(item.amount || 0).toFixed(2)}
                                </span>
                              ) : (
                                <input
                                  type="number"
                                  min="0.01"
                                  step="any"
                                  value={item.quantity}
                                  onChange={(e) => setCartItemQty(item.productId, e.target.value)}
                                  onBlur={(e) => {
                                    if (!e.target.value || Number(e.target.value) <= 0) {
                                      setCartItemQty(item.productId, 1);
                                    }
                                  }}
                                  title="Geli tirada tooska ah"
                                  style={{
                                    width: '54px',
                                    height: '26px',
                                    textAlign: 'center',
                                    fontWeight: 800,
                                    fontSize: '13px',
                                    border: '1.5px solid #93c5fd',
                                    borderRadius: '6px',
                                    background: '#ffffff',
                                    color: '#1e40af',
                                    padding: '0 2px',
                                  }}
                                />
                              )}
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{
                                  padding: '2px 7px',
                                  height: '26px',
                                  opacity: (() => {
                                    const prod = products.find((p) => p._id === item.productId);
                                    if (!prod || item.isAmountSale) return 1;
                                    return item.quantity >= (prod.stockQuantity / (Number(item.unitConversion) || 1)) ? 0.4 : 1;
                                  })(),
                                  cursor: (() => {
                                    const prod = products.find((p) => p._id === item.productId);
                                    return prod && !item.isAmountSale && item.quantity >= (prod.stockQuantity / (Number(item.unitConversion) || 1)) ? 'not-allowed' : 'pointer';
                                  })(),
                                }}
                                disabled={(() => {
                                  const prod = products.find((p) => p._id === item.productId);
                                  return prod && !item.isAmountSale && item.quantity >= (prod.stockQuantity / (Number(item.unitConversion) || 1));
                                })()}
                                onClick={() => updateCartQty(item.productId, 1)}
                                title="Ku dar 1"
                              >
                                +
                              </button>

                              <div style={{ textAlign: 'right', minWidth: '58px' }}>
                                {itemDisc > 0 && (
                                  <div style={{ fontSize: '10.5px', color: '#94a3b8', textDecoration: 'line-through', lineHeight: 1 }}>
                                    ${rawSub.toFixed(2)}
                                  </div>
                                )}
                                <div style={{ fontWeight: 800, fontSize: '13.5px', color: itemDisc > 0 ? '#059669' : '#0f172a' }}>
                                  ${Number(item.subtotal || 0).toFixed(2)}
                                </div>
                              </div>

                              <button
                                type="button"
                                className="modal-close"
                                style={{ color: '#ef4444', padding: '4px', marginLeft: '2px' }}
                                onClick={() => removeFromCart(item.productId)}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>

                          {/* Pipe / Fractional Unit Quick Chips (< 1) */}
                          {(() => {
                            const prod = products.find((p) => p._id === item.productId);
                            const conv = Number(item.unitConversion) || 1;
                            const activeUnitDef = prod ? saleUnitsForProduct(prod).find((u) => u.name === item.saleUnit) : null;
                            const showPipeFractions = prod && !item.isAmountSale && conv === 1 && (isPipeItem(prod) || (Number(activeUnitDef?.minQuantity) || 1) < 1);
                            if (!showPipeFractions) return null;
                            const fractionChoices = [
                              { label: '1/8', val: 0.125 },
                              { label: '1/4', val: 0.25 },
                              { label: '1/2', val: 0.5 },
                              { label: '3/4', val: 0.75 },
                              { label: '1', val: 1 },
                            ];
                            return (
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap', paddingTop: '5px', borderTop: '1px dashed #e2e8f0' }}>
                                <span style={{ fontSize: '11px', fontWeight: 700, color: '#6d28d9' }}>Qaybta (&lt; 1):</span>
                                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                                  {fractionChoices.map((frac) => {
                                    const isSelected = Math.abs(Number(item.quantity) - frac.val) < 0.0001;
                                    const exceedsStock = frac.val > (Number(prod.stockQuantity) || 0) + 0.000001;
                                    return (
                                      <button
                                        key={frac.val}
                                        type="button"
                                        disabled={exceedsStock}
                                        onClick={() => setCartItemQty(item.productId, frac.val)}
                                        style={{
                                          padding: '2px 7px',
                                          fontSize: '11px',
                                          fontWeight: isSelected ? 800 : 600,
                                          borderRadius: '6px',
                                          border: `1px solid ${isSelected ? '#7c3aed' : '#cbd5e1'}`,
                                          background: isSelected ? '#7c3aed' : '#ffffff',
                                          color: isSelected ? '#ffffff' : '#334155',
                                          opacity: exceedsStock ? 0.4 : 1,
                                          cursor: exceedsStock ? 'not-allowed' : 'pointer',
                                        }}
                                      >
                                        {frac.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })()}

                          {/* Per-Item Discount Row (Qiima Dhimis Gaar ah) */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', paddingTop: '6px', borderTop: '1px dashed #e2e8f0' }}>
                            <label style={{ fontSize: '11.5px', fontWeight: 600, color: '#475569' }}>
                              Qiima dhimis sheygan ($):
                            </label>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <input
                                type="number"
                                min="0"
                                max={rawSub}
                                step="0.01"
                                placeholder="0.00"
                                value={item.discountAmount ?? ''}
                                onChange={(e) => updateCartItemDiscount(item.productId, e.target.value)}
                                className="form-input"
                                style={{ width: '88px', height: '28px', padding: '3px 8px', fontSize: '12px', textAlign: 'right' }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Wadarta Guud Box + Overall Discount (Qiima Dhimis Guud) */}
                <div className="pos-total-box">
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', color: '#475569', marginBottom: '6px' }}>
                    <span>Wadarta Alaabta:</span>
                    <span style={{ fontWeight: 700 }}>${Number(cartRawSubtotal || 0).toFixed(2)}</span>
                  </div>

                  {cartItemDiscounts > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', color: '#059669', fontWeight: 700, marginBottom: '6px' }}>
                      <span>Qiima Dhimis Gaar ah (Alaabta):</span>
                      <span>-${Number(cartItemDiscounts || 0).toFixed(2)}</span>
                    </div>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '10px', paddingBottom: '10px', borderBottom: '1px dashed #cbd5e1' }}>
                    <label htmlFor="input-sale-order-discount" style={{ fontSize: '12.5px', fontWeight: 700, color: '#b45309' }}>
                      Qiima Dhimis Guud ($):
                    </label>
                    <input
                      id="input-sale-order-discount"
                      type="number"
                      min="0"
                      max={cartSubtotalAfterItemDiscounts}
                      step="0.01"
                      placeholder="0.00"
                      value={saleOrderDiscount}
                      onChange={(e) => setSaleOrderDiscount(e.target.value)}
                      disabled={cart.length === 0}
                      className="form-input"
                      style={{ width: '105px', height: '32px', padding: '4px 8px', fontSize: '13px', fontWeight: 700, textAlign: 'right' }}
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <span style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>Wadarta La Bixinayo:</span>
                    <span style={{ fontSize: '24px', fontWeight: 800, color: '#1e40af', letterSpacing: '-0.5px' }}>
                      ${Number(cartTotal || 0).toFixed(2)}
                    </span>
                  </div>

                  {!isCash && !isPending && debtRemainder > 0 && (
                    <div
                      className="report-pnl-item"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '13.5px',
                        fontWeight: 800,
                        color: '#dc2626',
                        marginTop: '8px',
                        paddingTop: '8px',
                        borderTop: '1px dashed #cbd5e1',
                      }}
                    >
                      <span>Deyn ku hadhaysa:</span>
                      <span>${Number(debtRemainder || 0).toFixed(2)}</span>
                    </div>
                  )}
                </div>

                {/* Payment Mode Selector: Kaash vs Pending vs Deyn */}
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', marginBottom: '6px' }}>
                    Habka Bixinta:
                  </div>
                  <div className="pos-mode-toggle">
                    <button
                      type="button"
                      className={`pos-mode-btn ${paymentMode === 'cash' ? 'active-cash' : ''}`}
                      onClick={() => {
                        setPaymentMode('cash');
                        setSaleAmountPaid('');
                      }}
                    >
                      <span className="pos-mode-top">
                        <Coins size={15} />
                        <span>Kaash</span>
                      </span>
                      <span className="pos-mode-sub">Toos ah</span>
                    </button>

                    <button
                      type="button"
                      className={`pos-mode-btn ${paymentMode === 'pending' ? 'active-pending' : ''}`}
                      onClick={() => {
                        setPaymentMode('pending');
                        setSaleAmountPaid('');
                      }}
                    >
                      <span className="pos-mode-top">
                        <Clock size={15} />
                        <span>Pending</span>
                      </span>
                      <span className="pos-mode-sub">Sugaya</span>
                    </button>

                    <button
                      type="button"
                      className={`pos-mode-btn ${paymentMode === 'credit' ? 'active-credit' : ''}`}
                      onClick={() => setPaymentMode('credit')}
                    >
                      <span className="pos-mode-top">
                        <CreditCard size={15} />
                        <span>Deyn</span>
                      </span>
                      <span className="pos-mode-sub">Amaah / Qayb</span>
                    </button>
                  </div>
                </div>

                {/* Minimal Form Fields based on Mode */}
                <form onSubmit={handleCompleteSale}>
                  {paymentMode === 'cash' ? (
                    // ZERO FIELDS REQUIRED FOR CASH SALE!
                    <div
                      style={{
                        background: '#ecfdf5',
                        border: '1px solid #a7f3d0',
                        borderRadius: '10px',
                        padding: '12px',
                        fontSize: '12.5px',
                        color: '#065f46',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <CheckCircle2 size={18} color="#059669" />
                      <span>Kaash Toos ah: Qofku wuxuu bixinayaa ${Number(cartTotal || 0).toFixed(2)}. Wax qoraal ah looma baahna.</span>
                    </div>
                  ) : paymentMode === 'pending' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label" style={{ fontSize: '12.5px' }}>
                          Magaca Macmiilka (Ikhtiyaari)
                        </label>
                        <input
                          id="input-sale-customer-name-pending"
                          list="customer-suggestions"
                          type="text"
                          className="form-input"
                          placeholder="Magaca qofka dalbaday (ikhtiyaari)..."
                          value={saleCustomerName}
                          onChange={(e) => setSaleCustomerName(e.target.value)}
                          style={{ height: '40px', fontSize: '13.5px' }}
                        />
                        <datalist id="customer-suggestions">
                          {customers.map((c) => (
                            <option key={c._id} value={c.name}>
                              {c.phone ? `${c.name} (${c.phone})` : c.name}
                            </option>
                          ))}
                        </datalist>
                      </div>
                    </div>
                  ) : (
                    // DIRECT CUSTOMER REGISTRATION FOR DEYN (Auto-links Customers & Debts)
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '12px', padding: '12px' }}>
                      <div style={{ fontSize: '12px', fontWeight: 800, color: '#92400e', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <UserIcon size={14} />
                        <span>Diiwaangelinta Macmiilka Deynta (Customers &amp; Debts)</span>
                      </div>

                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label" style={{ fontSize: '12px' }}>
                          Magaca Macmiilka Deynta *
                        </label>
                        <input
                          id="input-sale-customer-name"
                          type="text"
                          className="form-input"
                          placeholder="Qor magaca buuxa ee macmiilka..."
                          value={saleCustomerName}
                          onChange={(e) => setSaleCustomerName(e.target.value)}
                          required
                          style={{ height: '40px', fontSize: '13.5px', background: '#ffffff' }}
                        />
                      </div>

                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label" style={{ fontSize: '12px' }}>
                          Lambarka Taleefanka *
                        </label>
                        <input
                          id="input-sale-customer-phone"
                          type="tel"
                          className="form-input"
                          placeholder="Tusaale: 061xxxxxxx..."
                          value={saleCustomerPhone}
                          onChange={(e) => setSaleCustomerPhone(e.target.value)}
                          required
                          style={{ height: '40px', fontSize: '13.5px', background: '#ffffff' }}
                        />
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        <div className="form-group" style={{ margin: 0 }}>
                          <label className="form-label" style={{ fontSize: '11.5px' }}>
                            Hadda La Bixiyey ($)
                          </label>
                          <input
                            id="input-sale-amount-paid"
                            type="number"
                            step="0.01"
                            min="0"
                            max={cartTotal}
                            className="form-input"
                            placeholder="0.00"
                            value={saleAmountPaid}
                            onChange={(e) => setSaleAmountPaid(e.target.value)}
                            style={{ height: '38px', fontSize: '13px', background: '#ffffff' }}
                          />
                        </div>

                        <div className="form-group" style={{ margin: 0 }}>
                          <label className="form-label" style={{ fontSize: '11.5px', color: '#b45309', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Calendar size={12} />
                            <span>Ballanta Bixinta</span>
                          </label>
                          <input
                            id="input-sale-due-date"
                            type="date"
                            className="form-input"
                            value={saleDueDate}
                            onChange={(e) => setSaleDueDate(e.target.value)}
                            style={{ height: '38px', fontSize: '12.5px', background: '#ffffff', padding: '6px 8px' }}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Optional Note Dropdown/Toggle (Keeps screen ultra-clean) */}
                  <div style={{ marginTop: '10px' }}>
                    {!showOptionalNote ? (
                      <button
                        type="button"
                        onClick={() => setShowOptionalNote(true)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#64748b',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          textDecoration: 'underline',
                          padding: 0,
                        }}
                      >
                        + Qoraal / Taleefan raaci (Ikhtiyaari)
                      </button>
                    ) : (
                      <div style={{ marginTop: '6px' }}>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Qoraal (Zaad, EVC Plus, Gaari #10, iwm.)"
                          value={salePaymentNote}
                          onChange={(e) => setSalePaymentNote(e.target.value)}
                          style={{ fontSize: '12.5px', padding: '8px 12px' }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Single Big Checkout Action Button */}
                  <div style={{ marginTop: '16px' }}>
                    {(!isOnline && offlineCountdown.isExpired) && (
                      <div style={{ background: '#fef2f2', border: '1.5px solid #fca5a5', color: '#b91c1c', padding: '10px 14px', borderRadius: '8px', fontSize: '12.5px', fontWeight: 700, marginBottom: '10px', textAlign: 'center' }}>
                        🔴 Muddadii 3-da Maalmood (72h) ee Offline-ka way dhammaatay! Fadlan internet ku xir si xogta loo hubiyo.
                      </div>
                    )}
                    <button
                      id="btn-submit-sale"
                      type="submit"
                      className={`pos-btn-checkout ${isCash ? 'cash' : isPending ? 'pending' : 'credit'}`}
                      disabled={cart.length === 0 || isSubmittingSale || (!isOnline && offlineCountdown.isExpired)}
                      style={{
                        opacity: (isSubmittingSale || (!isOnline && offlineCountdown.isExpired)) ? 0.6 : 1,
                        cursor: (isSubmittingSale || (!isOnline && offlineCountdown.isExpired)) ? 'not-allowed' : 'pointer',
                      }}
                    >
                      {isSubmittingSale ? (
                        <span>⏳ Fadlan sug (Waa la diiwaangelinayaa)...</span>
                      ) : isCash ? (
                        <>
                          <span className="pos-checkout-text-full">⚡ Fuli Iibka Kaashka ah</span>
                          <span className="pos-checkout-text-short">⚡ Iibso</span>
                          <span>• ${Number(cartTotal || 0).toFixed(2)}</span>
                        </>
                      ) : isPending ? (
                        <>
                          <span className="pos-checkout-text-full">⏳ Geli Pending (Sugitaan)</span>
                          <span className="pos-checkout-text-short">⏳ Pending</span>
                          <span>• ${Number(cartTotal || 0).toFixed(2)}</span>
                        </>
                      ) : (
                        <>
                          <span className="pos-checkout-text-full">💳 Diiwaangeli Deynta</span>
                          <span className="pos-checkout-text-short">💳 Deyn</span>
                          <span>• ${Number(debtRemainder || 0).toFixed(2)}</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}


        {/* 3. WEBSITE ORDERS */}
        {currentTab === 'website-orders' && (
          <WebsiteOrdersView
            orders={websiteOrders}
            qandal={qandal}
            loading={loadingWebsiteOrders}
            filter={websiteOrderFilter}
            onFilterChange={(nextFilter) => {
              setWebsiteOrderFilter(nextFilter);
              loadWebsiteOrders(nextFilter);
            }}
            onRefresh={() => loadWebsiteOrders(websiteOrderFilter)}
            onOrderChanged={async () => {
              await loadWebsiteOrders(websiteOrderFilter);
              loadProducts();
              loadSales();
              loadDebts();
              loadMetrics();
              loadDetailedReport();
            }}
          />
        )}

        {/* 4. ALAABTA & STOCK-GA */}
        {currentTab === 'inventory' && (
          <div>
            <div className="card-header">
              <div>
                <h1 className="card-title">Inventory / Alaabta</h1>
                <p className="card-subtitle inventory-page-subtitle">
                  Maamul alaabta, qiimaha soo-iibka iyo iibka, iyo tirada stock-ga
                </p>
              </div>

              <div className="inventory-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {isAdmin && (
                  <>
                    <button
                      id="btn-export-products-excel"
                      type="button"
                      className="btn btn-secondary inventory-action-chip"
                      onClick={handleExportProductsExcel}
                      style={{ display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 700 }}
                      title="Ku soo deji dhammaan alaabta faylka Excel (.xlsx)"
                    >
                      <FileSpreadsheet size={14} color="#059669" />
                      <span>Daji</span>
                    </button>

                    <button
                      id="btn-import-products-excel"
                      type="button"
                      className="btn btn-secondary inventory-action-chip"
                      onClick={() => {
                        setExcelImportFile(null);
                        setExcelPreviewRows([]);
                        setShowImportExcelModal(true);
                      }}
                      style={{ display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 700 }}
                      title="Ka soo geli alaab badan fayl Excel ah (.xlsx)"
                    >
                      <Upload size={14} color="#2563eb" />
                      <span>Ku shub</span>
                    </button>
                  </>
                )}

                <button
                  id="btn-manage-categories-units"
                  type="button"
                  className="btn btn-secondary inventory-action-chip"
                  onClick={() => setShowManageCatModal(true)}
                  style={{ display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 700 }}
                  title="Maamul Qaybaha iyo Qiyaasaha alaabta"
                >
                  <Sliders size={14} color="var(--primary)" />
                  <span>Qaybaha</span>
                </button>

                <button
                  id="btn-open-add-product"
                  className="btn btn-primary inventory-action-chip"
                  onClick={() => {
                    setNewProduct(makeProductForm('', unitsList[0] || 'Xabbo'));
                    setShowAddProduct(true);
                  }}
                  style={{ display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 700 }}
                  title="Ku dar Alaab Cusub"
                >
                  <Plus size={15} />
                  <span>+ Alaab</span>
                </button>
              </div>
            </div>

            <div className="inventory-subtabs-bar">
              <button
                id="btn-inventory-subtab-items"
                type="button"
                className={`inventory-subtab-btn ${inventorySubTab === 'items' ? 'active' : ''}`}
                onClick={() => setInventorySubTab('items')}
              >
                <Package size={14} />
                <span>Liiska Alaabta</span>
                <span className="inventory-subtab-count">{products.length}</span>
              </button>
              <button
                id="btn-inventory-subtab-subtypes"
                type="button"
                className={`inventory-subtab-btn ${inventorySubTab === 'subtypes' ? 'active' : ''}`}
                onClick={() => setInventorySubTab('subtypes')}
              >
                <Layers size={14} />
                <span>Noocyada (Sub-types)</span>
              </button>
            </div>

            {inventorySubTab === 'subtypes' && (
              <CategorySubtypesManager
                categories={categoriesList}
                categoryConfigs={categoryConfigs}
                onUpdated={loadCategoriesAndUnits}
                notify={notify}
              />
            )}

            {inventorySubTab === 'items' && (
              <>
            <div className="inventory-filter-bar" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '18px' }}>
              <input
                type="text"
                className="form-input"
                placeholder="Raadi alaab..."
                style={{ maxWidth: '360px' }}
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
              />
              <div className="inventory-select-row" style={{ display: 'flex', gap: '8px', flex: '1 1 auto' }}>
                <select className="form-select" style={{ maxWidth: '190px' }} value={selectedCondition} onChange={(e) => setSelectedCondition(e.target.value)}>
                  <option value="all">Xaalad kasta</option>
                  {productConditions.map((condition) => <option key={condition} value={condition}>{condition}</option>)}
                </select>
                <select className="form-select" style={{ maxWidth: '190px' }} value={selectedVariant} onChange={(e) => setSelectedVariant(e.target.value)}>
                  <option value="all">Variant kasta</option>
                  {productVariants.map((variant) => <option key={variant} value={variant}>{variant}</option>)}
                </select>
              </div>
            </div>

            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: '40px' }}>#</th>
                    <th>Magaca Alaabta</th>
                    <th>Qaybta</th>
                    <th>Qiyaasta &amp; Min</th>
                    <th>Soo-iibka</th>
                    <th>Iibka</th>
                    <th>Faa&apos;iido</th>
                    <th>Tirada Stock-ga</th>
                    <th>Xaaladda</th>
                    <th style={{ textAlign: 'center' }}>Hawlaha</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleProducts.map((p, idx) => {
                    const isLow = p.stockQuantity <= p.alertQuantity;
                    const unitCost = Number(p.costPrice) || 0;
                    const unitPrice = Number(p.sellingPrice) || 0;
                    const unitProfit = unitPrice - unitCost;
                    const stockQty = Number(p.stockQuantity) || 0;
                    const pipeMin = Number(p.minQuantity || p.saleUnits?.[0]?.minQuantity || 0.125);
                    const pipeMinLabel = pipeMin <= 0.125
                      ? '1/8'
                      : pipeMin <= 0.17
                        ? '1/6'
                        : pipeMin <= 0.25
                          ? '1/4'
                          : pipeMin <= 0.34
                            ? '1/3'
                            : pipeMin <= 0.5
                              ? '1/2'
                              : '1 Xabbo';
                    const minLabel = p.productKind === 'musbaar'
                      ? '1/8 Kg'
                      : p.productKind === 'shamato'
                        ? '1 Kg'
                        : (p.behaviorMode === 'pipe_cuttable' || isPipeItem(p))
                          ? pipeMinLabel
                          : `${p.saleUnits?.[0]?.minQuantity || 1} ${p.stockUnit || p.unit || 'Xabbo'}`;
                    return (
                      <tr key={p._id}>
                        <td style={{ fontWeight: 600, color: '#94a3b8', whiteSpace: 'nowrap' }}>{idx + 1}</td>
                        <td style={{ fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap' }}>
                          <span>{p.name}</span>
                          {(p.variantName || p.shape || p.condition) && (
                            <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, marginLeft: '6px' }}>
                              ({[p.variantName, p.shape, p.condition].filter(Boolean).join(' · ')})
                            </span>
                          )}
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <span className="badge badge-blue" style={{ fontSize: '11px', padding: '2px 8px' }}>{p.category}</span>
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <span style={{ fontWeight: 700, color: '#334155' }}>{p.stockUnit || p.unit}</span>
                          <span style={{ fontSize: '11px', color: '#64748b', marginLeft: '5px' }}>({minLabel})</span>
                        </td>
                        <td style={{ whiteSpace: 'nowrap', fontWeight: 700, color: '#475569' }}>
                          ${unitCost.toFixed(unitCost > 0 && unitCost < 1 ? 4 : 2)}
                        </td>
                        <td style={{ whiteSpace: 'nowrap', fontWeight: 800, color: '#1e40af' }}>
                          ${unitPrice.toFixed(2)}
                        </td>
                        <td style={{ whiteSpace: 'nowrap', fontWeight: 800, color: unitProfit >= 0 ? '#059669' : '#dc2626' }}>
                          {unitProfit >= 0 ? `+$${unitProfit.toFixed(2)}` : `-$${Math.abs(unitProfit).toFixed(2)}`}
                        </td>
                        <td style={{ whiteSpace: 'nowrap', fontWeight: 800, fontSize: '13.5px', color: stockQty <= 0 ? '#dc2626' : isLow ? '#b45309' : '#0f172a' }}>
                          {p.stockQuantity} {p.stockUnit || p.unit || 'Xabbo'}
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          {p.status === 'inactive' ? (
                            <span className="badge badge-suspended" style={{ fontSize: '11px', padding: '2px 7px' }}>Inactive</span>
                          ) : isLow ? (
                            <span className="badge badge-warning" style={{ fontSize: '11px', padding: '2px 7px' }}>
                              <AlertTriangle size={11} /> Stock Hoose
                            </span>
                          ) : (
                            <span className="badge badge-active" style={{ fontSize: '11px', padding: '2px 7px' }}>
                              <CheckCircle2 size={11} /> Buuxaa
                            </span>
                          )}
                        </td>
                        <td style={{ whiteSpace: 'nowrap', textAlign: 'center' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '3px 7px', height: '26px', fontSize: '11px', gap: '3px', color: '#059669' }}
                              onClick={() => {
                                const firstPurchaseUnit = p.purchaseUnits?.[0]?.name || '';
                                setStockReceivingProduct(p);
                                setStockReceiveForm({ quantity: '', purchaseUnit: firstPurchaseUnit, pieceLengths: '', totalCost: '', note: '' });
                              }}
                              title="Soo geli stock"
                            >
                              <Plus size={12} />
                              <span>Stock</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '3px 7px', height: '26px', fontSize: '11px', gap: '3px', color: '#2563eb' }}
                              onClick={() => openRestockHistoryModal(p)}
                              title="Taariikhda Soo-gelinta (Restock History)"
                            >
                              <History size={12} />
                              <span>Taariikh</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '3px 7px', height: '26px', fontSize: '11px', gap: '3px' }}
                              onClick={() => setEditingProduct({ ...p })}
                              title="Wax ka beddel alaabta"
                            >
                              <Edit size={12} color="var(--primary)" />
                              <span>Beddel</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '3px 6px', height: '26px', color: '#ef4444' }}
                              onClick={() => handleDeleteProduct(p)}
                              title="Tirtir alaabta"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {visibleProducts.length === 0 && (
                    <tr>
                      <td colSpan="10" style={{ textAlign: 'center', padding: '32px', color: '#94a3b8' }}>
                        Wax alaab ah lama helin. Guji <strong>Alaab Cusub</strong> si aad ugu darto.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
              </>
            )}
          </div>
        )}

        {/* 4. DEYMAHA & BIXINTA / DEBT MANAGEMENT */}
        {currentTab === 'debts' && (
          <div>
            <div className="card-header" style={{ flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
              <div>
                <h1 className="card-title">{isEn ? 'Debts' : 'Deymaha'}</h1>
                <p className="card-subtitle">
                  {isEn ? 'Customer & supplier balances' : 'Xisaabta macaamiisha & shirkadaha'}
                </p>
              </div>

              <div className="debt-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <div className="debt-view-toggle" style={{ display: 'inline-flex', background: '#f1f5f9', padding: '3px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                  <button
                    type="button"
                    className={`debt-view-btn ${debtViewMode === 'table' ? 'active' : ''}`}
                    onClick={() => setDebtViewMode('table')}
                    title={isEn ? 'Debt List' : 'Liiska Deymaha'}
                    style={{
                      padding: '7px 14px',
                      borderRadius: '8px',
                      border: 'none',
                      background: debtViewMode === 'table' ? '#ffffff' : 'transparent',
                      color: debtViewMode === 'table' ? 'var(--primary)' : '#64748b',
                      fontWeight: debtViewMode === 'table' ? 800 : 600,
                      fontSize: '13px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      boxShadow: debtViewMode === 'table' ? 'var(--shadow-sm)' : 'none',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <Receipt size={15} />
                    <span className="debt-view-label">{isEn ? 'List' : 'Liiska'}</span>
                  </button>
                  <button
                    type="button"
                    className={`debt-view-btn ${debtViewMode === 'calendar' ? 'active' : ''}`}
                    onClick={() => setDebtViewMode('calendar')}
                    title={isEn ? 'Schedule' : 'Ballamaha'}
                    style={{
                      padding: '7px 14px',
                      borderRadius: '8px',
                      border: 'none',
                      background: debtViewMode === 'calendar' ? '#ffffff' : 'transparent',
                      color: debtViewMode === 'calendar' ? 'var(--primary)' : '#64748b',
                      fontWeight: debtViewMode === 'calendar' ? 800 : 600,
                      fontSize: '13px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      boxShadow: debtViewMode === 'calendar' ? 'var(--shadow-sm)' : 'none',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <CalendarDays size={15} />
                    <span className="debt-view-label">{isEn ? 'Schedule' : 'Ballamaha'}</span>
                    {dueTodayOrOverdueDebts.length > 0 && (
                      <span className="debt-view-badge" style={{ padding: '1px 6px', borderRadius: '9999px', background: '#ef4444', color: '#fff', fontSize: '10.5px', fontWeight: 800 }}>
                        {dueTodayOrOverdueDebts.length}
                      </span>
                    )}
                  </button>
                </div>

                <button
                  id="btn-open-create-debt"
                  type="button"
                  className="btn btn-primary debt-create-btn"
                  onClick={() => setShowCreateDebt(true)}
                  title={isEn ? 'New Debt' : 'Deyn Cusub'}
                  style={{ fontWeight: 700 }}
                >
                  <Plus size={18} />
                  <span>{isEn ? 'New Debt' : 'Deyn Cusub'}</span>
                </button>
              </div>
            </div>

            {/* 4 Compact Clickable Summary Cards */}
            <div className="stats-grid debt-summary-grid">
              <div
                className="stat-card amber debt-stat-clickable"
                onClick={() => {
                  setDebtViewMode('table');
                  setDebtFilterType('customer_debt');
                }}
              >
                <div className="stat-icon amber">
                  <CreditCard size={20} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="stat-value">${debtSummary?.totalCustomerDebt?.toFixed(2) || '0.00'}</div>
                  <div className="stat-label">
                    {isEn ? 'Customers' : 'Macaamiil'} ({debts.filter((d) => d.type === 'customer_debt' && d.status !== 'cleared').length})
                  </div>
                </div>
              </div>

              <div
                className="stat-card rose debt-stat-clickable"
                onClick={() => {
                  setDebtViewMode('table');
                  setDebtFilterType('supplier_payable');
                }}
              >
                <div className="stat-icon rose">
                  <TrendingDown size={20} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="stat-value">${debtSummary?.totalSupplierPayable?.toFixed(2) || '0.00'}</div>
                  <div className="stat-label">
                    {isEn ? 'Suppliers' : 'Shirkado'} ({debts.filter((d) => d.type === 'supplier_payable' && d.status !== 'cleared').length})
                  </div>
                </div>
              </div>

              <div
                className="stat-card blue debt-stat-clickable"
                onClick={() => {
                  setDebtViewMode('table');
                  setDebtFilterType('overdue_today');
                }}
              >
                <div className="stat-icon blue">
                  <Clock size={20} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div
                    className="stat-value"
                    style={{ color: dueTodayOrOverdueDebts.length > 0 ? '#dc2626' : '#1e40af' }}
                  >
                    ${dueTodayOrOverdueTotal.toFixed(2)}
                  </div>
                  <div className="stat-label">
                    {isEn ? 'Due / Overdue' : 'Ballan Dhaafay'} ({dueTodayOrOverdueDebts.length})
                  </div>
                </div>
              </div>

              <div
                className="stat-card green debt-stat-clickable"
                onClick={() => {
                  setDebtViewMode('table');
                  setDebtFilterType('cleared');
                }}
              >
                <div className="stat-icon green">
                  <CheckCircle2 size={20} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="stat-value">
                    {debts.filter((d) => d.status === 'cleared').length} / {debts.length}
                  </div>
                  <div className="stat-label">
                    {isEn ? 'Cleared' : 'La Bixiyey'}
                  </div>
                </div>
              </div>
            </div>

            {/* View Switcher: Calendar & Timeline View OR Simplified List View */}
            {debtViewMode === 'calendar' ? (
              <DebtTimelineCalendar
                debts={debts}
                onPayDebt={(debt) => {
                  setPayingDebt(debt);
                  setRepayAmount(debt.remainingAmount);
                  setRepayNote('');
                }}
                onUpdateDueDate={handleUpdateDebtDueDate}
              />
            ) : (
              <>
                {/* Filter Chips & Quick Search Bar */}
                <div className="debt-controls-card">
                  <div className="debt-filter-chips">
                    {[
                      { key: 'all', label: isEn ? 'All' : 'Dhammaan', count: debts.length },
                      { key: 'active', label: isEn ? 'Active' : 'Taagan', count: debts.filter((d) => d.status !== 'cleared').length },
                      { key: 'customer_debt', label: isEn ? 'Customers' : 'Macaamiil', count: debts.filter((d) => d.type === 'customer_debt').length },
                      { key: 'supplier_payable', label: isEn ? 'Suppliers' : 'Shirkado', count: debts.filter((d) => d.type === 'supplier_payable').length },
                      { key: 'overdue_today', label: isEn ? 'Overdue' : 'Dhaafay', count: dueTodayOrOverdueDebts.length },
                      { key: 'cleared', label: isEn ? 'Cleared' : 'La Bixiyey', count: debts.filter((d) => d.status === 'cleared').length },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        className={`debt-chip-btn ${debtFilterType === tab.key ? 'active' : ''}`}
                        onClick={() => setDebtFilterType(tab.key)}
                      >
                        <span>{tab.label}</span>
                        <span
                          style={{
                            padding: '1px 6px',
                            borderRadius: '9999px',
                            fontSize: '10.5px',
                            background: debtFilterType === tab.key ? 'rgba(255,255,255,0.25)' : '#e2e8f0',
                            color: debtFilterType === tab.key ? '#ffffff' : '#475569',
                          }}
                        >
                          {tab.count}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="debt-search-wrap">
                    <Search
                      size={16}
                      style={{
                        position: 'absolute',
                        left: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: '#94a3b8',
                      }}
                    />
                    <input
                      type="text"
                      className="debt-search-input"
                      placeholder="Raadi magaca, taleefanka, ama sababta..."
                      value={debtSearch}
                      onChange={(e) => setDebtSearch(e.target.value)}
                    />
                    {debtSearch && (
                      <button
                        type="button"
                        onClick={() => setDebtSearch('')}
                        style={{
                          position: 'absolute',
                          right: '10px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          color: '#94a3b8',
                          cursor: 'pointer',
                          padding: '4px',
                        }}
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Desktop 6-Column Simplified Table */}
                <div className="table-wrapper debt-desktop-table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th style={{ width: '24%' }}>Qofka / Shirkadda</th>
                        <th style={{ width: '22%' }}>Sababta / Faahfaahin</th>
                        <th style={{ width: '16%' }}>Wadarta &amp; La Bixiyey</th>
                        <th style={{ width: '13%' }}>Baaqiga Hadhay</th>
                        <th style={{ width: '14%' }}>Ballanta Bixinta</th>
                        <th style={{ textAlign: 'right', width: '11%' }}>Hawlgal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredDebts.map((d) => {
                        const isCustomer = d.type === 'customer_debt';
                        const orig = Number(d.originalAmount) || 0;
                        const rem = Number(d.remainingAmount) || 0;
                        const paidAmt = Math.max(0, orig - rem);
                        const paidPercent = orig > 0 ? Math.min(100, Math.round((paidAmt / orig) * 100)) : 100;

                        return (
                          <tr key={d._id}>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <div className={`debt-avatar ${isCustomer ? 'customer' : 'supplier'}`}>
                                  {(d.partyName || '?').charAt(0).toUpperCase()}
                                </div>
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '14px' }}>{d.partyName}</div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '3px' }}>
                                    <span
                                      className={`debt-type-pill ${isCustomer ? 'customer' : 'supplier'}`}
                                    >
                                      {isCustomer ? '👤 Macmiil (Naga maqan)' : '🏢 Shirkad (Nagu leh)'}
                                    </span>
                                    {d.partyPhone && (
                                      <span style={{ fontSize: '11.5px', color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                        <Phone size={10} />
                                        {d.partyPhone}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td>
                              <div style={{ fontWeight: 700, color: '#0f172a' }}>{d.title}</div>
                              {d.notes && (
                                <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px', maxWidth: '220px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {d.notes}
                                </div>
                              )}
                              {d.createdAt && (
                                <div style={{ fontSize: '10.5px', color: '#94a3b8', marginTop: '2px' }}>
                                  {new Date(d.createdAt).toLocaleDateString()}
                                </div>
                              )}
                            </td>
                            <td>
                              <div style={{ fontSize: '12px', color: '#334155', fontWeight: 700 }}>
                                Guud: ${orig.toFixed(2)}
                              </div>
                              <div style={{ fontSize: '11.5px', color: '#059669', fontWeight: 700, margin: '2px 0 4px' }}>
                                La bixiyey: ${paidAmt.toFixed(2)} ({paidPercent}%)
                              </div>
                              <div className="debt-progress-track" style={{ width: '115px' }}>
                                <div className="debt-progress-fill" style={{ width: `${paidPercent}%` }} />
                              </div>
                            </td>
                            <td>
                              <div
                                style={{
                                  fontWeight: 800,
                                  fontSize: '16px',
                                  fontFamily: 'var(--font-mono)',
                                  color: d.status === 'cleared' ? '#059669' : '#dc2626',
                                }}
                              >
                                ${rem.toFixed(2)}
                              </div>
                              <div style={{ fontSize: '11px', fontWeight: 700, color: d.status === 'cleared' ? '#059669' : '#b45309' }}>
                                {d.status === 'cleared' ? 'Xallan' : 'Taagan'}
                              </div>
                            </td>
                            <td>{renderDebtDueDateControl(d)}</td>
                            <td style={{ textAlign: 'right' }}>
                              {d.status !== 'cleared' ? (
                                <button
                                  id={`btn-repay-debt-${d._id}`}
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  style={{ padding: '7px 12px', fontSize: '12px', gap: '5px', whiteSpace: 'nowrap' }}
                                  onClick={() => {
                                    setPayingDebt(d);
                                    setRepayAmount(d.remainingAmount);
                                    setRepayNote('');
                                  }}
                                >
                                  <ArrowDownCircle size={14} />
                                  <span>Bixi Deynta</span>
                                </button>
                              ) : (
                                <span className="badge badge-active" style={{ gap: '4px' }}>
                                  <CheckCircle2 size={13} />
                                  <span>La Bixiyey</span>
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                      {filteredDebts.length === 0 && (
                        <tr>
                          <td colSpan="6" style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                            {debtSearch
                              ? `Wax deymo ah lagama helin raadinta "${debtSearch}".`
                              : 'Weli wax deymo ah kuma jiraan qaybtan.'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Structured Cards List */}
                <div className="debt-mobile-list">
                  {filteredDebts.map((d) => {
                    const isCustomer = d.type === 'customer_debt';
                    const orig = Number(d.originalAmount) || 0;
                    const rem = Number(d.remainingAmount) || 0;
                    const paidAmt = Math.max(0, orig - rem);
                    const paidPercent = orig > 0 ? Math.min(100, Math.round((paidAmt / orig) * 100)) : 100;

                    return (
                      <div key={d._id} className="debt-mobile-card">
                        <div className="debt-mobile-card-head">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                            <div className={`debt-avatar ${isCustomer ? 'customer' : 'supplier'}`}>
                              {(d.partyName || '?').charAt(0).toUpperCase()}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '14.5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {d.partyName}
                              </div>
                              <div style={{ fontSize: '11.5px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <Phone size={10} />
                                <span>{d.partyPhone || 'Taleefan ma jiro'}</span>
                              </div>
                            </div>
                          </div>

                          <span className={`debt-type-pill ${isCustomer ? 'customer' : 'supplier'}`}>
                            {isCustomer ? '👤 Macmiil' : '🏢 Shirkad'}
                          </span>
                        </div>

                        <div className="debt-mobile-card-reason">
                          <div style={{ fontWeight: 700, fontSize: '13px', color: '#1e293b' }}>{d.title}</div>
                          {d.notes && (
                            <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>{d.notes}</div>
                          )}
                          <div style={{ marginTop: '6px' }}>{renderDebtDueDateControl(d)}</div>
                        </div>

                        <div className="debt-mobile-finance-strip">
                          <div>
                            <div className="debt-mobile-fin-label">Deynta Guud</div>
                            <div className="debt-mobile-fin-val">${orig.toFixed(2)}</div>
                          </div>
                          <div>
                            <div className="debt-mobile-fin-label">La Bixiyey</div>
                            <div className="debt-mobile-fin-val" style={{ color: '#059669' }}>${paidAmt.toFixed(2)}</div>
                          </div>
                          <div>
                            <div className="debt-mobile-fin-label">Hadhay</div>
                            <div
                              className="debt-mobile-fin-val"
                              style={{ color: d.status === 'cleared' ? '#059669' : '#dc2626', fontSize: '15px' }}
                            >
                              ${rem.toFixed(2)}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div className="debt-progress-track" style={{ flex: 1 }}>
                            <div className="debt-progress-fill" style={{ width: `${paidPercent}%` }} />
                          </div>
                          <span style={{ fontSize: '11px', fontWeight: 800, color: '#475569' }}>{paidPercent}%</span>
                        </div>

                        {d.status !== 'cleared' ? (
                          <button
                            id={`btn-repay-debt-mobile-${d._id}`}
                            type="button"
                            className="btn btn-primary"
                            style={{ width: '100%', justifyContent: 'center', padding: '10px 14px', fontSize: '13.5px', fontWeight: 700, gap: '6px' }}
                            onClick={() => {
                              setPayingDebt(d);
                              setRepayAmount(d.remainingAmount);
                              setRepayNote('');
                            }}
                          >
                            <ArrowDownCircle size={16} />
                            <span>Bixi Deynta (${rem.toFixed(2)})</span>
                          </button>
                        ) : (
                          <div
                            style={{
                              width: '100%',
                              textAlign: 'center',
                              padding: '8px',
                              borderRadius: '10px',
                              background: '#ecfdf5',
                              color: '#047857',
                              fontSize: '12.5px',
                              fontWeight: 800,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px',
                            }}
                          >
                            <CheckCircle2 size={15} />
                            <span>Deyntan waa la wada bixiyey</span>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {filteredDebts.length === 0 && (
                    <div className="card" style={{ textAlign: 'center', padding: '32px 16px', color: '#64748b' }}>
                      {debtSearch
                        ? `Wax deymo ah lagama helin raadinta "${debtSearch}".`
                        : 'Weli wax deymo ah kuma jiraan qaybtan.'}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* 5. MACAAMIISHA & SUPPLIERS */}
        {currentTab === 'customers' && (
          <div>
            <div className="card-header">
              <div>
                <h1 className="card-title">Customers / Macaamiil</h1>
                <p className="card-subtitle">
                  Xogta macaamiisha qandalka iyo shirkadaha alaabta laga keensado
                </p>
              </div>

              <button
                id="btn-open-add-customer"
                className="btn btn-primary"
                onClick={() => setShowAddCustomer(true)}
              >
                <Plus size={18} />
                <span>New Customer / Macmiil Cusub</span>
              </button>
            </div>

            <div className="responsive-split-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
              <div className="card">
                <h3 className="card-title" style={{ fontSize: '17px', marginBottom: '14px' }}>
                  Liiska Macaamiisha ({customers.length})
                </h3>
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Magaca</th>
                        <th>Taleefanka</th>
                        <th>Deynta Hadda</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customers.map((c) => (
                        <tr key={c._id}>
                          <td style={{ fontWeight: 800 }}>{c.name}</td>
                          <td>{c.phone || '-'}</td>
                          <td style={{ fontWeight: 800, color: c.currentDebt > 0 ? '#dc2626' : '#059669' }}>
                            ${c.currentDebt?.toFixed(2) || '0.00'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Contact List View */}
                <div className="mobile-contact-list" style={{ display: 'none' }}>
                  {customers.map((c) => (
                    <div key={c._id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                        <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: '#eff6ff', color: '#1e40af', fontWeight: 800, fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          {(c.name || '?').charAt(0).toUpperCase()}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 800, fontSize: '13.5px', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.name}</div>
                          <div style={{ fontSize: '11.5px', color: '#64748b' }}>{c.phone || 'Taleefan ma leh'}</div>
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div style={{ fontSize: '10px', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>Deynta</div>
                        <div style={{ fontWeight: 800, fontSize: '13px', color: c.currentDebt > 0 ? '#dc2626' : '#059669', whiteSpace: 'nowrap' }}>
                          ${c.currentDebt?.toFixed(2) || '0.00'}
                        </div>
                      </div>
                    </div>
                  ))}
                  {customers.length === 0 && (
                    <div style={{ textAlign: 'center', padding: '24px 10px', color: '#94a3b8', fontSize: '12.5px' }}>
                      Weli wax macmiil ah lama diiwaangelin.
                    </div>
                  )}
                </div>
              </div>

              <div className="card">
                <h3 className="card-title" style={{ fontSize: '17px', marginBottom: '14px' }}>
                  Alaab-qeybiyeyaasha / Suppliers ({suppliers.length})
                </h3>
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Shirkadda</th>
                        <th>Xiriirka</th>
                        <th>Lagu Leeyahay</th>
                      </tr>
                    </thead>
                    <tbody>
                      {suppliers.map((s) => (
                        <tr key={s._id}>
                          <td>
                            <div style={{ fontWeight: 800 }}>{s.name}</div>
                            <div style={{ fontSize: '12px', color: '#64748b' }}>{s.companyName}</div>
                          </td>
                          <td>{s.phone || '-'}</td>
                          <td style={{ fontWeight: 800, color: s.currentPayable > 0 ? '#dc2626' : '#059669' }}>
                            ${s.currentPayable?.toFixed(2) || '0.00'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Supplier List View */}
                <div className="mobile-contact-list" style={{ display: 'none' }}>
                  {suppliers.map((s) => (
                    <div key={s._id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                        <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: '#fef3c7', color: '#b45309', fontWeight: 800, fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          {(s.name || '?').charAt(0).toUpperCase()}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 800, fontSize: '13.5px', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.name}</div>
                          <div style={{ fontSize: '11.5px', color: '#64748b' }}>{s.companyName || s.phone || 'Xiriir ma leh'}</div>
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div style={{ fontSize: '10px', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>Lagu leeyahay</div>
                        <div style={{ fontWeight: 800, fontSize: '13px', color: s.currentPayable > 0 ? '#dc2626' : '#059669', whiteSpace: 'nowrap' }}>
                          ${s.currentPayable?.toFixed(2) || '0.00'}
                        </div>
                      </div>
                    </div>
                  ))}
                  {suppliers.length === 0 && (
                    <div style={{ textAlign: 'center', padding: '24px 10px', color: '#94a3b8', fontSize: '12.5px' }}>
                      Weli wax alaab-qeybiye ah lama diiwaangelin.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 6. KHARASHAADKA */}
        {currentTab === 'expenses' && (
          <div>
            <div className="card-header">
              <div>
                <h1 className="card-title">Expenses / Kharash</h1>
                <p className="card-subtitle">
                  Diiwaangelinta kharashaadka maalinlaha ah sida kirada, korontada, iyo gaadiidka
                </p>
              </div>

              <button
                id="btn-open-add-expense"
                className="btn btn-primary"
                onClick={() => setShowAddExpense(true)}
              >
                <Plus size={18} />
                <span>New Expense / Kharash Cusub</span>
              </button>
            </div>

            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Sababta Kharashka</th>
                    <th>Qeybta</th>
                    <th>Qaddarka ($)</th>
                    <th>Qofka Diiwaangeliyey</th>
                    <th>Taariikhda</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((e, idx) => (
                    <tr key={e._id}>
                      <td style={{ fontWeight: 600, color: '#94a3b8' }}>{idx + 1}</td>
                      <td style={{ fontWeight: 800, color: '#0f172a' }}>{e.title}</td>
                      <td>
                        <span className="badge badge-blue">{e.category}</span>
                      </td>
                      <td style={{ fontWeight: 800, color: '#dc2626' }}>${Number(e.amount || 0).toFixed(2)}</td>
                      <td>{e.recordedByName || 'Admin'}</td>
                      <td style={{ fontSize: '12.5px', color: '#64748b' }}>
                        {new Date(e.expenseDate).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                  {expenses.length === 0 && (
                    <tr>
                      <td colSpan="6" style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                        Weli wax kharash ah lama diiwaangelin.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 7. WARBIXINNADA (DETAILED FINANCIAL & SALES REPORTS) */}
        {currentTab === 'reports' && (
          <div>
            {/* Header with Period Filters, Custom Date Pickers, Print & Excel Buttons */}
            <div className="card-header" style={{ flexWrap: 'wrap', gap: '16px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <h1 className="card-title" style={{ fontSize: '24px', margin: 0 }}>
                    {isEn ? 'Reports / Analytics' : 'Reports / Warbixin'}
                  </h1>
                  {loadingReport && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        color: '#2563eb',
                        background: '#eff6ff',
                        padding: '3px 10px',
                        borderRadius: '8px',
                        border: '1px solid #bfdbfe',
                      }}
                    >
                      <Clock size={13} className="spin" />
                      <span>{isEn ? 'Updating...' : 'Soo cusboonaysiinaya...'}</span>
                    </span>
                  )}
                </div>
                <p className="card-subtitle" style={{ margin: '4px 0 0 0' }}>
                  {isEn
                    ? 'Comprehensive financial & sales analytics for your business'
                    : 'Xisaabinta ganacsiga, faa\'iidada, stock-ga, iyo iibka faahfaahsan'}
                </p>
              </div>

              <div className="report-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                {/* Segmented Period Controls */}
                <div className="report-period-controls">
                  {[
                    { key: 'today', label: isEn ? 'Today' : 'Maanta' },
                    { key: 'week', label: isEn ? 'Week' : 'Toddobaad' },
                    { key: 'month', label: isEn ? 'Month' : 'Bishan' },
                    { key: 'last_month', label: isEn ? 'Last Month' : 'Bishii Hore' },
                    { key: 'last_30_days', label: isEn ? '30 Days' : '30 Maalmood' },
                    { key: 'year', label: isEn ? 'Year' : 'Sanadkan' },
                    { key: 'all', label: isEn ? 'All' : 'Dhammaan' },
                    { key: 'custom', label: isEn ? 'Custom' : 'Dooro' },
                  ].map((p) => {
                    const isActive = reportPeriod === p.key;
                    return (
                      <button
                        key={p.key}
                        id={`btn-period-${p.key}`}
                        type="button"
                        className={`btn btn-sm ${isActive ? 'active' : ''}`}
                        onClick={() => {
                          setReportPeriod(p.key);
                          if (p.key !== 'custom') {
                            loadDetailedReport(p.key);
                          }
                        }}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>

                {/* Print Button */}
                <button
                  id="btn-print-report"
                  type="button"
                  className="btn btn-secondary report-print-btn"
                  onClick={() => window.print()}
                  style={{ fontWeight: 700 }}
                  title={isEn ? 'Print this report' : 'Daabac warbixintan'}
                >
                  <Printer size={16} />
                  <span>{isEn ? 'Print' : 'Daabac'}</span>
                </button>

                {/* Excel Export Button */}
                <button
                  id="btn-export-report-excel"
                  type="button"
                  className="btn btn-secondary report-print-btn"
                  onClick={handleExportReportExcel}
                  style={{ fontWeight: 700 }}
                  title={isEn ? 'Export active subtab data to Excel' : 'Ku dhoofi xogta Excel'}
                >
                  <Download size={16} />
                  <span>Excel</span>
                </button>
              </div>
            </div>

            {/* Custom Date Range Selector (When reportPeriod === 'custom') */}
            {reportPeriod === 'custom' && (
              <div
                style={{
                  background: '#f8fafc',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '12px',
                  padding: '12px 16px',
                  marginBottom: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Calendar size={16} style={{ color: '#2563eb' }} />
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#334155' }}>
                    {isEn ? 'Custom Date Range:' : 'Dooro Taariikhda:'}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '12.5px', color: '#64748b' }}>{isEn ? 'From:' : 'Ka:'}</span>
                  <input
                    type="date"
                    className="form-input"
                    style={{ width: 'auto', height: '34px', fontSize: '12.5px', padding: '4px 8px' }}
                    value={reportStartDate}
                    onChange={(e) => setReportStartDate(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '12.5px', color: '#64748b' }}>{isEn ? 'To:' : 'Ilaa:'}</span>
                  <input
                    type="date"
                    className="form-input"
                    style={{ width: 'auto', height: '34px', fontSize: '12.5px', padding: '4px 8px' }}
                    value={reportEndDate}
                    onChange={(e) => setReportEndDate(e.target.value)}
                  />
                </div>

                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ height: '34px', padding: '0 16px', fontWeight: 700 }}
                  onClick={() => loadDetailedReport('custom', reportStartDate, reportEndDate)}
                  disabled={loadingReport}
                >
                  <Filter size={14} />
                  <span>{loadingReport ? (isEn ? 'Filtering...' : 'Shaandhaynaya...') : (isEn ? 'Filter' : 'Shaandhee')}</span>
                </button>
              </div>
            )}

            {/* Top Dedicated Report Search Bar */}
            <div
              style={{
                background: '#ffffff',
                border: '1px solid var(--slate-200)',
                borderRadius: 'var(--radius-lg)',
                padding: '12px 18px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                marginBottom: '18px',
                boxShadow: 'var(--shadow-xs)',
              }}
            >
              <div style={{ position: 'relative', flex: 1 }}>
                <Search
                  size={18}
                  style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--primary)',
                  }}
                />
                <input
                  id="input-report-search"
                  type="text"
                  className="form-input"
                  style={{
                    paddingLeft: '38px',
                    paddingRight: reportSearch ? '34px' : '12px',
                    height: '42px',
                    fontSize: '13px',
                    borderRadius: '10px',
                    border: '1.5px solid var(--slate-200)',
                    width: '100%',
                  }}
                  placeholder={
                    reportSubTab === 'overview'
                      ? (isEn ? "Search report: product, invoice, customer..." : "Raadi warbixinta: Alaab, Rasiid, Macmiil...")
                      : reportSubTab === 'sales'
                      ? (isEn ? "Search sales: invoice, customer, phone, item..." : "Raadi iibka: Rasiid, Macmiil, Telefoon, Alaab...")
                      : reportSubTab === 'inventory'
                      ? (isEn ? "Search stock: product name, category, subtype..." : "Raadi stock-ga: Magaca alaabta, Qaybta, Nooca...")
                      : reportSubTab === 'debts'
                      ? (isEn ? "Search debts: customer name, phone, invoice..." : "Raadi deymaha: Macmiil, Telefoon, Rasiid...")
                      : reportSubTab === 'expenses'
                      ? (isEn ? "Search expenses: title, category, recorded by..." : "Raadi kharashyada: Sababta, Qaybta, Qofka...")
                      : (isEn ? "Search customers: name, phone, address..." : "Raadi macaamiisha: Magaca, Telefoonka, Deegaanka...")
                  }
                  value={reportSearch}
                  onChange={(e) => setReportSearch(e.target.value)}
                />
                {reportSearch && (
                  <button
                    type="button"
                    onClick={() => setReportSearch('')}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: '#94a3b8',
                      cursor: 'pointer',
                      padding: '4px',
                    }}
                    title={isEn ? "Clear search" : "Nadiifi"}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
              {reportSearch && (
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    background: 'var(--primary-light)',
                    color: 'var(--primary)',
                    padding: '6px 12px',
                    borderRadius: '8px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {reportSubTab === 'overview' && `${filteredTopProducts.length} ${isEn ? 'items' : 'alaab'} / ${filteredReportSales.length} ${isEn ? 'sales' : 'iib'}`}
                  {reportSubTab === 'sales' && `${filteredReportSales.length} ${isEn ? 'sales found' : 'iib ah oo la helay'}`}
                  {reportSubTab === 'inventory' && `${filteredReportInventory.length} ${isEn ? 'stock items found' : 'alaab ah oo la helay'}`}
                  {reportSubTab === 'debts' && `${filteredReportDebts.length} ${isEn ? 'debts found' : 'deymo ah oo la helay'}`}
                  {reportSubTab === 'expenses' && `${filteredReportExpenses.length} ${isEn ? 'expenses found' : 'kharashaad ah oo la helay'}`}
                  {reportSubTab === 'customers' && `${filteredReportCustomers.length} ${isEn ? 'customers found' : 'macaamiil ah oo la helay'}`}
                </span>
              )}
            </div>

            {/* Sub-tabs for Module-by-Module Reports */}
            <div className="report-subtabs-scroll">
              {[
                { key: 'overview', icon: BarChart3, label: isEn ? 'Overview' : 'Guud', count: null },
                { key: 'sales', icon: ShoppingCart, label: isEn ? 'Sales' : 'Iibka', count: filteredReportSales.length },
                { key: 'inventory', icon: Package, label: isEn ? 'Stock' : 'Stock-ga', count: filteredReportInventory.length },
                { key: 'debts', icon: CreditCard, label: isEn ? 'Debts' : 'Deymaha', count: filteredReportDebts.filter((d) => d.status !== 'cleared').length },
                { key: 'expenses', icon: TrendingDown, label: isEn ? 'Expenses' : 'Kharashaadka', count: filteredReportExpenses.length },
                { key: 'customers', icon: Users, label: isEn ? 'Customers' : 'Macaamiisha', count: filteredReportCustomers.length },
              ].map((sub) => {
                const Icon = sub.icon;
                const isActive = reportSubTab === sub.key;
                return (
                  <button
                    key={sub.key}
                    type="button"
                    id={`tab-report-${sub.key}`}
                    className={`report-subtab-chip ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      setReportSubTab(sub.key);
                      if (sub.key === 'debts') loadDebts();
                      if (sub.key === 'expenses') loadExpenses();
                      if (sub.key === 'customers') loadPartners();
                      if (sub.key === 'inventory') loadProducts();
                      if (sub.key === 'sales') loadSales();
                    }}
                  >
                    <Icon size={16} />
                    <span>{sub.label}</span>
                    {sub.count !== null && (
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 800,
                          padding: '2px 7px',
                          borderRadius: '9999px',
                          background: isActive ? 'rgba(255,255,255,0.25)' : '#f1f5f9',
                          color: isActive ? '#ffffff' : '#334155',
                        }}
                      >
                        {sub.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {loadingReport && !detailedReport ? (
              <div className="card" style={{ textAlign: 'center', padding: '60px 20px', color: '#64748b' }}>
                <div style={{ fontSize: '15px', fontWeight: 700 }}>Soo dejinaya xogta warbixinta...</div>
              </div>
            ) : detailedReport ? (
              <>
                {reportSubTab === 'overview' && (
                  <>
                {/* 4 Core Financial Performance Cards */}
                <div className="stats-grid report-kpi-grid">
                  <div className="stat-card blue">
                    <div className="stat-icon blue">
                      <ShoppingCart size={26} />
                    </div>
                    <div>
                      <div className="stat-value">${Number(detailedReport.totalSalesRevenue || 0).toFixed(2)}</div>
                      <div className="stat-label">Wadarta Iibka ({detailedReport.ordersCount || 0} dalab)</div>
                    </div>
                  </div>

                  <div className="stat-card amber">
                    <div className="stat-icon amber">
                      <Package size={26} />
                    </div>
                    <div>
                      <div className="stat-value">${Number(detailedReport.totalCostOfGoodsSold || 0).toFixed(2)}</div>
                      <div className="stat-label">Qiimaha Alaabta (COGS)</div>
                    </div>
                  </div>

                  <div className="stat-card rose">
                    <div className="stat-icon rose">
                      <TrendingDown size={26} />
                    </div>
                    <div>
                      <div className="stat-value">${Number(detailedReport.totalExpenses || 0).toFixed(2)}</div>
                      <div className="stat-label">Kharashaadka Baxay</div>
                    </div>
                  </div>

                  <div className="stat-card green">
                    <div className="stat-icon green">
                      <TrendingUp size={26} />
                    </div>
                    <div>
                      <div
                        className="stat-value"
                        style={{ color: Number(detailedReport.netProfit || 0) >= 0 ? '#059669' : '#dc2626' }}
                      >
                        ${Number(detailedReport.netProfit || 0).toFixed(2)}
                      </div>
                      <div className="stat-label">
                        Macaashka Saafiga ah ({Number(detailedReport.profitMargin || 0).toFixed(1)}% margin)
                      </div>
                    </div>
                  </div>
                </div>

                {/* Profit & Loss Flow Card */}
                <div
                  className="card report-pnl-card"
                  style={{
                    marginBottom: '26px',
                    background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
                    border: '1.5px solid #e2e8f0',
                  }}
                >
                  <h3 className="card-title" style={{ fontSize: '16.5px', marginBottom: '16px' }}>
                    Qaab-dhismeedka Xisaabinta Macaashka & Khasaaraha (P&L Breakdown)
                  </h3>

                  <div
                    className="report-pnl-grid"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                      gap: '14px',
                    }}
                  >
                    <div className="report-pnl-item" style={{ padding: '14px', background: '#f1f5f9', borderRadius: '10px' }}>
                      <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Dakhliga Iibka</div>
                      <div style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
                        +${Number(detailedReport.totalSalesRevenue || 0).toFixed(2)}
                      </div>
                    </div>

                    <div className="report-pnl-item" style={{ padding: '14px', background: '#fffbeb', borderRadius: '10px' }}>
                      <div style={{ fontSize: '12px', color: '#b45309', fontWeight: 600 }}>(-) Qiimaha Soo-iibka (COGS)</div>
                      <div style={{ fontSize: '18px', fontWeight: 800, color: '#b45309', marginTop: '4px' }}>
                        -${Number(detailedReport.totalCostOfGoodsSold || 0).toFixed(2)}
                      </div>
                    </div>

                    <div className="report-pnl-item" style={{ padding: '14px', background: '#eff6ff', borderRadius: '10px' }}>
                      <div style={{ fontSize: '12px', color: '#1e40af', fontWeight: 600 }}>(=) Macaashka Guud (Gross)</div>
                      <div style={{ fontSize: '18px', fontWeight: 800, color: '#1e40af', marginTop: '4px' }}>
                        ${Number(detailedReport.grossProfit || 0).toFixed(2)}
                      </div>
                    </div>

                    <div className="report-pnl-item" style={{ padding: '14px', background: '#fef2f2', borderRadius: '10px' }}>
                      <div style={{ fontSize: '12px', color: '#b91c1c', fontWeight: 600 }}>(-) Kharashaadka Hawlgalka</div>
                      <div style={{ fontSize: '18px', fontWeight: 800, color: '#b91c1c', marginTop: '4px' }}>
                        -${Number(detailedReport.totalExpenses || 0).toFixed(2)}
                      </div>
                    </div>

                    <div
                      style={{
                        padding: '14px',
                        background: Number(detailedReport.netProfit || 0) >= 0 ? '#ecfdf5' : '#fef2f2',
                        borderRadius: '10px',
                        border: `1.5px solid ${Number(detailedReport.netProfit || 0) >= 0 ? '#a7f3d0' : '#fecaca'}`,
                      }}
                    >
                      <div style={{ fontSize: '12px', color: Number(detailedReport.netProfit || 0) >= 0 ? '#047857' : '#b91c1c', fontWeight: 700 }}>
                        (=) Macaashka Saafiga ah (Net)
                      </div>
                      <div
                        style={{
                          fontSize: '19px',
                          fontWeight: 800,
                          color: Number(detailedReport.netProfit || 0) >= 0 ? '#059669' : '#dc2626',
                          marginTop: '4px',
                        }}
                      >
                        ${Number(detailedReport.netProfit || 0).toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Two-Column Analytics */}
                <div className="responsive-split-grid" style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '24px', marginBottom: '26px' }}>
                  {/* Top Selling Products */}
                  <div className="card">
                    <h3 className="card-title" style={{ fontSize: '16.5px', marginBottom: '14px' }}>
                      Faa&apos;iidada &amp; Khasaaraha Alaabta La Gaday (Top Products)
                    </h3>
                    <div className="table-wrapper">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Alaabta</th>
                            <th>Xaddiga</th>
                            <th>Soo-iibka (COGS)</th>
                            <th>Dakhliga Iibka</th>
                            <th>Faa&apos;iido / Khasaare</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredTopProducts.map((tp, idx) => {
                            const gp = Number(tp.grossProfit ?? tp.profit ?? 0);
                            return (
                              <tr key={`${tp.productId}-${tp.unit}-${idx}`}>
                                <td>
                                  <div style={{ fontWeight: 800, color: '#0f172a' }}>{tp.name}</div>
                                  {tp.details && <div style={{ fontSize: '11px', color: '#64748b' }}>{tp.details}</div>}
                                </td>
                                <td style={{ fontWeight: 700 }}>
                                  {tp.quantity} {tp.unit}
                                </td>
                                <td style={{ fontWeight: 700, color: '#b45309' }}>
                                  ${Number(tp.cogs || 0).toFixed(2)}
                                </td>
                                <td style={{ fontWeight: 800, color: '#1e40af' }}>
                                  ${Number(tp.revenue || 0).toFixed(2)}
                                </td>
                                <td style={{ fontWeight: 800, color: gp >= 0 ? '#059669' : '#dc2626' }}>
                                  {gp >= 0 ? `Faa'iido +$${gp.toFixed(2)}` : `Khasaare -$${Math.abs(gp).toFixed(2)}`}
                                </td>
                              </tr>
                            );
                          })}
                          {filteredTopProducts.length === 0 && (
                            <tr>
                              <td colSpan="5" style={{ textAlign: 'center', padding: '24px', color: '#64748b' }}>
                                {reportSearch ? `Wax alaab ah lagama helin raadinta "${reportSearch}".` : 'Wax iib ah ma jiro muddadan.'}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Stock Valuation & Expected Profit Summary */}
                    {products.length > 0 && (() => {
                      const totalStockCost = products.reduce((sum, item) => sum + ((Number(item.costPrice) || 0) * (Number(item.stockQuantity) || 0)), 0);
                      const totalStockValue = products.reduce((sum, item) => sum + ((Number(item.sellingPrice) || 0) * (Number(item.stockQuantity) || 0)), 0);
                      const expectedStockProfit = totalStockValue - totalStockCost;
                      return (
                        <div style={{ marginTop: '14px', padding: '12px 14px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', fontSize: '12.5px' }}>
                          <span>Qiimaha Stock-ga Yaalla (Soo-iib): <strong>${totalStockCost.toFixed(2)}</strong></span>
                          <span>Qiimaha Lagu Gadayo: <strong style={{ color: '#1e40af' }}>${totalStockValue.toFixed(2)}</strong></span>
                          <span>
                            {expectedStockProfit >= 0 ? "Faa'iidada Laga Filayo Stock-ga: " : 'Khasaaraha Laga Filayo Stock-ga: '}
                            <strong style={{ color: expectedStockProfit >= 0 ? '#059669' : '#dc2626' }}>
                              {expectedStockProfit >= 0 ? `+$${expectedStockProfit.toFixed(2)}` : `-$${Math.abs(expectedStockProfit).toFixed(2)}`}
                            </strong>
                          </span>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Category Revenue Breakdown */}
                  <div className="card">
                    <h3 className="card-title" style={{ fontSize: '16.5px', marginBottom: '16px' }}>
                      Dakhliga Qaybaha Alaabta
                    </h3>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                      {Object.entries(detailedReport.categorySales || {}).map(([cat, rev]) => {
                        const pct = detailedReport.totalSalesRevenue > 0
                          ? Math.round((rev / detailedReport.totalSalesRevenue) * 100)
                          : 0;
                        return (
                          <div key={cat}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 700, marginBottom: '4px' }}>
                              <span>{cat}</span>
                              <span style={{ color: '#1e40af' }}>${Number(rev || 0).toFixed(2)} ({pct}%)</span>
                            </div>
                            <div style={{ height: '8px', background: '#f1f5f9', borderRadius: '9999px', overflow: 'hidden' }}>
                              <div
                                style={{
                                  height: '100%',
                                  width: `${pct}%`,
                                  background: 'linear-gradient(90deg, #2563eb, #06b6d4)',
                                  borderRadius: '9999px',
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                      {Object.keys(detailedReport.categorySales || {}).length === 0 && (
                        <div style={{ textAlign: 'center', padding: '20px', color: '#94a3b8', fontSize: '13px' }}>
                          Xog lagama hayo muddadan.
                        </div>
                      )}
                    </div>

                    <div style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px solid #e2e8f0' }}>
                      <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a', marginBottom: '10px' }}>
                        Kharashaadka Qaybaha:
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {Object.entries(detailedReport.expenseCategories || {}).map(([ecat, eamt]) => (
                          <div key={ecat} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' }}>
                            <span style={{ color: '#64748b' }}>{ecat}:</span>
                            <span style={{ fontWeight: 700, color: '#dc2626' }}>${Number(eamt || 0).toFixed(2)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Sales Transactions in Period */}
                <div className="card">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px', marginBottom: '16px' }}>
                    <div>
                      <h3 className="card-title" style={{ fontSize: '17px', margin: 0 }}>
                        {isEn ? 'Recent Transactions' : 'Dhaqdhaqaaqa Iibka'} ({filteredReportSales.length})
                      </h3>
                      <p style={{ fontSize: '12px', color: '#64748b', margin: '3px 0 0 0' }}>
                        {isEn ? 'Sales records for selected period' : 'Liiska iibka muddada la doortay'}
                      </p>
                    </div>

                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={() => {
                        setReportSubTab('sales');
                        loadSales();
                      }}
                      style={{ fontSize: '12.5px', fontWeight: 700 }}
                    >
                      {isEn ? 'View Detailed Sales Report →' : 'Eeg Warbixinta Iibka ee Faahfaahsan →'}
                    </button>
                  </div>

                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Invoice</th>
                          <th>Customer / Macmiil</th>
                          <th>Total / Wadarta</th>
                          <th>Paid / Bixiyey</th>
                          <th>Balance / Deyn</th>
                          <th>Status / Xaalad</th>
                          <th>Date / Taariikh</th>
                          <th>Receipt / Rasiid</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredReportSales.map((s) => (
                          <tr key={s._id}>
                            <td>
                              <code style={{ color: '#2563eb', fontWeight: 700 }}>{s.invoiceNumber}</code>
                            </td>
                            <td style={{ fontWeight: 800 }}>{s.customerName}</td>
                            <td style={{ fontWeight: 800 }}>${Number(s.totalAmount || 0).toFixed(2)}</td>
                            <td style={{ color: '#059669', fontWeight: 700 }}>${Number(s.amountPaid || 0).toFixed(2)}</td>
                            <td>
                              {Number(s.debtAmount || 0) > 0 ? (
                                <span style={{ color: '#dc2626', fontWeight: 800 }}>${Number(s.debtAmount || 0).toFixed(2)}</span>
                              ) : (
                                '$0.00'
                              )}
                            </td>
                            <td>
                              {renderSaleStatusBadge(s.paymentStatus)}
                            </td>
                            <td style={{ fontSize: '12.5px', color: '#64748b' }}>
                              {new Date(s.createdAt).toLocaleString()}
                            </td>
                            <td>
                              {renderSaleActionButtons(s)}
                            </td>
                          </tr>
                        ))}
                        {filteredReportSales.length === 0 && (
                          <tr>
                            <td colSpan="8" style={{ textAlign: 'center', padding: '36px 16px', color: '#64748b' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                                <Search size={26} style={{ color: '#94a3b8' }} />
                                <div style={{ fontWeight: 700, fontSize: '14px' }}>
                                  {reportSearch
                                    ? (isEn ? `No sales found matching "${reportSearch}"` : `Wax iib ah lagama helin raadinta "${reportSearch}".`)
                                    : (isEn ? 'No sales records for selected period.' : 'Wax iib ah ma jiro muddadan.')}
                                </div>
                                {reportSearch && (
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-secondary"
                                    onClick={() => setReportSearch('')}
                                    style={{ marginTop: '4px' }}
                                  >
                                    {isEn ? 'Clear search' : 'Nadiifi raadinta'}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
                  </>
                )}

                {/* Sub-tab 2: Sales Module Report */}
                {reportSubTab === 'sales' && (
                  <div className="card">
                    <div className="stats-grid report-kpi-grid" style={{ marginBottom: '20px' }}>
                      <div className="stat-card blue">
                        <div className="stat-icon blue">
                          <ShoppingCart size={24} />
                        </div>
                        <div>
                          <div className="stat-value">${Number(detailedReport.totalSalesRevenue || 0).toFixed(2)}</div>
                          <div className="stat-label">Wadarta Dakhliga Iibka</div>
                        </div>
                      </div>

                      <div className="stat-card green">
                        <div className="stat-icon green">
                          <CheckCircle2 size={24} />
                        </div>
                        <div>
                          <div className="stat-value">
                            ${(detailedReport.recentSales || []).reduce((sum, s) => sum + (Number(s.amountPaid) || 0), 0).toFixed(2)}
                          </div>
                          <div className="stat-label">Wadarta Kaashka La Qabtay</div>
                        </div>
                      </div>

                      <div className="stat-card rose">
                        <div className="stat-icon rose">
                          <CreditCard size={24} />
                        </div>
                        <div>
                          <div className="stat-value">
                            ${(detailedReport.recentSales || []).reduce((sum, s) => sum + (Number(s.debtAmount) || 0), 0).toFixed(2)}
                          </div>
                          <div className="stat-label">Deynta Maqan ee Iibka</div>
                        </div>
                      </div>

                      <div className="stat-card amber">
                        <div className="stat-icon amber">
                          <Receipt size={24} />
                        </div>
                        <div>
                          <div className="stat-value">{filteredReportSales.length}</div>
                          <div className="stat-label">Tirada Dalabaadka / Rasiidhada</div>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                      <h3 className="card-title" style={{ fontSize: '17px', margin: 0 }}>
                        Liiska Faahfaahsan ee Iibka ({filteredReportSales.length})
                      </h3>
                      {reportSearch && (
                        <span style={{ fontSize: '12px', color: '#2563eb', fontWeight: 700 }}>
                          Shaandhaynta: &ldquo;{reportSearch}&rdquo;
                        </span>
                      )}
                    </div>

                    <div className="table-wrapper">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Invoice</th>
                            <th>Customer / Macmiil</th>
                            <th>Taleefanka</th>
                            <th>Alaabta ku jirta</th>
                            <th>Total / Wadarta</th>
                            <th>Paid / Bixiyey</th>
                            <th>Balance / Deyn</th>
                            <th>Status / Xaalad</th>
                            <th>Date / Taariikh</th>
                            <th>Receipt / Rasiid</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredReportSales.map((s) => (
                            <tr key={s._id}>
                              <td>
                                <code style={{ color: '#2563eb', fontWeight: 700 }}>{s.invoiceNumber}</code>
                              </td>
                              <td style={{ fontWeight: 800 }}>{s.customerName}</td>
                              <td style={{ fontSize: '12.5px', color: '#64748b' }}>{s.customerPhone || '—'}</td>
                              <td style={{ fontSize: '12px', maxWidth: '200px' }}>
                                {(s.items || []).map((it) => `${it.productName} (${it.quantity || 1} ${it.unit || ''})`).join(', ') || '—'}
                              </td>
                              <td style={{ fontWeight: 800 }}>${Number(s.totalAmount || 0).toFixed(2)}</td>
                              <td style={{ color: '#059669', fontWeight: 700 }}>${Number(s.amountPaid || 0).toFixed(2)}</td>
                              <td>
                                {Number(s.debtAmount || 0) > 0 ? (
                                  <span style={{ color: '#dc2626', fontWeight: 800 }}>${Number(s.debtAmount || 0).toFixed(2)}</span>
                                ) : (
                                  '$0.00'
                                )}
                              </td>
                              <td>{renderSaleStatusBadge(s.paymentStatus)}</td>
                              <td style={{ fontSize: '12.5px', color: '#64748b' }}>{new Date(s.createdAt).toLocaleString()}</td>
                              <td>{renderSaleActionButtons(s)}</td>
                            </tr>
                          ))}
                          {filteredReportSales.length === 0 && (
                            <tr>
                              <td colSpan="10" style={{ textAlign: 'center', padding: '36px 16px', color: '#64748b' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                                  <Search size={26} style={{ color: '#94a3b8' }} />
                                  <div style={{ fontWeight: 700, fontSize: '14px' }}>
                                    {reportSearch
                                      ? (isEn ? `No sales found matching "${reportSearch}"` : `Wax iib ah lagama helin raadinta "${reportSearch}".`)
                                      : (isEn ? 'No sales records for this period.' : 'Wax iib ah ma jiro muddadan.')}
                                  </div>
                                  {reportSearch && (
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-secondary"
                                      onClick={() => setReportSearch('')}
                                      style={{ marginTop: '4px' }}
                                    >
                                      {isEn ? 'Clear search' : 'Nadiifi raadinta'}
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Sub-tab 3: Stock Valuation & Inventory Report */}
                {reportSubTab === 'inventory' && (() => {
                  const totalCostVal = filteredReportInventory.reduce((sum, p) => sum + ((Number(p.costPrice) || 0) * (Number(p.stockQuantity) || 0)), 0);
                  const totalRetailVal = filteredReportInventory.reduce((sum, p) => sum + ((Number(p.sellingPrice) || 0) * (Number(p.stockQuantity) || 0)), 0);
                  const potentialProfit = totalRetailVal - totalCostVal;
                  const lowStockCount = filteredReportInventory.filter((p) => (Number(p.stockQuantity) || 0) <= (Number(p.alertQuantity) || 5)).length;

                  return (
                    <div className="card">
                      <div className="stats-grid report-kpi-grid" style={{ marginBottom: '20px' }}>
                        <div className="stat-card blue">
                          <div className="stat-icon blue">
                            <Package size={24} />
                          </div>
                          <div>
                            <div className="stat-value">{filteredReportInventory.length}</div>
                            <div className="stat-label">Noocyada Alaabta Stock-ga</div>
                          </div>
                        </div>

                        <div className="stat-card amber">
                          <div className="stat-icon amber">
                            <Coins size={24} />
                          </div>
                          <div>
                            <div className="stat-value">${totalCostVal.toFixed(2)}</div>
                            <div className="stat-label">Qiimaha Soo-iibka (Stock Cost)</div>
                          </div>
                        </div>

                        <div className="stat-card green">
                          <div className="stat-icon green">
                            <TrendingUp size={24} />
                          </div>
                          <div>
                            <div className="stat-value">${totalRetailVal.toFixed(2)}</div>
                            <div className="stat-label">Qiimaha Iibka (Retail Valuation)</div>
                          </div>
                        </div>

                        <div className="stat-card rose">
                          <div className="stat-icon rose">
                            <AlertTriangle size={24} />
                          </div>
                          <div>
                            <div className="stat-value">{lowStockCount}</div>
                            <div className="stat-label">Alaabta Gabaabiga ah (Digniin)</div>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                        <h3 className="card-title" style={{ fontSize: '17px', margin: 0 }}>
                          Warbixinta &amp; Qiimaynta Stock-ga ({filteredReportInventory.length})
                        </h3>
                        <span style={{ fontSize: '13px', color: '#059669', fontWeight: 800, background: '#ecfdf5', padding: '6px 12px', borderRadius: '8px', border: '1px solid #a7f3d0' }}>
                          Faa&apos;iidada Laga Filayo: +${potentialProfit.toFixed(2)}
                        </span>
                      </div>

                      <div className="table-wrapper">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Alaabta</th>
                              <th>Qaybta</th>
                              <th>Nooca/Subtype</th>
                              <th>Stock-ga Yaalla</th>
                              <th>Halbeegga</th>
                              <th>Soo-iib ($)</th>
                              <th>Iibka ($)</th>
                              <th>Qiimaha Guud (Cost)</th>
                              <th>Qiimaha Guud (Retail)</th>
                              <th>Xaaladda Stock</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredReportInventory.map((p) => {
                              const qty = Number(p.stockQuantity) || 0;
                              const cost = Number(p.costPrice) || 0;
                              const sell = Number(p.sellingPrice) || 0;
                              const totalCost = qty * cost;
                              const totalRetail = qty * sell;
                              const isLow = qty <= (Number(p.alertQuantity) || 5);
                              const isOut = qty <= 0;

                              return (
                                <tr key={p._id}>
                                  <td style={{ fontWeight: 800, color: '#0f172a' }}>{p.name}</td>
                                  <td>{p.category || 'Guud'}</td>
                                  <td>{p.materialType || p.variantName || '—'}</td>
                                  <td style={{ fontWeight: 800, color: isOut ? '#dc2626' : isLow ? '#b45309' : '#1e40af' }}>
                                    {qty}
                                  </td>
                                  <td>{p.stockUnit || p.unit || 'Xabbo'}</td>
                                  <td style={{ color: '#64748b' }}>${cost.toFixed(2)}</td>
                                  <td style={{ fontWeight: 700, color: '#0f172a' }}>${sell.toFixed(2)}</td>
                                  <td style={{ fontWeight: 700, color: '#b45309' }}>${totalCost.toFixed(2)}</td>
                                  <td style={{ fontWeight: 800, color: '#059669' }}>${totalRetail.toFixed(2)}</td>
                                  <td>
                                    {isOut ? (
                                      <span className="badge badge-red">Dhammaaday</span>
                                    ) : isLow ? (
                                      <span className="badge badge-yellow">Gabaabsan</span>
                                    ) : (
                                      <span className="badge badge-green">Diyaar ah</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                            {filteredReportInventory.length === 0 && (
                              <tr>
                                <td colSpan="10" style={{ textAlign: 'center', padding: '36px 16px', color: '#64748b' }}>
                                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                                    <Search size={26} style={{ color: '#94a3b8' }} />
                                    <div style={{ fontWeight: 700, fontSize: '14px' }}>
                                      {reportSearch
                                        ? (isEn ? `No stock items found matching "${reportSearch}"` : `Wax alaab ah lagama helin raadinta "${reportSearch}".`)
                                        : (isEn ? 'No products in inventory.' : 'Wax alaab ah ma jirto.')}
                                    </div>
                                    {reportSearch && (
                                      <button
                                        type="button"
                                        className="btn btn-sm btn-secondary"
                                        onClick={() => setReportSearch('')}
                                        style={{ marginTop: '4px' }}
                                      >
                                        {isEn ? 'Clear search' : 'Nadiifi raadinta'}
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>

                      {/* Restock Batches vs Sales Summary for the Selected Period */}
                      <div style={{ marginTop: '28px', paddingTop: '20px', borderTop: '1px solid #e2e8f0' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                          <div>
                            <h3 className="card-title" style={{ fontSize: '16px', margin: 0 }}>
                              📦 Soo-gelinta (Restock) &amp; Iibka Alaabta ee Muddadan
                            </h3>
                            <p style={{ margin: '3px 0 0', fontSize: '12.5px', color: '#64748b' }}>
                              Waxay ku tusaysaa alaab kasta inta jeer ee la keenay, xogta mar kasta, iyo inta ka soo gashay iibkeeda muddada aad dooratay.
                            </p>
                          </div>
                        </div>
                        <div className="table-wrapper">
                          <table className="data-table">
                            <thead>
                              <tr>
                                <th>Alaabta</th>
                                <th>Inta Jeer La Keenay</th>
                                <th>Mar Kasta &amp; Tirada</th>
                                <th>Wadarta La Keenay</th>
                                <th>Lacagta Soo-iibka</th>
                                <th>Tirada La Gaday</th>
                                <th>Dakhliga Iibka ($)</th>
                                <th>Faa&apos;iidada ($)</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(detailedReport?.restockSummary || [])
                                .filter((item) => !reportSearch || `${item.productName} ${item.category}`.toLowerCase().includes(reportSearch.toLowerCase()))
                                .map((item) => (
                                  <tr key={item.productId}>
                                    <td style={{ fontWeight: 700, color: '#0f172a' }}>
                                      <div>{item.productName}</div>
                                      <div style={{ fontSize: '11px', color: '#64748b' }}>{item.category} • Hadda yaalla: {item.currentStock} {item.stockUnit}</div>
                                    </td>
                                    <td>
                                      <span className={`badge ${item.restockCount > 0 ? 'badge-blue' : 'badge-slate'}`}>
                                        {item.restockCount} jeer
                                      </span>
                                    </td>
                                    <td style={{ fontSize: '12px', maxWidth: '240px' }}>
                                      {item.batches && item.batches.length > 0 ? (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                          {item.batches.map((b, bIdx) => (
                                            <div key={b._id || bIdx} style={{ background: '#f8fafc', padding: '2px 6px', borderRadius: '4px', border: '1px solid #e2e8f0' }}>
                                              <strong>{bIdx + 1})</strong> {new Date(b.date).toLocaleDateString()} — <span style={{ color: '#059669', fontWeight: 700 }}>+{b.receivedQuantity} {b.purchaseUnit || item.stockUnit}</span> (${Number(b.totalCost || 0).toFixed(2)})
                                            </div>
                                          ))}
                                        </div>
                                      ) : (
                                        <span style={{ color: '#94a3b8' }}>-</span>
                                      )}
                                    </td>
                                    <td style={{ fontWeight: 700, color: '#059669' }}>
                                      {item.totalRestockedQty > 0 ? `+${item.totalRestockedQty} ${item.stockUnit}` : '-'}
                                    </td>
                                    <td style={{ fontWeight: 700 }}>
                                      ${Number(item.totalRestockCost || 0).toFixed(2)}
                                    </td>
                                    <td style={{ fontWeight: 700, color: '#1e40af' }}>
                                      {item.soldQty > 0 ? `${item.soldQty} ${item.stockUnit}` : '0'}
                                    </td>
                                    <td style={{ fontWeight: 800, color: '#0f172a' }}>
                                      ${Number(item.revenue || 0).toFixed(2)}
                                    </td>
                                    <td style={{ fontWeight: 800, color: Number(item.grossProfit || 0) >= 0 ? '#059669' : '#dc2626' }}>
                                      ${Number(item.grossProfit || 0).toFixed(2)}
                                    </td>
                                  </tr>
                                ))}
                              {(detailedReport?.restockSummary || []).length === 0 && (
                                <tr>
                                  <td colSpan="8" style={{ textAlign: 'center', padding: '24px', color: '#64748b' }}>
                                    Weli lama diiwaangelin soo-gelin (Restock) ama iib muddadan gudaheeda.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Sub-tab 4: Debts Module Report */}
                {reportSubTab === 'debts' && (() => {
                  const activeDebts = filteredReportDebts.filter((d) => d.status !== 'cleared');
                  const totalOutstanding = activeDebts.reduce((sum, d) => sum + (Number(d.remainingAmount ?? d.balance ?? d.amount) || 0), 0);
                  const totalCleared = filteredReportDebts.filter((d) => d.status === 'cleared').reduce((sum, d) => sum + (Number(d.originalAmount ?? d.amount) || 0), 0);

                  return (
                    <div className="card">
                      <div className="stats-grid report-kpi-grid" style={{ marginBottom: '20px' }}>
                        <div className="stat-card rose">
                          <div className="stat-icon rose">
                            <CreditCard size={24} />
                          </div>
                          <div>
                            <div className="stat-value">${totalOutstanding.toFixed(2)}</div>
                            <div className="stat-label">Wadarta Deymaha Maqan</div>
                          </div>
                        </div>

                        <div className="stat-card amber">
                          <div className="stat-icon amber">
                            <Users size={24} />
                          </div>
                          <div>
                            <div className="stat-value">{activeDebts.length}</div>
                            <div className="stat-label">Macaamiisha Lagu Leeyahay</div>
                          </div>
                        </div>

                        <div className="stat-card green">
                          <div className="stat-icon green">
                            <CheckCircle2 size={24} />
                          </div>
                          <div>
                            <div className="stat-value">${totalCleared.toFixed(2)}</div>
                            <div className="stat-label">Deymaha La Soo Xereeyey</div>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                        <h3 className="card-title" style={{ fontSize: '17px', margin: 0 }}>
                          Warbixinta Deymaha Macaamiisha ({filteredReportDebts.length})
                        </h3>
                        {reportSearch && (
                          <span style={{ fontSize: '12px', color: '#2563eb', fontWeight: 700 }}>
                            Shaandhaynta: &ldquo;{reportSearch}&rdquo;
                          </span>
                        )}
                      </div>

                      <div className="table-wrapper">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Macmiilka</th>
                              <th>Taleefanka</th>
                              <th>Sababta / Dalabka</th>
                              <th>Deynta Asalka ah</th>
                              <th>Lacagta La Bixiyey</th>
                              <th>Haraaga Dhabta ah</th>
                              <th>Taariikhda Ballanta</th>
                              <th>Xaaladda</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredReportDebts.map((d) => {
                              const orig = Number(d.originalAmount ?? d.amount) || 0;
                              const rem = Number(d.remainingAmount ?? d.balance ?? d.amount) || 0;
                              const paid = Math.max(0, orig - rem);
                              const isOverdue = d.dueDate && new Date(d.dueDate) < new Date() && rem > 0;

                              return (
                                <tr key={d._id}>
                                  <td style={{ fontWeight: 800, color: '#0f172a' }}>{d.customerName || d.partyName}</td>
                                  <td style={{ fontSize: '12.5px', color: '#64748b' }}>{d.customerPhone || d.partyPhone || '—'}</td>
                                  <td>{d.title || d.notes || (d.invoiceNumber ? `Invoice #${d.invoiceNumber}` : 'Deyn Iib ah')}</td>
                                  <td style={{ fontWeight: 700 }}>${orig.toFixed(2)}</td>
                                  <td style={{ color: '#059669', fontWeight: 700 }}>${paid.toFixed(2)}</td>
                                  <td style={{ fontWeight: 800, color: rem > 0 ? '#dc2626' : '#059669' }}>
                                    ${rem.toFixed(2)}
                                  </td>
                                  <td style={{ fontSize: '12.5px', color: isOverdue ? '#dc2626' : '#64748b', fontWeight: isOverdue ? 700 : 400 }}>
                                    {d.dueDate ? new Date(d.dueDate).toLocaleDateString() : '—'}
                                    {isOverdue && ' (Waa la dhaafay)'}
                                  </td>
                                  <td>
                                    {d.status === 'cleared' ? (
                                      <span className="badge badge-green">Waa Bixiyey</span>
                                    ) : isOverdue ? (
                                      <span className="badge badge-red">Dib u dhacay</span>
                                    ) : (
                                      <span className="badge badge-yellow">Weli Maqan</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                            {filteredReportDebts.length === 0 && (
                              <tr>
                                <td colSpan="8" style={{ textAlign: 'center', padding: '36px 16px', color: '#64748b' }}>
                                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                                    <Search size={26} style={{ color: '#94a3b8' }} />
                                    <div style={{ fontWeight: 700, fontSize: '14px' }}>
                                      {reportSearch
                                        ? (isEn ? `No debts found matching "${reportSearch}"` : `Wax deyn ah lagama helin raadinta "${reportSearch}".`)
                                        : (isEn ? 'No debt records found.' : 'Wax deyn ah ma jirto.')}
                                    </div>
                                    {reportSearch && (
                                      <button
                                        type="button"
                                        className="btn btn-sm btn-secondary"
                                        onClick={() => setReportSearch('')}
                                        style={{ marginTop: '4px' }}
                                      >
                                        {isEn ? 'Clear search' : 'Nadiifi raadinta'}
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })()}

                {/* Sub-tab 5: Expenses Module Report */}
                {reportSubTab === 'expenses' && (() => {
                  const totalExp = filteredReportExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

                  return (
                    <div className="card">
                      <div className="stats-grid report-kpi-grid" style={{ marginBottom: '20px' }}>
                        <div className="stat-card rose">
                          <div className="stat-icon rose">
                            <TrendingDown size={24} />
                          </div>
                          <div>
                            <div className="stat-value">${totalExp.toFixed(2)}</div>
                            <div className="stat-label">Wadarta Kharashaadka Baxay</div>
                          </div>
                        </div>

                        <div className="stat-card blue">
                          <div className="stat-icon blue">
                            <Receipt size={24} />
                          </div>
                          <div>
                            <div className="stat-value">{filteredReportExpenses.length}</div>
                            <div className="stat-label">Tirada Kharashaadka La Diiwaangeliyey</div>
                          </div>
                        </div>

                        <div className="stat-card amber">
                          <div className="stat-icon amber">
                            <PieChart size={24} />
                          </div>
                          <div>
                            <div className="stat-value">
                              {Object.keys(detailedReport.expenseCategories || {}).length}
                            </div>
                            <div className="stat-label">Qaybaha Kharashyada</div>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                        <h3 className="card-title" style={{ fontSize: '17px', margin: 0 }}>
                          Warbixinta Kharashaadka Hawlgalka ({filteredReportExpenses.length})
                        </h3>
                        {reportSearch && (
                          <span style={{ fontSize: '12px', color: '#2563eb', fontWeight: 700 }}>
                            Shaandhaynta: &ldquo;{reportSearch}&rdquo;
                          </span>
                        )}
                      </div>

                      <div className="table-wrapper">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>#</th>
                              <th>Sababta / Cinwaanka</th>
                              <th>Qaybta (Category)</th>
                              <th>Qaddarka ($)</th>
                              <th>Qofka Qoray</th>
                              <th>Faahfaahin / Notes</th>
                              <th>Taariikhda</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredReportExpenses.map((e, idx) => (
                              <tr key={e._id}>
                                <td>{idx + 1}</td>
                                <td style={{ fontWeight: 800, color: '#0f172a' }}>{e.title}</td>
                                <td>
                                  <span className="badge badge-blue">{e.category}</span>
                                </td>
                                <td style={{ fontWeight: 800, color: '#dc2626' }}>${Number(e.amount || 0).toFixed(2)}</td>
                                <td>{e.recordedByName || 'Admin'}</td>
                                <td style={{ fontSize: '12px', color: '#64748b' }}>{e.description || e.notes || '—'}</td>
                                <td style={{ fontSize: '12.5px', color: '#64748b' }}>
                                  {new Date(e.expenseDate || e.createdAt).toLocaleDateString()}
                                </td>
                              </tr>
                            ))}
                            {filteredReportExpenses.length === 0 && (
                              <tr>
                                <td colSpan="7" style={{ textAlign: 'center', padding: '36px 16px', color: '#64748b' }}>
                                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                                    <Search size={26} style={{ color: '#94a3b8' }} />
                                    <div style={{ fontWeight: 700, fontSize: '14px' }}>
                                      {reportSearch
                                        ? (isEn ? `No expenses found matching "${reportSearch}"` : `Wax kharash ah lagama helin raadinta "${reportSearch}".`)
                                        : (isEn ? 'No expense records found.' : 'Wax kharash ah ma jiro.')}
                                    </div>
                                    {reportSearch && (
                                      <button
                                        type="button"
                                        className="btn btn-sm btn-secondary"
                                        onClick={() => setReportSearch('')}
                                        style={{ marginTop: '4px' }}
                                      >
                                        {isEn ? 'Clear search' : 'Nadiifi raadinta'}
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })()}

                {/* Sub-tab 6: Customers Module Report */}
                {reportSubTab === 'customers' && (() => {
                  return (
                    <div className="card">
                      <div className="stats-grid report-kpi-grid" style={{ marginBottom: '20px' }}>
                        <div className="stat-card blue">
                          <div className="stat-icon blue">
                            <Users size={24} />
                          </div>
                          <div>
                            <div className="stat-value">{filteredReportCustomers.length}</div>
                            <div className="stat-label">Macaamiisha Diiwaangashan</div>
                          </div>
                        </div>

                        <div className="stat-card green">
                          <div className="stat-icon green">
                            <ShoppingCart size={24} />
                          </div>
                          <div>
                            <div className="stat-value">
                              ${filteredReportCustomers.reduce((sum, c) => sum + (Number(c.totalSpent) || 0), 0).toFixed(2)}
                            </div>
                            <div className="stat-label">Wadarta Iibsiga Macaamiisha</div>
                          </div>
                        </div>

                        <div className="stat-card rose">
                          <div className="stat-icon rose">
                            <CreditCard size={24} />
                          </div>
                          <div>
                            <div className="stat-value">
                              ${filteredReportCustomers.reduce((sum, c) => sum + (Number(c.outstandingDebt) || 0), 0).toFixed(2)}
                            </div>
                            <div className="stat-label">Deynta Macaamiisha Ku Taagan</div>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                        <h3 className="card-title" style={{ fontSize: '17px', margin: 0 }}>
                          Warbixinta &amp; Darajada Macaamiisha ({filteredReportCustomers.length})
                        </h3>
                        {reportSearch && (
                          <span style={{ fontSize: '12px', color: '#2563eb', fontWeight: 700 }}>
                            Shaandhaynta: &ldquo;{reportSearch}&rdquo;
                          </span>
                        )}
                      </div>

                      <div className="table-wrapper">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>#</th>
                              <th>Macmiilka</th>
                              <th>Taleefanka</th>
                              <th>Cinwaanka / Deegaanka</th>
                              <th>Tirada Dalabaadka</th>
                              <th>Wadarta Iibsiga ($)</th>
                              <th>Deynta Hadda Ku Taagan ($)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredReportCustomers
                              .slice()
                              .sort((a, b) => (Number(b.totalSpent) || 0) - (Number(a.totalSpent) || 0))
                              .map((c, idx) => (
                                <tr key={c._id || idx}>
                                  <td>{idx + 1}</td>
                                  <td style={{ fontWeight: 800, color: '#0f172a' }}>{c.name}</td>
                                  <td style={{ fontSize: '12.5px', color: '#64748b' }}>{c.phone || '—'}</td>
                                  <td style={{ fontSize: '12.5px', color: '#64748b' }}>{c.address || '—'}</td>
                                  <td style={{ fontWeight: 700 }}>{c.ordersCount || c.totalOrders || 0}</td>
                                  <td style={{ fontWeight: 800, color: '#1e40af' }}>
                                    ${Number(c.totalSpent || 0).toFixed(2)}
                                  </td>
                                  <td style={{ fontWeight: 800, color: Number(c.outstandingDebt || 0) > 0 ? '#dc2626' : '#059669' }}>
                                    ${Number(c.outstandingDebt || 0).toFixed(2)}
                                  </td>
                                </tr>
                              ))}
                            {filteredReportCustomers.length === 0 && (
                              <tr>
                                <td colSpan="7" style={{ textAlign: 'center', padding: '36px 16px', color: '#64748b' }}>
                                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                                    <Search size={26} style={{ color: '#94a3b8' }} />
                                    <div style={{ fontWeight: 700, fontSize: '14px' }}>
                                      {reportSearch
                                        ? (isEn ? `No customers found matching "${reportSearch}"` : `Wax macmiil ah lagama helin raadinta "${reportSearch}".`)
                                        : (isEn ? 'No customer records found.' : 'Wax macmiil ah ma jiro.')}
                                    </div>
                                    {reportSearch && (
                                      <button
                                        type="button"
                                        className="btn btn-sm btn-secondary"
                                        onClick={() => setReportSearch('')}
                                        style={{ marginTop: '4px' }}
                                      >
                                        {isEn ? 'Clear search' : 'Nadiifi raadinta'}
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })()}
              </>
            ) : (
              <div className="card" style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
                <p style={{ margin: 0, fontSize: '14px', fontWeight: 600 }}>Ma jirto xog warbixin ah oo hadda diyaar ah.</p>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ marginTop: '14px' }}
                  onClick={() => loadDetailedReport(reportPeriod)}
                >
                  Dib u soo deji
                </button>
              </div>
            )}
          </div>
        )}

        {/* 8. SHAQAALAHA QANDALKA (USER REQUIREMENT #4) */}
        {currentTab === 'staff' && user.role === 'qandal_admin' && (
          <div>
            <div className="card-header">
              <div>
                <h1 className="card-title">Staff / Shaqaale: {qandal?.name}</h1>
                <p className="card-subtitle">
                  Qandal Admin ahaan, waxaad awood u leedahay inaad shaqaale u abuurto qandalkaaga oo keliya
                </p>
              </div>

              <button
                id="btn-open-add-staff"
                className="btn btn-primary"
                onClick={() => setShowAddStaff(true)}
              >
                <Plus size={18} />
                <span>New Staff / Shaqaale Cusub</span>
              </button>
            </div>

            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Magaca Buuxa</th>
                    <th>Username</th>
                    <th>Doorka</th>
                    <th>Taleefanka</th>
                    <th>Awoodaha Menu-yada (Permissions)</th>
                    <th>Xaaladda</th>
                    <th style={{ textAlign: 'right' }}>Ficilada (Actions)</th>
                  </tr>
                </thead>
                <tbody>
                  {staffList.map((s, idx) => (
                    <tr key={s._id}>
                      <td style={{ fontWeight: 600, color: '#94a3b8' }}>{idx + 1}</td>
                      <td style={{ fontWeight: 800, color: '#0f172a' }}>{s.fullName}</td>
                      <td>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px' }}>
                          @{s.username}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${s.role === 'qandal_admin' ? 'badge-blue' : 'badge-active'}`}>
                          {s.role === 'qandal_admin' ? 'Qandal Admin' : 'Shaqaale'}
                        </span>
                      </td>
                      <td>{s.phone || '-'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                          {(s.permissions || []).map((perm) => {
                            const found = FUNCTIONAL_PERMISSIONS.find((p) => p.key === perm) ||
                              FUNCTIONAL_PERMISSIONS.find((p) => perm.startsWith(p.key));
                            const label = found ? found.label.split('/')[0].trim() : perm;
                            return (
                              <span key={perm} className="badge badge-blue" style={{ fontSize: '10.5px' }}>
                                {label}
                              </span>
                            );
                          })}
                          {(!s.permissions || s.permissions.length === 0) && (
                            <span style={{ fontSize: '11px', color: '#94a3b8', fontStyle: 'italic' }}>
                              Awood ma leh
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${s.status === 'active' ? 'badge-active' : 'badge-warning'}`}>
                          {s.status === 'active' ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ padding: '4px 10px', fontSize: '11.5px', gap: '4px', height: 'auto' }}
                            onClick={() => handleOpenEditStaff(s)}
                            title="Wax ka beddel awoodaha iyo xogta shaqaalaha"
                          >
                            <Edit size={13} color="var(--primary)" />
                            <span>Beddel</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{
                              padding: '4px 8px',
                              fontSize: '11.5px',
                              gap: '4px',
                              height: 'auto',
                              color: s.status === 'active' ? '#dc2626' : '#059669',
                              borderColor: s.status === 'active' ? '#fecaca' : '#a7f3d0',
                            }}
                            onClick={() => handleToggleStaffStatus(s)}
                            title={s.status === 'active' ? 'Xannib shaqaalaha' : 'Dib u hawlgeli'}
                          >
                            <Power size={13} />
                            <span>{s.status === 'active' ? 'Xannib' : 'Hawlgeli'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {staffList.length === 0 && (
                    <tr>
                      <td colSpan="8" style={{ textAlign: 'center', padding: '32px', color: '#94a3b8' }}>
                        Shaqaale weli lama diiwaangelin. Guji "+ New Staff / Shaqaale Cusub" si aad u abuurto.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 9. SETTINGS / HABAYN (IN-PAGE MENU) */}
        {currentTab === 'settings' && (
          <SettingsView user={user} qandal={qandal} onUserUpdated={onUserUpdated} />
        )}
      </main>

      <footer className="dashboard-footer">
        <span>&copy; 2026 {qandal?.name || 'Cawiye'} Management Platform. All rights reserved.</span>
        <span>Powered by Multitenant Platform SaaS</span>
      </footer>
    </div>

      {/* MODAL: ADD PRODUCT */}
      {showAddProduct && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-header">
              <h2 className="modal-title">+ Ku dar Alaab Cusub</h2>
              <button className="modal-close" onClick={() => setShowAddProduct(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddProductSubmit}>
              <div style={{ padding: '10px 12px', marginBottom: '12px', border: '1px solid #dbeafe', borderRadius: '10px', background: '#f8fbff' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginBottom: '6px' }}>
                  <div style={{ fontWeight: 800, color: '#1e40af', fontSize: '12.5px' }}>Qaybta (Category):</div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddProduct(false);
                      setCurrentTab('inventory');
                      setInventorySubTab('subtypes');
                    }}
                    style={{
                      background: '#ffffff',
                      border: '1px solid #bfdbfe',
                      borderRadius: '6px',
                      padding: '3px 8px',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: '#1d4ed8',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    ⚙️ Noocyada
                  </button>
                </div>
                <select
                  className="form-select"
                  value={newProduct.category}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    const baseForm = makeProductForm(nextCat, categoryDefaultUnit(nextCat, unitsList, 'Xabbo'));
                    setNewProduct({
                      ...baseForm,
                      name: newProduct.name || '',
                    });
                  }}
                  required
                  style={{ height: '38px', borderRadius: '8px', fontSize: '13px', fontWeight: 600 }}
                >
                  <option value="">Dooro category...</option>
                  {categoriesList.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                </select>
              </div>
              {newProduct.category ? (
                <ProductRegistrationFields
                  product={newProduct}
                  onChange={setNewProduct}
                  unitsList={unitsList}
                  categoryConfigs={categoryConfigs}
                />
              ) : (
                <p style={{ color: '#64748b', fontSize: '13px' }}>Marka hore dooro qaybta alaabta.</p>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddProduct(false)} disabled={isSubmittingProduct}>
                  Ka noqo
                </button>
                <button id="btn-submit-add-product" type="submit" className="btn btn-primary" disabled={isSubmittingProduct}>
                  {isSubmittingProduct ? 'Waa la kaydinayaa...' : 'Kaydi Alaabta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REPAY DEBT */}
      {payingDebt && (() => {
        const orig = Number(payingDebt.originalAmount) || 0;
        const rem = Number(payingDebt.remainingAmount) || 0;
        const alreadyPaid = Math.max(0, orig - rem);
        const payVal = Math.max(0, Math.min(rem, Number(repayAmount) || 0));
        const newRem = Math.max(0, rem - payVal);
        const halfVal = Number((rem / 2).toFixed(2));

        return (
          <div className="modal-overlay">
            <div className="modal-card">
              <div className="modal-header">
                <h2 className="modal-title">Deyn Bixin</h2>
                <button className="modal-close" onClick={() => setPayingDebt(null)}>
                  <X size={20} />
                </button>
              </div>

              <div
                style={{
                  background: 'linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%)',
                  padding: '14px 16px',
                  borderRadius: '12px',
                  border: '1px solid #bfdbfe',
                  marginBottom: '18px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ fontWeight: 800, color: '#1e40af', fontSize: '15.5px' }}>
                    {payingDebt.partyName}
                  </div>
                  <span className={`debt-type-pill ${payingDebt.type === 'customer_debt' ? 'customer' : 'supplier'}`}>
                    {payingDebt.type === 'customer_debt' ? '👤 Macmiil' : '🏢 Shirkad'}
                  </span>
                </div>
                <div style={{ color: '#475569', fontSize: '13px', marginTop: '4px' }}>
                  Sababta: <strong>{payingDebt.title}</strong>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                    gap: '8px',
                    marginTop: '12px',
                    paddingTop: '10px',
                    borderTop: '1px solid #dbeafe',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>Deynta Guud</div>
                    <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>${orig.toFixed(2)}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>Hore Loo Bixiyey</div>
                    <div style={{ fontSize: '14px', fontWeight: 800, color: '#059669' }}>${alreadyPaid.toFixed(2)}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>Hadda Hadhay</div>
                    <div style={{ fontSize: '15px', fontWeight: 800, color: '#dc2626' }}>${rem.toFixed(2)}</div>
                  </div>
                </div>
              </div>

              <form onSubmit={handleRepayDebtSubmit}>
                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                    <label className="form-label" style={{ marginBottom: 0 }}>Qaddarka Lacagta la Bixinayo ($) *</label>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="debt-quick-pill"
                        onClick={() => setRepayAmount(rem.toFixed(2))}
                      >
                        Bixi Dhammaan (${rem.toFixed(2)})
                      </button>
                      {rem > 0.02 && (
                        <button
                          type="button"
                          className="debt-quick-pill"
                          onClick={() => setRepayAmount(halfVal.toFixed(2))}
                        >
                          Bixi Nus (${halfVal.toFixed(2)})
                        </button>
                      )}
                    </div>
                  </div>

                  <input
                    id="input-repay-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={payingDebt.remainingAmount}
                    className="form-input"
                    value={repayAmount}
                    onChange={(e) => setRepayAmount(e.target.value)}
                    required
                  />

                  <div
                    style={{
                      marginTop: '8px',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      background: newRem <= 0.009 ? '#ecfdf5' : '#fffbeb',
                      color: newRem <= 0.009 ? '#047857' : '#b45309',
                      border: `1px solid ${newRem <= 0.009 ? '#a7f3d0' : '#fde68a'}`,
                    }}
                  >
                    {newRem <= 0.009
                      ? '✅ Deyntan si buuxda ayaa loo xallinayaa bixintan kadib ($0.00 hadhay).'
                      : `Baaqiga cusub ee hadhaya bixintan kadib: $${newRem.toFixed(2)}`}
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Faahfaahin / Habka Bixinta</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Tusaale: Kaash, Zaad, ama EVC Plus"
                    value={repayNote}
                    onChange={(e) => setRepayNote(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setPayingDebt(null)}>
                    Ka Noqo
                  </button>
                  <button id="btn-submit-debt-repay" type="submit" className="btn btn-primary">
                    Xaqiiji Bixinta
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* MODAL: CREATE NEW DEBT */}
      {showCreateDebt && (
        <div className="modal-overlay">
          <div className="modal-card" style={{ maxWidth: '540px' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '10px',
                    background: '#eff6ff',
                    border: '1px solid #bfdbfe',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#2563eb',
                  }}
                >
                  <CreditCard size={20} />
                </div>
                <div>
                  <h2 className="modal-title" style={{ fontSize: '18px' }}>
                    Deyn Cusub Diiwaangeli
                  </h2>
                  <p style={{ fontSize: '12px', color: '#64748b', margin: 0 }}>
                    Diiwaangeli deyn macmiil lagu leeyahay ama shirkad kugu leedahay
                  </p>
                </div>
              </div>
              <button className="modal-close" onClick={() => setShowCreateDebt(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateDebtSubmit}>
              {/* Debt Type Cards */}
              <div className="form-group">
                <label className="form-label">Nooca Deynta *</label>
                <div className="debt-type-card-grid">
                  <button
                    type="button"
                    className={`debt-type-choice-card ${newDebt.type === 'customer_debt' ? 'active customer' : ''}`}
                    onClick={() =>
                      setNewDebt({
                        ...newDebt,
                        type: 'customer_debt',
                        customerId: '',
                        supplierId: '',
                      })
                    }
                  >
                    <div className="debt-type-choice-title">👤 Deyn Macmiil</div>
                    <div className="debt-type-choice-desc">Macmiil alaab ama lacag deyn ku qaatay</div>
                  </button>
                  <button
                    type="button"
                    className={`debt-type-choice-card ${newDebt.type === 'supplier_payable' ? 'active supplier' : ''}`}
                    onClick={() =>
                      setNewDebt({
                        ...newDebt,
                        type: 'supplier_payable',
                        customerId: '',
                        supplierId: '',
                      })
                    }
                  >
                    <div className="debt-type-choice-title">🏢 Deyn Shirkad (Supplier)</div>
                    <div className="debt-type-choice-desc">Shirkad alaab laga soo qaatay oo lacag nagu leh</div>
                  </button>
                </div>
              </div>

              {/* Quick Select existing partner */}
              <div className="form-group">
                <label className="form-label">
                  {newDebt.type === 'customer_debt'
                    ? 'Ka xulo macaamiisha diiwaangashan (Ikhtiyaari)'
                    : 'Ka xulo shirkadaha diiwaangashan (Ikhtiyaari)'}
                </label>
                <select
                  className="form-input"
                  value={newDebt.type === 'customer_debt' ? newDebt.customerId : newDebt.supplierId}
                  onChange={(e) => {
                    const selectedId = e.target.value;
                    if (!selectedId) {
                      setNewDebt({
                        ...newDebt,
                        customerId: '',
                        supplierId: '',
                        partyName: '',
                        partyPhone: '',
                      });
                      return;
                    }
                    if (newDebt.type === 'customer_debt') {
                      const c = customers.find((cust) => cust._id === selectedId);
                      if (c) {
                        setNewDebt({
                          ...newDebt,
                          customerId: c._id,
                          partyName: c.name,
                          partyPhone: c.phone || '',
                        });
                      }
                    } else {
                      const s = suppliers.find((sup) => sup._id === selectedId);
                      if (s) {
                        setNewDebt({
                          ...newDebt,
                          supplierId: s._id,
                          partyName: s.name,
                          partyPhone: s.phone || '',
                        });
                      }
                    }
                  }}
                >
                  <option value="">-- Qof ama shirkad cusub gacanta ku qor --</option>
                  {newDebt.type === 'customer_debt'
                    ? customers.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.name} {c.phone ? `(${c.phone})` : ''} - Deynta Hada: ${c.currentDebt?.toFixed(2) || '0.00'}
                        </option>
                      ))
                    : suppliers.map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.name} {s.phone ? `(${s.phone})` : ''} - Lagu leeyahay: ${s.currentPayable?.toFixed(2) || '0.00'}
                        </option>
                      ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Magaca Qofka / Shirkadda *</label>
                  <input
                    id="input-debt-party-name"
                    type="text"
                    className="form-input"
                    placeholder="Tusaale: Axmed Cali ama Shirkadda Warsame"
                    value={newDebt.partyName}
                    onChange={(e) => setNewDebt({ ...newDebt, partyName: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Taleefanka</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="+252 61..."
                    value={newDebt.partyPhone}
                    onChange={(e) => setNewDebt({ ...newDebt, partyPhone: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Sababta Deynta *</label>
                  <input
                    id="input-debt-title"
                    type="text"
                    className="form-input"
                    placeholder="Tusaale: 20 Kiish Shamiito ah"
                    value={newDebt.title}
                    onChange={(e) => setNewDebt({ ...newDebt, title: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Lacagta Guud ($) *</label>
                  <input
                    id="input-debt-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    className="form-input"
                    placeholder="0.00"
                    value={newDebt.amount}
                    onChange={(e) => setNewDebt({ ...newDebt, amount: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Taariikhda Ballanta Bixinta</label>
                <input
                  type="date"
                  className="form-input"
                  value={newDebt.dueDate}
                  onChange={(e) => setNewDebt({ ...newDebt, dueDate: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Faahfaahin Dheeraad ah</label>
                <textarea
                  className="form-input"
                  rows={2}
                  placeholder="Faahfaahin kooban oo ku saabsan deyntan..."
                  value={newDebt.notes}
                  onChange={(e) => setNewDebt({ ...newDebt, notes: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowCreateDebt(false)}
                >
                  Ka Noqo
                </button>
                <button
                  id="btn-submit-create-debt"
                  type="submit"
                  className="btn btn-primary"
                  style={{ fontWeight: 700 }}
                >
                  Kaydi Deynta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD CUSTOMER */}
      {showAddCustomer && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-header">
              <h2 className="modal-title">+ Diiwaangeli Macmiil Cusub</h2>
              <button className="modal-close" onClick={() => setShowAddCustomer(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddCustomerSubmit}>
              <div className="form-group">
                <label className="form-label">Magaca Macmiilka *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Inj. Maxamed Nuur"
                  value={newCustomer.name}
                  onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Taleefanka</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="+252 61 ..."
                  value={newCustomer.phone}
                  onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Goobta / Cinwaanka</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Hodan, Muqdisho"
                  value={newCustomer.address}
                  onChange={(e) => setNewCustomer({ ...newCustomer, address: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddCustomer(false)}>
                  Ka noqo
                </button>
                <button type="submit" className="btn btn-primary">
                  Kaydi Macmiilka
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD EXPENSE */}
      {showAddExpense && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-header">
              <h2 className="modal-title">+ Diiwaangeli Kharash Cusub</h2>
              <button className="modal-close" onClick={() => setShowAddExpense(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddExpenseSubmit}>
              <div className="form-group">
                <label className="form-label">Sababta Kharashka *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Shidaalka Gaariga, Kirada, Korontada"
                  value={newExpense.title}
                  onChange={(e) => setNewExpense({ ...newExpense, title: e.target.value })}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Qeybta</label>
                  <select
                    className="form-select"
                    value={newExpense.category}
                    onChange={(e) => setNewExpense({ ...newExpense, category: e.target.value })}
                  >
                    <option value="Guud">Guud</option>
                    <option value="Gaadiid">Gaadiid & Shidaal</option>
                    <option value="Kiro">Kiro</option>
                    <option value="Koronto/Biyo">Koronto & Biyo</option>
                    <option value="Mushaar">Mushaar</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Qaddarka ($) *</label>
                  <input
                    type="number"
                    step="0.01"
                    className="form-input"
                    placeholder="0.00"
                    value={newExpense.amount}
                    onChange={(e) => setNewExpense({ ...newExpense, amount: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddExpense(false)}>
                  Ka noqo
                </button>
                <button type="submit" className="btn btn-primary">
                  Kaydi Kharashka
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD STAFF WITH FUNCTION PERMISSIONS */}
      {showAddStaff && (
        <div className="modal-overlay">
          <div className="modal-card" style={{ maxWidth: '620px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="modal-header">
              <h2 className="modal-title">+ Abuur Shaqaale Cusub ({qandal?.name})</h2>
              <button className="modal-close" onClick={() => setShowAddStaff(false)}>
                <X size={20} />
              </button>
            </div>

            <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '16px' }}>
              Qandal Admin ahaan, waxaad awood u leedahay inaad shaqaale u abuurto qandalkaaga oo aad u cayinto menu-yada iyo awoodaha uu nidaamka ku leeyahay.
            </p>

            <form onSubmit={handleAddStaffSubmit}>
              <div className="form-group">
                <label className="form-label">Magaca Buuxa ee Shaqaalaha *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Khadar Xasan"
                  value={newStaff.fullName}
                  onChange={(e) => setNewStaff({ ...newStaff, fullName: e.target.value })}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Username-ka *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="khadar"
                    value={newStaff.username}
                    onChange={(e) => setNewStaff({ ...newStaff, username: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Password-ka * (min 6)</label>
                  <input
                    type="password"
                    className="form-input"
                    placeholder="••••••••"
                    value={newStaff.password}
                    onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Taleefanka</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="+252 61 ..."
                  value={newStaff.phone}
                  onChange={(e) => setNewStaff({ ...newStaff, phone: e.target.value })}
                />
              </div>

              {/* Functional Menu Permissions Section */}
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '14px',
                  padding: '16px',
                  marginTop: '16px',
                  marginBottom: '16px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <div>
                    <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>
                      Awoodaha Menu-yada Shaqada (Menu Permissions) *
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>
                      Cali shaqaalaha qaybaha uu furi karo oo keliya
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '3px 8px', fontSize: '11px', height: 'auto' }}
                      onClick={() =>
                        setNewStaff({
                          ...newStaff,
                          permissions: FUNCTIONAL_PERMISSIONS.map((p) => p.key),
                        })
                      }
                    >
                      Dooro Dhammaan
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '3px 8px', fontSize: '11px', height: 'auto' }}
                      onClick={() => setNewStaff({ ...newStaff, permissions: [] })}
                    >
                      Tirtir
                    </button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  {FUNCTIONAL_PERMISSIONS.map((perm) => {
                    const isChecked = (newStaff.permissions || []).includes(perm.key);
                    return (
                      <label
                        key={perm.key}
                        onClick={() => toggleNewStaffPerm(perm.key)}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '10px',
                          padding: '10px 12px',
                          background: isChecked ? 'var(--primary-light)' : '#ffffff',
                          border: isChecked ? '1.5px solid var(--primary)' : '1px solid #cbd5e1',
                          borderRadius: '10px',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}} // handled by label onClick
                          style={{ marginTop: '3px', cursor: 'pointer', accentColor: 'var(--primary)' }}
                        />
                        <div>
                          <div style={{ fontSize: '12.5px', fontWeight: 800, color: isChecked ? 'var(--primary)' : '#0f172a' }}>
                            {perm.label}
                          </div>
                          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px', lineHeight: 1.3 }}>
                            {perm.desc}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddStaff(false)}>
                  Ka noqo
                </button>
                <button type="submit" className="btn btn-primary">
                  Kaydi Shaqaalaha
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT STAFF PERMISSIONS & INFO */}
      {showEditStaff && editingStaff && (
        <div className="modal-overlay">
          <div className="modal-card" style={{ maxWidth: '620px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="modal-header">
              <h2 className="modal-title">Wax ka beddel Shaqaalaha: {editingStaff.fullName}</h2>
              <button
                className="modal-close"
                onClick={() => {
                  setShowEditStaff(false);
                  setEditingStaff(null);
                }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleUpdateStaffSubmit}>
              <div className="form-group">
                <label className="form-label">Magaca Buuxa *</label>
                <input
                  type="text"
                  className="form-input"
                  value={editingStaff.fullName}
                  onChange={(e) => setEditingStaff({ ...editingStaff, fullName: e.target.value })}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Username (Ma beddeli kartid)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={`@${editingStaff.username}`}
                    disabled
                    style={{ background: '#f1f5f9', cursor: 'not-allowed', color: '#64748b' }}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Taleefanka</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="+252 61 ..."
                    value={editingStaff.phone}
                    onChange={(e) => setEditingStaff({ ...editingStaff, phone: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Password Cusub (Haddii aad rabto inaad bedesho oo keliya)</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="Kaga tag bannaanka haddii aadan beddeleyn"
                  value={editingStaff.password}
                  onChange={(e) => setEditingStaff({ ...editingStaff, password: e.target.value })}
                />
              </div>

              {/* Functional Menu Permissions Section */}
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '14px',
                  padding: '16px',
                  marginTop: '16px',
                  marginBottom: '16px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <div>
                    <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a' }}>
                      Awoodaha Menu-yada Shaqada (Menu Permissions) *
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>
                      Cali ama ka qaad menu-yada uu shaqaalahan furi karo
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '3px 8px', fontSize: '11px', height: 'auto' }}
                      onClick={() =>
                        setEditingStaff({
                          ...editingStaff,
                          permissions: FUNCTIONAL_PERMISSIONS.map((p) => p.key),
                        })
                      }
                    >
                      Dooro Dhammaan
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '3px 8px', fontSize: '11px', height: 'auto' }}
                      onClick={() => setEditingStaff({ ...editingStaff, permissions: [] })}
                    >
                      Tirtir
                    </button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  {FUNCTIONAL_PERMISSIONS.map((perm) => {
                    const isChecked = (editingStaff.permissions || []).includes(perm.key);
                    return (
                      <label
                        key={perm.key}
                        onClick={() => toggleEditingStaffPerm(perm.key)}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '10px',
                          padding: '10px 12px',
                          background: isChecked ? 'var(--primary-light)' : '#ffffff',
                          border: isChecked ? '1.5px solid var(--primary)' : '1px solid #cbd5e1',
                          borderRadius: '10px',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}} // handled by label onClick
                          style={{ marginTop: '3px', cursor: 'pointer', accentColor: 'var(--primary)' }}
                        />
                        <div>
                          <div style={{ fontSize: '12.5px', fontWeight: 800, color: isChecked ? 'var(--primary)' : '#0f172a' }}>
                            {perm.label}
                          </div>
                          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px', lineHeight: 1.3 }}>
                            {perm.desc}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowEditStaff(false);
                    setEditingStaff(null);
                  }}
                >
                  Ka noqo
                </button>
                <button type="submit" className="btn btn-primary">
                  Cusbooneysii Shaqaalaha
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: COMPLETED SALE RECEIPT PREVIEW */}
      {completedSale && (
        <ReceiptModal
          sale={completedSale}
          qandal={qandal}
          user={user}
          onApprovePending={handleApprovePendingSale}
          onCancelSale={handleCancelSale}
          onClose={() => setCompletedSale(null)}
        />
      )}

      {/* MODAL: RECEIVE STOCK */}
      {stockReceivingProduct && (
        <div className="modal-overlay">
          <div className="modal-card" style={{ maxWidth: '460px' }}>
            <div className="modal-header">
              <h2 className="modal-title">+ Soo geli stock</h2>
              <button className="modal-close" type="button" onClick={() => setStockReceivingProduct(null)}><X size={20} /></button>
            </div>
            <p style={{ margin: '0 0 16px', color: '#475569', fontSize: '13px' }}>
              {stockReceivingProduct.name} — hadda: <strong>{stockReceivingProduct.stockQuantity} {stockReceivingProduct.stockUnit || stockReceivingProduct.unit}</strong>
            </p>
            <form onSubmit={handleReceiveStock}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Tirada la keenay</label>
                  <input className="form-input" type="number" min="0.001" step="any" value={stockReceiveForm.quantity} onChange={(e) => setStockReceiveForm({ ...stockReceiveForm, quantity: e.target.value })} placeholder="4" required />
                </div>
                <div className="form-group">
                  <label className="form-label">Nooca baakadka</label>
                  <select className="form-select" value={stockReceiveForm.purchaseUnit} onChange={(e) => setStockReceiveForm({ ...stockReceiveForm, purchaseUnit: e.target.value })}>
                    <option value="">{stockReceivingProduct.stockUnit || stockReceivingProduct.unit}</option>
                    {(stockReceivingProduct.purchaseUnits || []).map((unit) => <option key={unit.name} value={unit.name}>{unit.name} ({unit.toStock} {stockReceivingProduct.stockUnit || stockReceivingProduct.unit})</option>)}
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Qiimaha Guud ee Soo-iibka ($ - ikhtiyaari)</label>
                  <input className="form-input" type="number" min="0" step="0.01" value={stockReceiveForm.totalCost || ''} onChange={(e) => setStockReceiveForm({ ...stockReceiveForm, totalCost: e.target.value })} placeholder="Tusaale: 140.00" />
                </div>
                <div className="form-group">
                  <label className="form-label">Fiiro Gaar ah / Supplier (ikhtiyaari)</label>
                  <input className="form-input" type="text" value={stockReceiveForm.note || ''} onChange={(e) => setStockReceiveForm({ ...stockReceiveForm, note: e.target.value })} placeholder="Tusaale: Shixnadda 2-aad" />
                </div>
              </div>
              <div style={{ padding: '10px 12px', background: '#ecfdf5', color: '#047857', borderRadius: '10px', fontSize: '12px', marginTop: '4px' }}>
                Stock-ga waxaa lagu dari doonaa conversion-ka baakadka aad dooratay.
              </div>
              {['piece_length', 'remaining_ledger'].includes(stockReceivingProduct.stockTracking) && (
                <div className="form-group" style={{ marginTop: '12px' }}>
                  <label className="form-label">Dhererka pieces-ka cusub (ikhtiyaari)</label>
                  <textarea className="form-input" rows="3" value={stockReceiveForm.pieceLengths} onChange={(e) => setStockReceiveForm({ ...stockReceiveForm, pieceLengths: e.target.value })} placeholder="6\n4\n4.5" />
                  <small style={{ color: '#64748b' }}>Sadar kasta waa piece gaar ah; wadartoodu waa inay la mid noqotaa stock-ga la soo gelinayo.</small>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setStockReceivingProduct(null)}>Ka noqo</button>
                <button type="submit" className="btn btn-primary">Soo geli stock-ga</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: RESTOCK HISTORY */}
      {restockHistoryModal && (
        <div className="modal-overlay">
          <div className="modal-card" style={{ maxWidth: '640px' }}>
            <div className="modal-header">
              <div>
                <h2 className="modal-title">📦 Taariikhda Soo-gelinta Alaabta</h2>
                <div style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>
                  {restockHistoryModal.product?.name} — Hadda yaalla: <strong>{restockHistoryModal.product?.currentStock ?? restockHistoryModal.product?.stockQuantity ?? 0} {restockHistoryModal.product?.stockUnit || restockHistoryModal.product?.unit}</strong>
                </div>
              </div>
              <button className="modal-close" type="button" onClick={() => setRestockHistoryModal(null)}><X size={20} /></button>
            </div>

            {restockHistoryModal.loading ? (
              <div style={{ padding: '30px', textAlign: 'center', color: '#64748b' }}>Waa la soo rarayo taariikhda...</div>
            ) : (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '16px' }}>
                  <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '10px', padding: '10px 12px' }}>
                    <div style={{ fontSize: '11px', color: '#1e40af', fontWeight: 700 }}>Inta Jeer La Keenay</div>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: '#1e3a8a' }}>{restockHistoryModal.summary?.restockCount || 0} jeer</div>
                  </div>
                  <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '10px', padding: '10px 12px' }}>
                    <div style={{ fontSize: '11px', color: '#065f46', fontWeight: 700 }}>Wadarta La Keenay</div>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: '#064e3b' }}>{restockHistoryModal.summary?.totalQuantityBrought || 0} {restockHistoryModal.product?.stockUnit}</div>
                  </div>
                  <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '10px', padding: '10px 12px' }}>
                    <div style={{ fontSize: '11px', color: '#92400e', fontWeight: 700 }}>Wadarta Soo-iibka</div>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: '#78350f' }}>${Number(restockHistoryModal.summary?.totalCostSpent || 0).toFixed(2)}</div>
                  </div>
                </div>

                {restockHistoryModal.logs.length === 0 ? (
                  <div style={{ padding: '24px', textAlign: 'center', background: '#f8fafc', borderRadius: '10px', color: '#64748b', fontSize: '13px' }}>
                    Weli lama diiwaangelin soo-gelin cusub (Restock) wixii ka dambeeyay cusboonaysiintan. Soo-gelin kasta oo cusub halkan ayay ka muuqan doontaa.
                  </div>
                ) : (
                  <div className="table-wrapper" style={{ maxHeight: '340px', overflowY: 'auto' }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Taariikhda</th>
                          <th>Nooca</th>
                          <th>Tirada La Keenay</th>
                          <th>Qiimaha ($)</th>
                          <th>Stock Hore → Cusub</th>
                          <th>Fiiro</th>
                        </tr>
                      </thead>
                      <tbody>
                        {restockHistoryModal.logs.map((log, i) => (
                          <tr key={log._id || i}>
                            <td>{restockHistoryModal.logs.length - i}</td>
                            <td style={{ whiteSpace: 'nowrap', fontSize: '12px' }}>
                              {new Date(log.createdAt).toLocaleDateString()} {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </td>
                            <td>
                              <span className={`badge ${log.type === 'initial' ? 'badge-blue' : 'badge-green'}`}>
                                {log.type === 'initial' ? 'Bilow' : 'Restock'}
                              </span>
                            </td>
                            <td style={{ fontWeight: 700, color: '#059669' }}>
                              +{log.receivedQuantity} {log.purchaseUnit || log.stockUnit}
                              {log.quantityAdded !== log.receivedQuantity ? ` (${log.quantityAdded} ${log.stockUnit})` : ''}
                            </td>
                            <td style={{ fontWeight: 700 }}>${Number(log.totalCost || 0).toFixed(2)}</td>
                            <td style={{ fontSize: '12px', color: '#475569' }}>{log.previousStock} → <strong>{log.newStock}</strong></td>
                            <td style={{ fontSize: '12px', color: '#64748b' }}>{log.note || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '18px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setRestockHistoryModal(null)}>Xir</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EDIT PRODUCT (simplified category-aware editor) */}
      {editingProduct && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-header">
              <h2 className="modal-title">Wax ka beddel Alaabta</h2>
              <button className="modal-close" type="button" onClick={() => setEditingProduct(null)}><X size={20} /></button>
            </div>
            <form onSubmit={handleUpdateProductSubmit}>
              <div style={{ padding: '12px', marginBottom: '14px', border: '1px solid #dbeafe', borderRadius: '12px', background: '#f8fbff' }}>
                <div style={{ fontWeight: 800, color: '#1e40af', marginBottom: '8px' }}>Qaybta / Category</div>
                <select className="form-select" value={editingProduct.category || ''} onChange={(event) => setEditingProduct({ ...editingProduct, category: event.target.value })} required>
                  {categoriesList.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                </select>
              </div>
              <ProductRegistrationFields product={editingProduct} onChange={setEditingProduct} unitsList={unitsList} categoryConfigs={categoryConfigs} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingProduct(null)}>Ka noqo</button>
                <button type="submit" className="btn btn-primary">Cusbooneysii Alaabta</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Legacy edit markup retained below for compatibility while the new editor is active. */}
      {legacyEditMarkupEnabled && editingProduct && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-header">
              <h2 className="modal-title">Wax ka beddel Alaabta</h2>
              <button className="modal-close" onClick={() => setEditingProduct(null)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleUpdateProductSubmit}>
              <div style={{ padding: '12px', marginBottom: '14px', border: '1px solid #dbeafe', borderRadius: '12px', background: '#f8fbff' }}>
                <div style={{ fontWeight: 800, color: '#1e40af', marginBottom: '8px' }}>1. Qaybta / Category</div>
                <select className="form-select" value={editingProduct.category || ''} onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value })} required>
                  {categoriesList.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                </select>
              </div>
              <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: '8px' }}>2. Basic Information / Xogta aasaasiga ah</div>
              <div className="form-group">
                <label className="form-label">Magaca Alaabta *</label>
                <input
                  type="text"
                  className="form-input"
                  value={editingProduct.name || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Qiyaasta (Unit)</label>
                  <select
                    className="form-select"
                    value={editingProduct.unit || unitsList[0]}
                    onChange={(e) => setEditingProduct({ ...editingProduct, unit: e.target.value, stockUnit: e.target.value })}
                  >
                    {unitsList.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <ProductRegistrationFields product={editingProduct} onChange={setEditingProduct} unitsList={unitsList} />

              {(() => {
                const fields = productFieldVisibility(editingProduct.category, editingProduct.name);
                if (!fields.length && !fields.width && !fields.thickness && !fields.diameter && !fields.weight) return null;
                const dimensions = editingProduct.dimensions || {};
                return <div style={{ padding: '12px', marginTop: '12px', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
                  <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: '8px' }}>Cabirka iyo xogta alaabta (optional)</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '10px' }}>
                    {fields.length && <input type="number" step="any" className="form-input" placeholder="Dherer" value={dimensions.length ?? ''} onChange={(e) => setEditingProduct({ ...editingProduct, dimensions: { ...dimensions, length: e.target.value } })} />}
                    {fields.width && <input type="number" step="any" className="form-input" placeholder="Ballac" value={dimensions.width ?? ''} onChange={(e) => setEditingProduct({ ...editingProduct, dimensions: { ...dimensions, width: e.target.value } })} />}
                    {fields.thickness && <input type="number" step="any" className="form-input" placeholder="Dhumuc" value={dimensions.thickness ?? ''} onChange={(e) => setEditingProduct({ ...editingProduct, dimensions: { ...dimensions, thickness: e.target.value } })} />}
                    {fields.diameter && <input type="number" step="any" className="form-input" placeholder="Dhexroor" value={dimensions.diameter ?? ''} onChange={(e) => setEditingProduct({ ...editingProduct, dimensions: { ...dimensions, diameter: e.target.value } })} />}
                    {fields.weight && <input type="number" step="any" className="form-input" placeholder="Miisaan" value={dimensions.weight ?? ''} onChange={(e) => setEditingProduct({ ...editingProduct, dimensions: { ...dimensions, weight: e.target.value } })} />}
                  </div>
                </div>;
              })()}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Qiimaha Soo-iibka ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="form-input"
                    value={editingProduct.costPrice !== undefined ? editingProduct.costPrice : ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, costPrice: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Qiimaha Iibka ($) *</label>
                  <input
                    type="number"
                    step="0.01"
                    className="form-input"
                    value={editingProduct.sellingPrice !== undefined ? editingProduct.sellingPrice : ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, sellingPrice: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Tirada Hadda Haysato (Stock) *</label>
                  <input
                    type="number"
                    step="any"
                    className="form-input"
                    value={editingProduct.stockQuantity !== undefined ? editingProduct.stockQuantity : ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, stockQuantity: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Digniinta Stock Hoose (Alert)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={editingProduct.alertQuantity !== undefined ? editingProduct.alertQuantity : ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, alertQuantity: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingProduct(null)}>
                  Ka noqo
                </button>
                <button type="submit" className="btn btn-primary">
                  Cusbooneysii Alaabta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EXCEL BULK IMPORT (ADMIN ONLY) */}
      {showImportExcelModal && (
        <div className="modal-backdrop" onClick={() => setShowImportExcelModal(false)}>
          <div
            className="modal"
            style={{ maxWidth: '820px', width: '92%', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <FileSpreadsheet size={22} color="#059669" />
                  <span>Ku Shub Alaabta Qaab Excel ah (.xlsx)</span>
                </h3>
                <p className="modal-subtitle">
                  Soo geli liiska alaabta oo dhan hal mar adigoo isticmaalaya Excel ama CSV (Kaliya Admin)
                </p>
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setShowImportExcelModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <div className="modal-body" style={{ padding: '20px 0' }}>
              {/* Step 1: Template Download Banner */}
              <div
                style={{
                  background: '#f0fdf4',
                  border: '1.5px solid #bbf7d0',
                  borderRadius: '10px',
                  padding: '14px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px',
                  marginBottom: '20px',
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, fontSize: '14px', color: '#166534' }}>
                    Ma haysatid qaabka Template-ka saxda ah?
                  </div>
                  <div style={{ fontSize: '12px', color: '#15803d', marginTop: '2px' }}>
                    Daji tusaalaha saxda ah ee tiirarka (Columns) sida Magaca, Qaybta, Stock-ga, Qiimaha iwm.
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={handleDownloadExcelTemplate}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, borderColor: '#86efac', color: '#166534' }}
                >
                  <Download size={15} />
                  <span>Daji Template (.xlsx)</span>
                </button>
              </div>

              {/* Step 2: File Upload Area */}
              <div
                style={{
                  border: '2px dashed #cbd5e1',
                  borderRadius: '12px',
                  padding: '24px 20px',
                  textAlign: 'center',
                  background: '#f8fafc',
                  marginBottom: '20px',
                }}
              >
                <Upload size={36} color="#64748b" style={{ margin: '0 auto 10px', opacity: 0.8 }} />
                <div style={{ fontWeight: 700, fontSize: '14px', color: '#334155', marginBottom: '4px' }}>
                  {excelImportFile ? excelImportFile.name : 'Dooro faylka Excel (.xlsx, .xls, .csv)'}
                </div>
                <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '14px' }}>
                  Faylka waa inuu wataa tiirarka: Magaca Alaabta, Qaybta, Tirada Stock-ga, Qiimaha Soo-iibka, Qiimaha Iibka
                </div>
                <input
                  type="file"
                  id="excel-file-upload-input"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleExcelFileChange}
                  style={{ display: 'none' }}
                />
                <label
                  htmlFor="excel-file-upload-input"
                  className="btn btn-primary btn-sm"
                  style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <Upload size={14} />
                  <span>{excelImportFile ? 'Beddel Faylka' : 'Dooro Faylka'}</span>
                </label>
              </div>

              {/* Step 3: Preview Table */}
              {excelPreviewRows.length > 0 && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <div style={{ fontWeight: 800, fontSize: '13.5px', color: '#0f172a' }}>
                      Muuqaalka Xogta La Helay: <span style={{ color: '#2563eb' }}>{excelPreviewRows.length} alaab ah</span>
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                      (Waxaa muuqda 10-ka ugu horreeya)
                    </div>
                  </div>

                  <div className="table-wrapper" style={{ maxHeight: '240px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                    <table className="data-table" style={{ fontSize: '12px' }}>
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Magaca</th>
                          <th>Qaybta</th>
                          <th>Stock</th>
                          <th>Halbeeg</th>
                          <th>Soo-iib</th>
                          <th>Iibka</th>
                        </tr>
                      </thead>
                      <tbody>
                        {excelPreviewRows.slice(0, 10).map((row, rIdx) => {
                          const rName = row.name || row['Magaca Alaabta'] || row['Magaca'] || row.title || '—';
                          const rCat = row.category || row['Qaybta (Category)'] || row['Qaybta'] || 'Guud';
                          const rStock = row.stockQuantity ?? row['Tirada Stock-ga'] ?? row['Stock'] ?? 0;
                          const rUnit = row.unit || row['Halbeegga (Unit)'] || row['Halbeegga'] || 'Xabbo';
                          const rCost = row.costPrice ?? row['Qiimaha Soo-iibka ($)'] ?? row['Qiimaha Soo-iibka'] ?? 0;
                          const rSell = row.sellingPrice ?? row['Qiimaha Iibka ($)'] ?? row['Qiimaha Iibka'] ?? 0;
                          return (
                            <tr key={rIdx}>
                              <td>{rIdx + 1}</td>
                              <td style={{ fontWeight: 700 }}>{rName}</td>
                              <td>{rCat}</td>
                              <td style={{ fontWeight: 700, color: '#1e40af' }}>{rStock}</td>
                              <td>{rUnit}</td>
                              <td>${Number(rCost).toFixed(2)}</td>
                              <td style={{ fontWeight: 700, color: '#059669' }}>${Number(rSell).toFixed(2)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '16px', borderTop: '1px solid #e2e8f0' }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={isImportingExcel}
                onClick={() => {
                  setShowImportExcelModal(false);
                  setExcelImportFile(null);
                  setExcelPreviewRows([]);
                }}
              >
                Ka noqo
              </button>

              <button
                type="button"
                className="btn btn-primary"
                disabled={excelPreviewRows.length === 0 || isImportingExcel}
                onClick={handleConfirmImportExcel}
                style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                {isImportingExcel ? (
                  <span>Waa lagu shubayaa...</span>
                ) : (
                  <>
                    <Upload size={16} />
                    <span>Xaqiiji &amp; Ku Shub ({excelPreviewRows.length} Alaab)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: MANAGE CATEGORIES & UNITS */}
      <ManageCategoriesUnitsModal
        isOpen={showManageCatModal}
        onClose={() => setShowManageCatModal(false)}
        initialCategories={categoriesList}
        initialUnits={unitsList}
        onSaved={({ categories, units }) => {
          setCategoriesList(categories);
          setUnitsList(units);
          loadCategoriesAndUnits();
          notify('Qaybaha iyo Qiyaasaha si guul leh ayaa loo cusbooneysiiyey.');
        }}
      />
    </div>
  );
}
