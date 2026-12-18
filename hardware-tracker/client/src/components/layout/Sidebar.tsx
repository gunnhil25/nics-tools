import React from 'react';
import {
  LayoutGrid,
  Server,
  Receipt,
  HardDrive,
  Bookmark,
  Settings,
  Sun,
  Moon,
  Laptop,
} from 'lucide-react';
import type { PageTab } from '../../types';
import { useTheme } from '../../contexts/ThemeContext';

export interface NavItemConfig {
  id: PageTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
  gradient: string;
  badge?: number;
}

interface SidebarProps {
  activeTab: PageTab;
  onSelect: (tab: PageTab) => void;
  counts: Partial<Record<PageTab, number>>;
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'dashboard',
    label: 'Overview',
    shortLabel: 'Overview',
    icon: LayoutGrid,
    gradient: 'from-[#007AFF] to-[#5856D6]',
  },
  {
    id: 'hardware',
    label: 'Active Hardware',
    shortLabel: 'Hardware',
    icon: Server,
    gradient: 'from-[#34C759] to-[#30B0C7]',
  },
  {
    id: 'history',
    label: 'Purchase History',
    shortLabel: 'History',
    icon: Receipt,
    gradient: 'from-[#FF9500] to-[#FF6B00]',
  },
  {
    id: 'drives',
    label: 'Storage Drives',
    shortLabel: 'Drives',
    icon: HardDrive,
    gradient: 'from-[#AF52DE] to-[#5856D6]',
  },
  {
    id: 'wishlist',
    label: 'Wishlist',
    shortLabel: 'Wishlist',
    icon: Bookmark,
    gradient: 'from-[#FF2D55] to-[#FF9500]',
  },
  {
    id: 'settings',
    label: 'Settings',
    shortLabel: 'Settings',
    icon: Settings,
    gradient: 'from-[#8E8E93] to-[#636366]',
  },
];

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, onSelect, counts }) => {
  const { theme, setTheme } = useTheme();

  const cycleTheme = () => {
    const order: Array<'light' | 'dark' | 'system'> = ['system', 'light', 'dark'];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    setTheme(next);
  };

  return (
    <aside className="hidden md:flex md:w-[256px] md:shrink-0 flex-col border-r border-ios-separator ios-glass sticky top-0 h-screen select-none">
      {/* App Brand Header */}
      <div className="px-5 pt-6 pb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-gradient-to-br from-[#007AFF] to-[#5856D6] shadow-ios-sm">
          <Server className="h-5 w-5 text-white" />
        </div>
        <div>
          <div className="text-[16px] font-bold tracking-tight text-ios-label leading-tight">
            Hardware Tracker
          </div>
          <div className="text-[11px] font-medium text-ios-secondary">Homelab Inventory</div>
        </div>
      </div>

      {/* iPadOS Sidebar List */}
      <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const badge = counts[item.id];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`group flex w-full items-center justify-between rounded-[12px] px-3 py-2.5 text-[14px] font-medium transition-all duration-200 ios-press ${
                active
                  ? 'bg-gradient-to-r from-ios-blue to-[#3A6FF7] text-white shadow-[0_6px_18px_rgba(10,132,255,0.34)]'
                  : 'text-ios-label hover:bg-ios-fill'
              }`}
            >
              <span className="flex items-center gap-3">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-[8px] transition-transform duration-200 group-hover:scale-110 ${
                    active
                      ? 'bg-white/20 text-white'
                      : `bg-gradient-to-br ${item.gradient} text-white shadow-sm`
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span>{item.label}</span>
              </span>

              {badge !== undefined && badge > 0 && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                    active ? 'bg-white/25 text-white' : 'bg-ios-fill text-ios-secondary'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Theme Quick Switch */}
      <div className="border-t border-ios-separator p-3">
        <button
          type="button"
          onClick={cycleTheme}
          className="flex w-full items-center justify-between rounded-[12px] px-3 py-2 text-[13px] font-medium text-ios-secondary hover:bg-ios-fill hover:text-ios-label transition-colors ios-press"
        >
          <span className="flex items-center gap-2.5">
            {theme === 'light' && <Sun className="h-4 w-4 text-ios-orange" />}
            {theme === 'dark' && <Moon className="h-4 w-4 text-ios-indigo" />}
            {theme === 'system' && <Laptop className="h-4 w-4 text-ios-blue" />}
            <span>Appearance</span>
          </span>
          <span className="capitalize rounded-md bg-ios-fill px-2 py-0.5 text-[11px] text-ios-label">
            {theme}
          </span>
        </button>
      </div>
    </aside>
  );
};
