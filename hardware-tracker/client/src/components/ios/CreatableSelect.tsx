import React, { useMemo, useRef, useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Plus } from 'lucide-react';
import { useSettings } from '../../contexts/SettingsContext';

const PRESET_COLORS = ['#007AFF', '#34C759', '#5856D6', '#FF9500', '#FF2D55', '#AF52DE', '#5AC8FA', '#30B0C7'];

interface CreatableSelectProps {
  scope: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  compact?: boolean;
}

export const CreatableSelect: React.FC<CreatableSelectProps> = ({
  scope,
  value,
  onChange,
  placeholder = 'Select or type custom…',
  compact = false,
}) => {
  const { getOptionsForScope, addCustomOption, getOptionColor } = useSettings();
  const options = getOptionsForScope(scope);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const minWidth = Math.max(rect.width, 210);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 260 && rect.top > 260;

    setMenuStyle({
      position: 'fixed',
      left: Math.min(rect.left, window.innerWidth - minWidth - 12),
      width: minWidth,
      ...(openUp ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
      zIndex: 80,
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
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  const exactMatch = options.some((o) => o.label.toLowerCase() === query.trim().toLowerCase());
  const activeColor = value ? getOptionColor(scope, value) : '#8E8E93';

  const handleCreate = async () => {
    const label = query.trim();
    if (!label || creating) return;
    setCreating(true);
    try {
      const color = PRESET_COLORS[options.length % PRESET_COLORS.length];
      await addCustomOption(scope, label, color);
      onChange(label);
      setQuery('');
      setOpen(false);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={
          compact
            ? 'flex w-full items-center justify-between rounded-[9px] bg-ios-surface border border-ios-separator px-2.5 py-1.5 text-left text-[13px] text-ios-label transition-colors hover:bg-ios-fill/50 focus:outline-none focus:ring-2 focus:ring-ios-blue'
            : 'flex w-full items-center justify-between rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-left text-[15px] text-ios-label transition-colors hover:bg-neutral-500/15 focus:outline-none focus:ring-2 focus:ring-ios-blue'
        }
      >
        <span className="flex items-center gap-2 truncate">
          {value ? (
            <>
              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: activeColor }} />
              <span className="truncate">{value}</span>
            </>
          ) : (
            <span className="text-ios-secondary">{placeholder}</span>
          )}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-ios-secondary transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            style={menuStyle}
            className="animate-ios-fade overflow-hidden rounded-[14px] border border-ios-separator bg-ios-elevated shadow-ios-lg"
          >
            <div className="border-b border-ios-separator p-2">
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && query.trim() && !exactMatch) {
                    e.preventDefault();
                    handleCreate();
                  }
                }}
                placeholder="Search or type new…"
                className="w-full rounded-[9px] bg-ios-fill px-3 py-1.5 text-[14px] text-ios-label placeholder:text-ios-secondary focus:outline-none"
              />
            </div>

            <div className="max-h-52 overflow-y-auto p-1">
              {filtered.map((opt) => {
                const selected = opt.label === value;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChange(opt.label);
                      setQuery('');
                      setOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-[9px] px-3 py-2 text-left text-[14px] text-ios-label hover:bg-ios-fill transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: opt.color }} />
                      <span>{opt.label}</span>
                    </span>
                    {selected && <Check className="h-4 w-4 text-ios-blue" />}
                  </button>
                );
              })}

              {query.trim() && !exactMatch && (
                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={creating}
                  className="mt-1 flex w-full items-center gap-2 rounded-[9px] bg-ios-blue/10 px-3 py-2 text-left text-[14px] font-medium text-ios-blue hover:bg-ios-blue/15 transition-colors"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span>Add &ldquo;{query.trim()}&rdquo;</span>
                </button>
              )}

              {filtered.length === 0 && !query.trim() && (
                <div className="px-3 py-3 text-center text-[13px] text-ios-secondary">No options yet</div>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
