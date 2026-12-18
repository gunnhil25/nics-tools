import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Edit3,
  HardDrive,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { api } from '../api/client';
import type { HardwareNode, StorageDrive, Transaction } from '../types';
import { useSettings } from '../contexts/SettingsContext';
import { useToast } from '../contexts/ToastContext';
import { PageHeader } from '../components/layout/PageHeader';
import { IOSBadge } from '../components/ios/IOSBadge';
import { IOSConfirmDialog } from '../components/ios/IOSConfirmDialog';
import { IOSSelect } from '../components/ios/IOSSelect';
import { DriveFormSheet } from '../components/drives/DriveFormSheet';
import { SmartImportSheet } from '../components/drives/SmartImportSheet';
import { SmartDetailSheet } from '../components/drives/SmartDetailSheet';

type SortKey = 'name' | 'drive_type' | 'capacity_gb' | 'health' | 'temp' | 'poh' | 'status';

interface DrivesPageProps {
  onDataChanged: () => void;
  onOpenHistory?: () => void;
}

const HEALTH_COLOR: Record<string, string> = {
  PASSED: '#34C759',
  WARNING: '#FF9500',
  FAILED: '#FF3B30',
  UNKNOWN: '#8E8E93',
};

function formatCapacity(gb: number, label?: string): string {
  if (label) return label;
  if (gb >= 1000) {
    const tb = gb / 1000;
    return `${Number.isInteger(tb) ? tb : tb.toFixed(1)} TB`;
  }
  return gb > 0 ? `${Math.round(gb)} GB` : '—';
}

