import { useState, useEffect } from 'react';

const STORAGE_KEY = 'qandal_lang';
const EVENT_NAME = 'qandal_lang_changed';

export const translations = {
  en: {
    // Section headers
    mainMenu: 'MAIN MENU',
    superadminMenu: 'SUPERADMIN MENU',
    erpSubtitle: 'Construction • ERP',

    // Menu Navigation Tabs
    overview: 'Dashboard',
    sales: 'Sales',
    websiteOrders: 'Website Orders',
    inventory: 'Inventory',
    debts: 'Debts',
    customers: 'Customers',
    expenses: 'Expenses',
    reports: 'Reports',
    staff: 'Staff',
    settings: 'Settings',

    // SuperAdmin Navigation Tabs
    qandals: 'Tenants & Branches',
    users: 'Platform Users',
    auditLogs: 'Audit Logs',

    // TopHeader
    searchPlaceholder: 'Search products, customers, invoices...',
    notifications: 'Notifications',
    newBadge: 'new',
    openSection: 'Open section →',
    signOut: 'Sign Out',
    language: 'Language',
    english: 'English',
    somali: 'Somali',
    dateLabel: 'Date',

    // Notification items
    notifDebtsTitle: 'Pending Debts',
    notifDebtsDesc: 'Customers with upcoming debt deadlines.',
    notifStockTitle: 'Stock Alert',
    notifStockDesc: 'Some products are below alert quantity.',
    notifSystemTitle: 'System Ready',
    notifSystemDesc: 'All ERP services are running smoothly.',
  },
  so: {
    // Section headers
    mainMenu: 'QAYBTA GUUD',
    superadminMenu: 'QAYBTA SUPERADMIN',
    erpSubtitle: 'Dhismaha • ERP',

    // Menu Navigation Tabs
    overview: 'Dulmar',
    sales: 'Iibka',
    websiteOrders: 'Dalabaadka Website-ka',
    inventory: 'Alaabta',
    debts: 'Deymaha',
    customers: 'Macaamiisha',
    expenses: 'Kharashaadka',
    reports: 'Warbixinta',
    staff: 'Shaqaalaha',
    settings: 'Habaynta',

    // SuperAdmin Navigation Tabs
    qandals: 'Qandallada & Laamaha',
    users: 'Isticmaaleyaasha',
    auditLogs: 'Diiwaanka Audit-ka',

    // TopHeader
    searchPlaceholder: 'Raadi alaab, macmiil, invoice...',
    notifications: 'Ogeysiisyada',
    newBadge: 'cusub',
    openSection: 'Fur qaybta →',
    signOut: 'Ka Bax',
    language: 'Luqadda',
    english: 'Ingiriis',
    somali: 'Soomaali',
    dateLabel: 'Taariikhda',

    // Notification items
    notifDebtsTitle: 'Deymo Sugaya Bixin',
    notifDebtsDesc: 'Macaamiil leh qaan-sheegyo dhowaan dhacaya.',
    notifStockTitle: 'Digniinta Stock-ka',
    notifStockDesc: 'Qaar ka mid ah alaabta ayaa ka yar tirada digniinta.',
    notifSystemTitle: 'Nidaamka waa Diyaar',
    notifSystemDesc: 'Dhammaan adeegyada ERP-ga si fiican ayey u shaqeynayaan.',
  },
};

export function getLanguage() {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved === 'so' ? 'so' : 'en';
}

export function setLanguage(lang) {
  const chosen = lang === 'so' ? 'so' : 'en';
  localStorage.setItem(STORAGE_KEY, chosen);
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: chosen }));
}

export function useLanguage() {
  const [lang, setLangState] = useState(getLanguage);

  useEffect(() => {
    const handleLangChange = (e) => {
      setLangState(e.detail || getLanguage());
    };
    window.addEventListener(EVENT_NAME, handleLangChange);
    return () => window.removeEventListener(EVENT_NAME, handleLangChange);
  }, []);

  const changeLang = (newLang) => {
    setLanguage(newLang);
    setLangState(newLang);
  };

  const t = (key, fallback = '') => {
    const dict = translations[lang] || translations.en;
    return dict[key] || fallback || key;
  };

  return { lang, setLang: changeLang, t };
}

