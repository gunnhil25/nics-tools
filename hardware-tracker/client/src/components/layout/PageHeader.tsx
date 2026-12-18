import React from 'react';
import { Plus, Search, X } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  search?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  extraActions?: React.ReactNode;
  maxWidthClass?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  search,
  onSearchChange,
  searchPlaceholder = 'Search…',
  primaryActionLabel,
  onPrimaryAction,
  extraActions,
  maxWidthClass = 'max-w-[1680px]',
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-ios-separator ios-glass px-4 sm:px-8 pt-5 pb-4">
      <div className={`mx-auto ${maxWidthClass} space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-ios-label leading-tight">
              {title}
            </h1>
            {subtitle && <p className="text-[13px] text-ios-secondary mt-0.5">{subtitle}</p>}
          </div>

          <div className="flex items-center gap-2.5">
            {extraActions}
            {primaryActionLabel && onPrimaryAction && (
              <button
                type="button"
                onClick={onPrimaryAction}
                className="ios-btn-primary inline-flex items-center gap-1.5 rounded-full bg-gradient-to-b from-ios-blue to-[#0066D6] px-4 py-2 text-[14px] font-semibold text-white"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" />
                <span>{primaryActionLabel}</span>
              </button>
            )}
          </div>
        </div>

        {onSearchChange !== undefined && (
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ios-secondary" />
            <input
              type="text"
              value={search ?? ''}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full rounded-[12px] bg-ios-fill py-2 pl-9 pr-9 text-[15px] text-ios-label placeholder:text-ios-secondary focus:outline-none focus:ring-2 focus:ring-ios-blue transition-shadow"
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-neutral-400/30 p-0.5 text-ios-label hover:bg-neutral-400/50"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