export const DrivesPage: React.FC<DrivesPageProps> = ({ onDataChanged, onOpenHistory }) => {
  const [drives, setDrives] = useState<StorageDrive[]>([]);
  const [nodes, setNodes] = useState<HardwareNode[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<StorageDrive | null>(null);
  const [smartImportDrive, setSmartImportDrive] = useState<StorageDrive | null>(null);
  const [smartDetailDrive, setSmartDetailDrive] = useState<StorageDrive | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<StorageDrive | null>(null);

  const { getOptionsForScope, getOptionColor, settings, formatCurrency } = useSettings();
  const { showToast } = useToast();
  const compact = settings.compact_tables === 'true';

  const load = async () => {
    setLoading(true);
    try {
      const [d, n, txs] = await Promise.all([api.getDrives(), api.getNodes(), api.getTransactions()]);
      setDrives(d);
      setNodes(n);
      setTransactions(txs);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load drives', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const driveTypes = getOptionsForScope('drive_type');
  const driveStatuses = getOptionsForScope('drive_status');

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'capacity_gb' || key === 'temp' || key === 'poh' ? 'desc' : 'asc');
    }
  };

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = drives.filter((d) => {
      if (typeFilter !== 'All' && d.drive_type !== typeFilter) return false;
      if (statusFilter !== 'All' && d.status !== statusFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.model.toLowerCase().includes(q) ||
        d.serial_number.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        (d.assigned_node_name ?? '').toLowerCase().includes(q)
      );
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (sortKey) {
        case 'drive_type':
          return a.drive_type.localeCompare(b.drive_type) * mult;
        case 'capacity_gb':
          return (a.capacity_gb - b.capacity_gb) * mult;
        case 'health':
          return (a.latest_smart?.health_status ?? 'UNKNOWN').localeCompare(b.latest_smart?.health_status ?? 'UNKNOWN') * mult;
        case 'temp':
          return ((a.latest_smart?.temperature_c ?? -1) - (b.latest_smart?.temperature_c ?? -1)) * mult;
        case 'poh':
          return ((a.latest_smart?.power_on_hours ?? -1) - (b.latest_smart?.power_on_hours ?? -1)) * mult;
        case 'status':
          return a.status.localeCompare(b.status) * mult;
        case 'name':
        default:
          return a.name.localeCompare(b.name) * mult;
      }
    });
  }, [drives, search, typeFilter, statusFilter, sortKey, sortDir]);

  const totalCapacityGb = useMemo(
    () => filteredAndSorted.reduce((acc, d) => acc + (d.capacity_gb || 0), 0),
    [filteredAndSorted]
  );

  const healthyCount = useMemo(
    () => drives.filter((d) => d.latest_smart?.health_status === 'PASSED').length,
    [drives]
  );

  const handleSave = async (payload: Partial<StorageDrive>) => {
    if (editing) {
      await api.updateDrive(editing.id, payload);
      showToast('Drive updated');
    } else {
      await api.createDrive(payload);
      showToast('Drive added');
    }
    await load();
    onDataChanged();
  };

  const handleImportSmart = async (
    driveId: string,
    rawPayload: string,
    autoFill: boolean,
    driveIndex?: number
  ) => {
    const snap = await api.importDriveSmart(driveId, rawPayload, autoFill, driveIndex);
    showToast(`SMART imported (${snap.health_status})`);
    await load();
    onDataChanged();
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    await api.deleteDrive(confirmDelete.id);
    setConfirmDelete(null);
    showToast('Drive deleted');
    await load();
    onDataChanged();
  };

  const renderSort = (label: string, key: SortKey, alignRight = false) => {
    const active = sortKey === key;
    return (
      <button
        type="button"
        onClick={() => toggleSort(key)}
        className={`inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider hover:text-ios-label ${
          active ? 'text-ios-blue' : 'text-ios-secondary'
        } ${alignRight ? 'justify-end w-full' : ''}`}
      >
        <span>{label}</span>
        {active ? (
          sortDir === 'asc' ? (
            <ArrowUp className="h-3 w-3" />
          ) : (
            <ArrowDown className="h-3 w-3" />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-40" />
        )}
      </button>
    );
  };

  return (
    <div className="pb-24 md:pb-10">
      <PageHeader
        title="Mass Storage Drives"
        subtitle="Inventory all SSDs, HDDs, Portable SSDs, and USBs with SMART health monitoring."
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search drive name, model, serial, or assigned node…"
        primaryActionLabel="Add Drive"
        onPrimaryAction={() => {
          setEditing(null);
          setFormOpen(true);
        }}
      />

      <div className="mx-auto max-w-[1680px] px-4 sm:px-8 pt-5 space-y-5">
        {/* Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="ios-card p-4">
            <div className="text-[12px] font-medium text-ios-secondary">Total Drives</div>
            <div className="mt-1 text-[22px] font-bold tabular-nums text-ios-label">
              {filteredAndSorted.length}
            </div>
          </div>
          <div className="ios-card p-4">
            <div className="text-[12px] font-medium text-ios-secondary">Combined Capacity</div>
            <div className="mt-1 text-[22px] font-bold tabular-nums text-ios-purple">
              {formatCapacity(totalCapacityGb)}
            </div>
          </div>
          <div className="ios-card p-4">
            <div className="text-[12px] font-medium text-ios-secondary">SMART Healthy</div>
            <div className="mt-1 text-[22px] font-bold tabular-nums text-ios-green">
              {healthyCount}
              <span className="text-[13px] font-normal text-ios-secondary ml-1">/ {drives.length}</span>
            </div>
          </div>
          <div className="ios-card p-4">
            <div className="text-[12px] font-medium text-ios-secondary">Spare / Portable</div>
            <div className="mt-1 text-[22px] font-bold tabular-nums text-ios-blue">
              {drives.filter((d) => d.status === 'Spare' || !d.assigned_node_id).length}
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTypeFilter('All')}
            className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ios-press ${
              typeFilter === 'All'
                ? 'bg-ios-label text-ios-surface'
                : 'bg-ios-surface text-ios-secondary border border-ios-separator hover:text-ios-label'
            }`}
          >
            All Types ({drives.length})
          </button>
          {driveTypes.map((t) => {
            const count = drives.filter((d) => d.drive_type === t.label).length;
            if (count === 0 && typeFilter !== t.label) return null;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.label)}
                className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ios-press ${
                  typeFilter === t.label
                    ? 'bg-ios-blue text-white'
                    : 'bg-ios-surface text-ios-secondary border border-ios-separator hover:text-ios-label'
                }`}
              >
                {t.label} ({count})
              </button>
            );
          })}

          <div className="ml-auto">
            <IOSSelect
              pill
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'All', label: 'All Statuses' },
                ...driveStatuses.map((s) => ({ value: s.label, label: s.label })),
              ]}
            />
          </div>
        </div>

        {/* Drives Table */}
        {loading ? (
          <div className="ios-card h-64 animate-pulse bg-ios-surface" />
        ) : filteredAndSorted.length === 0 ? (
          <div className="ios-card p-10 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-ios-fill text-ios-secondary">
              <HardDrive className="h-6 w-6" />
            </div>
            <h3 className="text-[17px] font-semibold text-ios-label">No Storage Drives</h3>
            <p className="text-[14px] text-ios-secondary">
              Add your SSDs, HDDs, Portable SSDs, and USB drives, and import SMART health reports.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-ios-blue px-4 py-2 text-[14px] font-semibold text-white ios-press"
            >
              <Plus className="h-4 w-4" />
              Add Drive
            </button>
          </div>
        ) : (
          <div className="ios-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1180px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-ios-separator bg-ios-fill/30">
                    <th className="py-3 pl-5 pr-3 min-w-[260px]">{renderSort('Drive / Model', 'name')}</th>
                    <th className="py-3 px-3 min-w-[130px] whitespace-nowrap">{renderSort('Type', 'drive_type')}</th>
                    <th className="py-3 px-3 min-w-[90px] text-right whitespace-nowrap">{renderSort('Size', 'capacity_gb', true)}</th>
                    <th className="py-3 px-3 min-w-[150px] whitespace-nowrap text-[11px] font-semibold uppercase tracking-wider text-ios-secondary">Assigned To</th>
                    <th className="py-3 px-3 min-w-[110px] whitespace-nowrap">{renderSort('SMART', 'health')}</th>
                    <th className="py-3 px-3 min-w-[75px] text-right whitespace-nowrap">{renderSort('Temp', 'temp', true)}</th>
                    <th className="py-3 px-3 min-w-[95px] text-right whitespace-nowrap">{renderSort('Hours', 'poh', true)}</th>
                    <th className="py-3 px-3 min-w-[110px] whitespace-nowrap">{renderSort('Status', 'status')}</th>
                    <th className="py-3 pl-3 pr-5 min-w-[175px] text-right whitespace-nowrap text-[11px] font-semibold uppercase tracking-wider text-ios-secondary">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ios-separator">
                  {filteredAndSorted.map((d) => {
                    const smart = d.latest_smart;
                    const health = smart?.health_status ?? 'UNKNOWN';
                    return (
                      <tr key={d.id} className="group hover:bg-ios-fill/35 transition-colors">
                        <td className={`${compact ? 'py-2' : 'py-3'} pl-5 pr-3 min-w-[260px] max-w-[420px]`}>
                          <div className="text-[14px] font-semibold text-ios-label">{d.name}</div>
                          {d.model && <div className="text-[12px] text-ios-secondary">{d.model}</div>}
                          {d.description && (
                            <div className="text-[11px] text-ios-tertiary mt-0.5 line-clamp-1">
                              {d.description}
                            </div>
                          )}
                          {d.linked_transaction_id && d.linked_transaction_name && (
                            <button
                              type="button"
                              onClick={() => onOpenHistory?.()}
                              title={`Linked Purchase: ${d.linked_transaction_name}${d.linked_transaction_date ? ` (${d.linked_transaction_date})` : ''}`}
                              className="mt-1 inline-flex items-center gap-1 rounded-[7px] bg-ios-green/15 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-ios-green hover:bg-ios-green/25 ios-press"
                            >
                              {formatCurrency(d.linked_transaction_cost)}
                            </button>
                          )}
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-3 whitespace-nowrap`}>
                          <IOSBadge label={d.drive_type} color={getOptionColor('drive_type', d.drive_type)} />
                          <div className="text-[11px] text-ios-secondary mt-0.5">{d.interface}</div>
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-3 text-right text-[14px] font-semibold tabular-nums text-ios-label whitespace-nowrap`}>
                          {formatCapacity(d.capacity_gb, d.capacity_label)}
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-3 text-[13px] text-ios-label whitespace-nowrap`}>
                          {d.assigned_node_name || <span className="text-ios-secondary">Unassigned</span>}
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-3 whitespace-nowrap`}>
                          {smart ? (
                            <button
                              type="button"
                              onClick={() => setSmartDetailDrive(d)}
                              className="hover:opacity-80 ios-press"
                            >
                              <IOSBadge
                                label={health}
                                color={HEALTH_COLOR[health] ?? '#8E8E93'}
                                dot
                              />
                            </button>
                          ) : (
                            <span className="text-[12px] text-ios-tertiary">No data</span>
                          )}
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-3 text-right text-[13px] tabular-nums text-ios-label`}>
                          {smart?.temperature_c !== null && smart?.temperature_c !== undefined
                            ? `${smart.temperature_c}°C`
                            : '—'}
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-3 text-right text-[13px] tabular-nums text-ios-secondary`}>
                          {smart?.power_on_hours !== null && smart?.power_on_hours !== undefined
                            ? `${smart.power_on_hours.toLocaleString()}h`
                            : '—'}
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-3 whitespace-nowrap`}>
                          <IOSBadge label={d.status} color={getOptionColor('drive_status', d.status)} dot />
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} pl-3 pr-5 text-right whitespace-nowrap`}>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setSmartImportDrive(d)}
                              className="inline-flex items-center gap-1 rounded-full bg-ios-purple/10 px-2.5 py-1 text-[12px] font-medium text-ios-purple hover:bg-ios-purple/15 ios-press"
                              title="Import SMART data"
                            >
                              <Upload className="h-3.5 w-3.5" />
                              SMART
                            </button>
                            {smart && (
                              <button
                                type="button"
                                onClick={() => setSmartDetailDrive(d)}
                                className="rounded p-1.5 text-ios-blue hover:bg-ios-blue/10"
                                title="Inspect SMART details"
                              >
                                <Activity className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(d);
                                setFormOpen(true);
                              }}
                              className="rounded p-1.5 text-ios-secondary hover:bg-ios-fill hover:text-ios-label"
                              aria-label="Edit drive"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(d)}
                              className="rounded p-1.5 text-ios-red hover:bg-ios-red/10"
                              aria-label="Delete drive"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <DriveFormSheet
        open={formOpen}
        initialDrive={editing}
        nodes={nodes}
        transactions={transactions}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
      />

      <SmartImportSheet
        open={!!smartImportDrive}
        drive={smartImportDrive}
        onClose={() => setSmartImportDrive(null)}
        onImport={handleImportSmart}
      />

      <SmartDetailSheet
        open={!!smartDetailDrive}
        drive={smartDetailDrive}
        onClose={() => setSmartDetailDrive(null)}
        onUpdated={load}
      />

      <IOSConfirmDialog
        open={!!confirmDelete}
        title="Delete Drive?"
        message={`Delete "${confirmDelete?.name}" and its SMART history?`}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
};
