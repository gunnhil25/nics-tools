import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface IOSSelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface IOSSelectProps {
  options: IOSSelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchable?: boolean;
  pill?: boolean;
  className?: string;
}

export const IOSSelect: React.FC<IOSSelectProps> = ({
  options,
  value,
  onChange,
  placeholder = 'Select…',
  searchable,
  pill = false,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const showSearch = searchable ?? options.length > 7;
  const selected = options.find((o) => o.value === value);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const minWidth = Math.max(rect.width, 200);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 260 && rect.top > 260;

    setMenuStyle({
      position: 'fixed',
      left: Math.max(12, Math.min(rect.left, window.innerWidth - minWidth - 12)),
      width: Math.min(minWidth, window.innerWidth - 24),
      ...(openUp ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
      zIndex: 90,
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
        setQuery('');
      }
    };

    const handleScrollOrResize = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      updatePosition();
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, updatePosition]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q))
    );
  }, [options, query]);

  return (
    <div ref={containerRef} className={`relative ${pill ? 'inline-block' : 'w-full'} ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={
          pill
            ? 'inline-flex items-center justify-between gap-2 rounded-full bg-ios-surface border border-ios-separator px-3.5 py-1.5 text-left text-[13px] font-medium text-ios-label transition-colors hover:bg-ios-fill/60 focus:outline-none focus:ring-2 focus:ring-ios-blue'
            : 'flex w-full items-center justify-between gap-2 rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-left text-[14px] text-ios-label transition-colors hover:bg-neutral-500/15 focus:outline-none focus:ring-2 focus:ring-ios-blue'
        }
      >
        <span className={`truncate ${selected ? 'text-ios-label' : 'text-ios-secondary'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-ios-secondary transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            style={menuStyle}
            className="animate-ios-fade overflow-hidden rounded-[14px] border border-ios-separator bg-ios-elevated text-ios-label shadow-ios-lg"
          >
            {showSearch && (
              <div className="border-b border-ios-separator p-2">
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search…"
                  className="w-full rounded-[9px] bg-ios-fill px-3 py-1.5 text-[14px] text-ios-label placeholder:text-ios-secondary focus:outline-none"
                />
              </div>
            )}

            <div className="max-h-60 overflow-y-auto p-1">
              {filtered.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                      setQuery('');
                    }}
                    className={`flex w-full items-center justify-between gap-2.5 rounded-[9px] px-3 py-2 text-left text-[14px] transition-colors ${
                      isSelected
                        ? 'bg-ios-blue/10 text-ios-blue font-medium'
                        : 'text-ios-label hover:bg-ios-fill'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{opt.label}</div>
                      {opt.sublabel && (
                        <div className="truncate text-[11px] text-ios-secondary">{opt.sublabel}</div>
                      )}
                    </div>
                    {isSelected && <Check className="h-4 w-4 shrink-0 text-ios-blue" />}
                  </button>
                );
              })}

              {filtered.length === 0 && (
                <div className="px-3 py-3 text-center text-[13px] text-ios-secondary">
                  No matching options
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
