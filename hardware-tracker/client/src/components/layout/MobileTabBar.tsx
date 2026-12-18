import React from 'react';
import type { PageTab } from '../../types';
import { NAV_ITEMS } from './Sidebar';

interface MobileTabBarProps {
  activeTab: PageTab;
  onSelect: (tab: PageTab) => void;
}

export const MobileTabBar: React.FC<MobileTabBarProps> = ({ activeTab, onSelect }) => {
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-ios-separator ios-glass-strong pb-[env(safe-area-inset-bottom)]">
      <div className="grid grid-cols-6">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`flex flex-col items-center justify-center py-2 text-[10px] font-medium transition-colors ios-press ${
                active ? 'text-ios-blue' : 'text-ios-secondary'
              }`}
            >
              <Icon className="h-5 w-5 mb-0.5" />
              <span className="truncate max-w-full px-1">{item.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
