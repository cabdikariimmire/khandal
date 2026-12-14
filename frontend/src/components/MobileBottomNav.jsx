import React from 'react';
import { LayoutGrid, ShoppingBag, Receipt, Package, Menu, Users } from 'lucide-react';

export default function MobileBottomNav({
  currentTab,
  onSelectTab,
  onOpenMore,
  hasMenuPermission,
}) {
  const canSee = (key) => (typeof hasMenuPermission === 'function' ? hasMenuPermission(key) : true);

  const items = [
    canSee('reports') && { key: 'overview', label: 'Dulmar', icon: LayoutGrid },
    canSee('sales') && { key: 'sales', label: 'Iib cusub', icon: ShoppingBag },
    canSee('debts')
      ? { key: 'debts', label: 'Deymaha', icon: Receipt }
      : canSee('customers')
      ? { key: 'customers', label: 'Macaamiil', icon: Users }
      : null,
    canSee('inventory') && { key: 'inventory', label: 'Alaabta', icon: Package },
  ].filter(Boolean);

  return (
    <nav aria-label="Mobile navigation" className="mobile-bottom-nav">
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = currentTab === item.key;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onSelectTab(item.key)}
            className={`mobile-bottom-nav-item ${isActive ? 'is-active' : ''}`}
          >
            <Icon size={18} className="mobile-bottom-nav-icon" />
            <span className="mobile-bottom-nav-label">{item.label}</span>
          </button>
        );
      })}

      <button
        type="button"
        onClick={onOpenMore}
        className="mobile-bottom-nav-item"
      >
        <Menu size={18} className="mobile-bottom-nav-icon" />
        <span className="mobile-bottom-nav-label">Dheeraad</span>
      </button>
    </nav>
  );
}
