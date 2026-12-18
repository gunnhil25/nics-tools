import React, { useEffect, useState } from 'react';
import { Trash2, Thermometer, Clock, RotateCw, ShieldCheck } from 'lucide-react';
import { api } from '../../api/client';
import type { SmartSnapshot, StorageDrive } from '../../types';
import { IOSSheet } from '../ios/IOSSheet';
import { IOSSelect } from '../ios/IOSSelect';
import { IOSBadge } from '../ios/IOSBadge';
import { useToast } from '../../contexts/ToastContext';

interface SmartDetailSheetProps {
  open: boolean;
  drive: StorageDrive | null;
  onClose: () => void;
  onUpdated: () => void;
}

const HEALTH_COLOR: Record<string, string> = {
  PASSED: '#34C759',
  WARNING: '#FF9500',
  FAILED: '#FF3B30',
  UNKNOWN: '#8E8E93',
};

export const SmartDetailSheet: React.FC<SmartDetailSheetProps> = ({
  open,
  drive,
  onClose,
  onUpdated,
}) => {
  const [snapshots, setSnapshots] = useState<SmartSnapshot[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    if (!open || !drive) return;
    setLoading(true);
    api
      .getDriveSmart(drive.id)
      .then((list) => {
        setSnapshots(list);
        setSelectedId(list[0]?.id ?? null);
      })
      .finally(() => setLoading(false));
  }, [open, drive]);

  const active = snapshots.find((s) => s.id === selectedId) ?? snapshots[0] ?? null;

  const handleDeleteSnap = async (snapId: string) => {
    await api.deleteSmartSnapshot(snapId);
    const next = snapshots.filter((s) => s.id !== snapId);
    setSnapshots(next);
    setSelectedId(next[0]?.id ?? null);
    showToast('SMART snapshot deleted');
    onUpdated();
  };

  return (
    <IOSSheet
      open={open}
      onClose={onClose}
      title="SMART Health Inspector"
      subtitle={drive ? `${drive.name}${drive.serial_number ? ` · S/N ${drive.serial_number}` : ''}` : ''}
      maxWidth="max-w-2xl"
    >
      {loading ? (
        <div className="ios-card h-40 animate-pulse bg-ios-surface" />
      ) : snapshots.length === 0 ? (
        <div className="ios-card p-8 text-center text-[14px] text-ios-secondary">
          No SMART snapshots imported for this drive yet.
        </div>
      ) : active ? (
        <div className="space-y-4">
          {/* Snapshot selector / info & delete */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {snapshots.length > 1 ? (
              <IOSSelect
                className="flex-1 min-w-[220px]"
                value={active.id}
                onChange={setSelectedId}
                options={snapshots.map((s) => ({
                  value: s.id,
                  label: `${new Date(s.recorded_at).toLocaleString()} — ${s.health_status}`,
                  sublabel: s.raw_format,
                }))}
              />
            ) : (
              <div className="text-[12px] text-ios-secondary">
                Recorded {new Date(active.recorded_at).toLocaleString()} · {active.raw_format}
              </div>
            )}
            <button
              type="button"
              onClick={() => handleDeleteSnap(active.id)}
              className="inline-flex items-center gap-1.5 rounded-full bg-ios-red/10 px-3 py-1.5 text-[12px] font-semibold text-ios-red hover:bg-ios-red/20 ios-press"
              aria-label="Delete snapshot"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete Snapshot</span>
            </button>
          </div>

          {/* Key Vitals */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="ios-card p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-ios-secondary">
                <ShieldCheck className="h-3.5 w-3.5" />
                Health
              </div>
              <div className="mt-1.5">
                <IOSBadge
                  label={active.health_status}
                  color={HEALTH_COLOR[active.health_status] ?? '#8E8E93'}
                  size="md"
                  dot
                />
              </div>
            </div>

            <div className="ios-card p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-ios-secondary">
                <Thermometer className="h-3.5 w-3.5" />
                Temperature
              </div>
              <div className="mt-1 text-[20px] font-bold tabular-nums text-ios-label">
                {active.temperature_c !== null ? `${active.temperature_c}°C` : '—'}
              </div>
            </div>

            <div className="ios-card p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-ios-secondary">
                <Clock className="h-3.5 w-3.5" />
                Power-On Hours
              </div>
              <div className="mt-1 text-[20px] font-bold tabular-nums text-ios-label">
                {active.power_on_hours !== null ? active.power_on_hours.toLocaleString() : '—'}
              </div>
            </div>

            <div className="ios-card p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-ios-secondary">
                <RotateCw className="h-3.5 w-3.5" />
                Wear / Cycles
              </div>
              <div className="mt-1 text-[20px] font-bold tabular-nums text-ios-label">
                {active.wear_level_pct !== null
                  ? `${active.wear_level_pct}% used`
                  : active.power_cycle_count !== null
                  ? `${active.power_cycle_count} cyc`
                  : '—'}
              </div>
            </div>
          </div>

          {/* Sector & Write Counters */}
          <div className="ios-card p-4 grid grid-cols-3 gap-3 text-center">
            <div>
              <div className="text-[11px] text-ios-secondary">Reallocated Sectors</div>
              <div className="text-[16px] font-semibold tabular-nums text-ios-label mt-0.5">
                {active.reallocated_sectors ?? '—'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-ios-secondary">Pending Sectors</div>
              <div className="text-[16px] font-semibold tabular-nums text-ios-label mt-0.5">
                {active.pending_sectors ?? '—'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-ios-secondary">Data Written</div>
              <div className="text-[16px] font-semibold tabular-nums text-ios-label mt-0.5">
                {active.data_units_written_tb !== null ? `${active.data_units_written_tb} TB` : '—'}
              </div>
            </div>
          </div>

          {/* Parsed Attributes Table */}
          {active.parsed_attributes.length > 0 && (
            <div className="ios-card overflow-hidden">
              <div className="px-4 py-2.5 border-b border-ios-separator bg-ios-fill/30 text-[12px] font-semibold uppercase tracking-wider text-ios-secondary">
                Parsed Attributes ({active.raw_format})
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-ios-separator">
                {active.parsed_attributes.map((attr, idx) => (
                  <div key={`${attr.id}-${idx}`} className="flex items-center justify-between px-4 py-2 text-[13px]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-[11px] text-ios-secondary w-12 shrink-0">
                        {attr.id}
                      </span>
                      <span className="text-ios-label truncate">{attr.name}</span>
                    </div>
                    <div className="text-right shrink-0 ml-3">
                      <span className="font-mono font-semibold text-ios-label">{attr.value}</span>
                      {attr.raw && <div className="text-[10px] font-mono text-ios-secondary">{attr.raw}</div>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : null}
    </IOSSheet>
  );
};
