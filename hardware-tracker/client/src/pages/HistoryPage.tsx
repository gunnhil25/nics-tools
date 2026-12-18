import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  Edit3,
  GripVertical,
  HardDrive,
  Link2,
  Package,
  Plus,
  Receipt,
  Trash2,
} from 'lucide-react';
import { api } from '../api/client';
import type { HardwareNode, StorageDrive, Transaction, TransactionSubitem } from '../types';
import { useSettings } from '../contexts/SettingsContext';
import { useToast } from '../contexts/ToastContext';
import { PageHeader } from '../components/layout/PageHeader';
import { IOSBadge } from '../components/ios/IOSBadge';
import { IOSConfirmDialog } from '../components/ios/IOSConfirmDialog';
import { IOSSelect } from '../components/ios/IOSSelect';
import { IOSSegmentedControl } from '../components/ios/IOSSegmentedControl';
import { TransactionFormSheet } from '../components/history/TransactionFormSheet';
import { SubitemFormSheet } from '../components/history/SubitemFormSheet';
import { DriveFormSheet } from '../components/drives/DriveFormSheet';

type SortKey =
  | 'sort_order'
  | 'item_name'
  | 'category'
  | 'quantity'
  | 'cost'
  | 'sold_price'
  | 'net'
  | 'purchase_date'
  | 'status';

interface HistoryPageProps {
  onDataChanged: () => void;
  onJumpToNode?: (nodeId: string) => void;
  onJumpToDrives?: () => void;
}

function inferDrivePrefill(tx: Transaction): Partial<StorageDrive> {
  const text = tx.item_name;
  const capMatch = text.match(/(\d+(?:\.\d+)?)\s*(TB|GB)/i);
  let capacityGb = 0;
  let capacityLabel = '';
  if (capMatch) {
    const val = parseFloat(capMatch[1]);
    const unit = capMatch[2].toUpperCase();
    capacityGb = unit === 'TB' ? val * 1000 : val;
    capacityLabel = `${capMatch[1]} ${unit}`;
  }

  let driveType = 'NVMe SSD';
  let iface = 'NVMe PCIe';
  if (/nvme/i.test(text)) {
    driveType = 'NVMe SSD';
    iface = 'NVMe PCIe';
  } else if (/portable/i.test(text)) {
    driveType = 'Portable SSD';
    iface = 'USB-C / USB 3.2';
  } else if (/usb|flash|thumb|ventoy/i.test(text)) {
    driveType = 'USB Flash Drive';
    iface = 'USB-A';
  } else if (/hdd|ironwolf|barracuda|red|exos|skyhawk|3\.5/i.test(text)) {
    driveType = '3.5" HDD';
    iface = 'SATA III';
  } else if (/ssd|mx500|870|evo|qvo/i.test(text)) {
    driveType = 'SATA SSD';
    iface = 'SATA III';
  }

  return {
    name: tx.item_name,
    model: tx.item_name,
    drive_type: driveType,
    interface: iface,
    capacity_gb: capacityGb,
    capacity_label: capacityLabel,
    assigned_node_id: tx.linked_node_id,
    linked_transaction_id: tx.id,
    description: tx.description,
  };
}

export const HistoryPage: React.FC<HistoryPageProps> = ({
  onDataChanged,
  onJumpToNode,
  onJumpToDrives,
}) => {
  const [items, setItems] = useState<Transaction[]>([]);
  const [nodes, setNodes] = useState<HardwareNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [viewMode, setViewMode] = useState<'all' | 'bundles' | 'spares'>('all');
  const [expandedBundles, setExpandedBundles] = useState<Record<string, boolean>>({});
  const [sortKey, setSortKey] = useState<SortKey>('sort_order');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const [dragReadyId, setDragReadyId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Transaction | null>(null);
  const [drivePrefill, setDrivePrefill] = useState<Partial<StorageDrive> | null>(null);
  const [subitemParentTx, setSubitemParentTx] = useState<Transaction | null>(null);
  const [editingSubitem, setEditingSubitem] = useState<TransactionSubitem | null>(null);
  const [confirmDeleteSub, setConfirmDeleteSub] = useState<TransactionSubitem | null>(null);

  const { formatCurrency, getOptionsForScope, getOptionColor, settings } = useSettings();
  const { showToast } = useToast();
  const compact = settings.compact_tables === 'true';

  const load = async () => {
    setLoading(true);
    try {
      const [data, nodeList] = await Promise.all([api.getTransactions(), api.getNodes()]);
      setItems(data);
      setNodes(nodeList);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load history', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const categories = getOptionsForScope('purchase_category');
  const statuses = getOptionsForScope('purchase_status');

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(
        key === 'sort_order' || key === 'item_name' || key === 'category' || key === 'status'
          ? 'asc'
          : 'desc'
      );
    }
  };

  const rowNumberMap = useMemo(() => {
    const ordered = [...items].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    const map = new Map<string, number>();
    ordered.forEach((tx, idx) => map.set(tx.id, idx + 1));
    return map;
  }, [items]);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const isSpareSubitem = (s: TransactionSubitem) =>
      s.status === 'Owned' && !s.linked_node_id && (s.linked_drives?.length ?? 0) === 0;
    const isSpareTx = (tx: Transaction) => {
      const subs = tx.subitems ?? [];
      if (subs.length > 0) return subs.some(isSpareSubitem);
      return tx.status === 'Owned' && !tx.linked_node_id && (tx.linked_drives?.length ?? 0) === 0;
    };

    const list = items.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (viewMode === 'bundles' && (item.subitems?.length ?? 0) === 0) return false;
      if (viewMode === 'spares' && !isSpareTx(item)) return false;
      if (!q) return true;
      return (
        item.item_name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.vendor.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.subitems ?? []).some(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.category.toLowerCase().includes(q) ||
            (s.linked_node_name ?? '').toLowerCase().includes(q)
        )
      );
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      const soldA = a.effective_sold_price ?? a.sold_price;
      const soldB = b.effective_sold_price ?? b.sold_price;
      switch (sortKey) {
        case 'item_name':
          return a.item_name.localeCompare(b.item_name) * mult;
        case 'category':
          return a.category.localeCompare(b.category) * mult;
        case 'status':
          return a.status.localeCompare(b.status) * mult;
        case 'quantity':
          return (a.quantity - b.quantity) * mult;
        case 'cost':
          return (a.cost - b.cost) * mult;
        case 'sold_price':
          return ((soldA ?? -1) - (soldB ?? -1)) * mult;
        case 'net': {
          const netA = a.cost - (soldA ?? 0);
          const netB = b.cost - (soldB ?? 0);
          return (netA - netB) * mult;
        }
        case 'purchase_date':
          return (a.purchase_date || '').localeCompare(b.purchase_date || '') * mult;
        case 'sort_order':
        default:
          return ((a.sort_order ?? 0) - (b.sort_order ?? 0)) * mult;
      }
    });
  }, [items, search, categoryFilter, statusFilter, viewMode, sortKey, sortDir]);

  const totals = useMemo(() => {
    let spent = 0;
    let sold = 0;
    for (const i of filteredAndSorted) {
      spent += i.cost;
      sold += i.effective_sold_price ?? i.sold_price ?? 0;
    }
    return { spent, sold, net: spent - sold, count: filteredAndSorted.length };
  }, [filteredAndSorted]);

  const handleSave = async (payload: Partial<Transaction>) => {
    if (editing) {
      const updated = await api.updateTransaction(editing.id, payload);
      setItems((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      showToast('Record updated');
    } else {
      const created = await api.createTransaction(payload);
      setItems((prev) => [...prev, created]);
      showToast('Purchase record added');
    }
    onDataChanged();
  };

  const handleCreateDriveFromTx = async (payload: Partial<StorageDrive>) => {
    await api.createDrive(payload);
    showToast('Added to Mass Storage Drives');
    await load();
    onDataChanged();
  };

  const handleSaveSubitem = async (payload: Partial<TransactionSubitem>) => {
    if (!subitemParentTx) return;
    if (editingSubitem) {
      await api.updateSubitem(editingSubitem.id, payload);
      showToast('Included part updated');
    } else {
      await api.createSubitem(subitemParentTx.id, payload);
      setExpandedBundles((p) => ({ ...p, [subitemParentTx.id]: true }));
      showToast('Included part added');
    }
    await load();
    onDataChanged();
  };

  const handleDeleteSubitem = async () => {
    if (!confirmDeleteSub) return;
    await api.deleteSubitem(confirmDeleteSub.id);
    setConfirmDeleteSub(null);
    showToast('Included part deleted');
    await load();
    onDataChanged();
  };

  const handleRowDrop = async (targetId: string) => {
    const sourceId = draggingId;
    setDragReadyId(null);
    setDraggingId(null);
    setDragOverId(null);

    if (!sourceId || sourceId === targetId) return;

    const baseOrdered = [...items].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    const fromIdx = baseOrdered.findIndex((t) => t.id === sourceId);
    const toIdx = baseOrdered.findIndex((t) => t.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;

    const next = [...baseOrdered];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    const renumbered = next.map((t, idx) => ({ ...t, sort_order: idx }));

    setItems(renumbered);
    setSortKey('sort_order');
    setSortDir('asc');

    try {
      await api.reorderTransactions(renumbered.map((t) => t.id));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save order', 'error');
      await load();
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    await api.deleteTransaction(confirmDelete.id);
    setItems((prev) => prev.filter((t) => t.id !== confirmDelete.id));
    setConfirmDelete(null);
    showToast('Record deleted');
    onDataChanged();
  };

  const renderSortHeader = (label: string, key: SortKey, alignRight = false) => {
    const active = sortKey === key;
    return (
      <button
        type="button"
        onClick={() => toggleSort(key)}
        className={`inline-flex items-center gap-1 font-semibold uppercase tracking-wider text-[11px] hover:text-ios-label transition-colors ${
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
        title="Purchase & Sold History"
        subtitle="Click any column header to sort. Track every dollar spent and recovered."
        maxWidthClass="max-w-[1680px]"
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search items, descriptions, or vendors…"
        primaryActionLabel="Add Record"
        onPrimaryAction={() => {
          setEditing(null);
          setSheetOpen(true);
        }}
      />

      <div className="mx-auto max-w-[1680px] px-4 sm:px-8 pt-5 space-y-5">
        {/* Financial Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="ios-card p-4">
            <div className="text-[12px] font-medium text-ios-secondary">Total Spent</div>
            <div className="mt-1 text-[22px] font-bold tabular-nums text-ios-label">
              {formatCurrency(totals.spent)}
            </div>
          </div>
          <div className="ios-card p-4">
            <div className="text-[12px] font-medium text-ios-secondary">Recovered (Sold)</div>
            <div className="mt-1 text-[22px] font-bold tabular-nums text-ios-green">
              {formatCurrency(totals.sold)}
            </div>
          </div>
          <div className="ios-card p-4">
            <div className="text-[12px] font-medium text-ios-secondary">Net Cost</div>
            <div className="mt-1 text-[22px] font-bold tabular-nums text-ios-blue">
              {formatCurrency(totals.net)}
            </div>
          </div>
          <div className="ios-card p-4">
            <div className="text-[12px] font-medium text-ios-secondary">Showing Records</div>
            <div className="mt-1 text-[22px] font-bold tabular-nums text-ios-label">
              {totals.count}
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <IOSSegmentedControl
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'all', label: 'All' },
              { value: 'bundles', label: 'Bundles' },
              { value: 'spares', label: 'Spares (Unassigned)' },
            ]}
          />

          <IOSSelect
            pill
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={[
              { value: 'All', label: 'All Categories' },
              ...categories.map((c) => ({ value: c.label, label: c.label })),
            ]}
          />

          <IOSSelect
            pill
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'All', label: 'All Statuses' },
              ...statuses.map((s) => ({ value: s.label, label: s.label })),
            ]}
          />
        </div>

        {/* Sortable Table */}
        {loading ? (
          <div className="ios-card h-64 animate-pulse bg-ios-surface" />
        ) : filteredAndSorted.length === 0 ? (
          <div className="ios-card p-10 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-ios-fill text-ios-secondary">
              <Receipt className="h-6 w-6" />
            </div>
            <h3 className="text-[17px] font-semibold text-ios-label">No Purchase Records</h3>
            <p className="text-[14px] text-ios-secondary">
              Log hardware you have bought or sold to track your homelab net investment.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setSheetOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-ios-blue px-4 py-2 text-[14px] font-semibold text-white ios-press"
            >
              <Plus className="h-4 w-4" />
              Add Record
            </button>
          </div>
        ) : (
          <div className="ios-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1180px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-ios-separator bg-ios-fill/30">
                    <th className="py-3 pl-4 pr-2 w-20 whitespace-nowrap">{renderSortHeader('#', 'sort_order')}</th>
                    <th className="py-3 px-4 min-w-[280px]">{renderSortHeader('Item', 'item_name')}</th>
                    <th className="py-3 px-4 min-w-[130px] whitespace-nowrap">{renderSortHeader('Category', 'category')}</th>
                    <th className="py-3 px-3 w-16 text-right whitespace-nowrap">{renderSortHeader('Qty', 'quantity', true)}</th>
                    <th className="py-3 px-4 min-w-[105px] text-right whitespace-nowrap">{renderSortHeader('Cost', 'cost', true)}</th>
                    <th className="py-3 px-4 min-w-[95px] text-right whitespace-nowrap">{renderSortHeader('Sold', 'sold_price', true)}</th>
                    <th className="py-3 px-4 min-w-[100px] text-right whitespace-nowrap">{renderSortHeader('Net', 'net', true)}</th>
                    <th className="py-3 px-4 min-w-[115px] whitespace-nowrap">{renderSortHeader('Date', 'purchase_date')}</th>
                    <th className="py-3 px-4 min-w-[110px] whitespace-nowrap">{renderSortHeader('Status', 'status')}</th>
                    <th className="py-3 pl-4 pr-5 min-w-[125px] text-right whitespace-nowrap text-[11px] font-semibold uppercase tracking-wider text-ios-secondary">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ios-separator">
                  {filteredAndSorted.map((tx) => {
                    const totalCost = tx.cost;
                    const effectiveSold = tx.effective_sold_price ?? tx.sold_price;
                    const net = totalCost - (effectiveSold ?? 0);
                    const rowNum = rowNumberMap.get(tx.id) ?? 0;
                    const isDragging = draggingId === tx.id;
                    const isDragOver = dragOverId === tx.id && draggingId !== tx.id;
                    const subitems = tx.subitems ?? [];
                    const hasSubs = subitems.length > 0;
                    const isExpanded = !!expandedBundles[tx.id] || viewMode === 'spares';
                    const isStandaloneSpare =
                      !hasSubs &&
                      tx.status === 'Owned' &&
                      !tx.linked_node_id &&
                      (tx.linked_drives?.length ?? 0) === 0;

                    return (
                      <React.Fragment key={tx.id}>
                      <tr
                        draggable={dragReadyId === tx.id}
                        onDragStart={(e) => {
                          setDraggingId(tx.id);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', tx.id);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                          if (draggingId && draggingId !== tx.id && dragOverId !== tx.id) {
                            setDragOverId(tx.id);
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          handleRowDrop(tx.id);
                        }}
                        onDragEnd={() => {
                          setDragReadyId(null);
                          setDraggingId(null);
                          setDragOverId(null);
                        }}
                        className={`group transition-colors ${
                          isDragging ? 'opacity-45' : 'hover:bg-ios-fill/35'
                        } ${isDragOver ? 'bg-ios-blue/10 ring-1 ring-inset ring-ios-blue' : ''}`}
                      >
                        <td className={`${compact ? 'py-2' : 'py-3'} pl-4 pr-2 align-middle whitespace-nowrap`}>
                          <div className="inline-flex items-center gap-1.5">
                            <span
                              onMouseDown={() => setDragReadyId(tx.id)}
                              onMouseUp={() => setDragReadyId(null)}
                              title="Drag to reorder"
                              className="rounded p-0.5 text-ios-tertiary hover:text-ios-label hover:bg-ios-fill cursor-grab active:cursor-grabbing select-none"
                            >
                              <GripVertical className="h-4 w-4" />
                            </span>
                            <span className="text-[13px] font-semibold tabular-nums text-ios-secondary w-6">
                              {rowNum}
                            </span>
                          </div>
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-4 min-w-[280px] max-w-[460px]`}>
                          <div className="text-[14px] font-semibold text-ios-label">{tx.item_name}</div>
                          {tx.description && (
                            <div className="text-[12px] text-ios-secondary mt-0.5 line-clamp-2">
                              {tx.description}
                            </div>
                          )}
                          {tx.vendor && (
                            <div className="text-[11px] text-ios-tertiary mt-0.5">{tx.vendor}</div>
                          )}
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {hasSubs && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedBundles((p) => ({ ...p, [tx.id]: !p[tx.id] }))
                                }
                                className="inline-flex items-center gap-1 rounded-full bg-ios-indigo/15 px-2.5 py-0.5 text-[11px] font-semibold text-ios-indigo hover:bg-ios-indigo/25 ios-press"
                              >
                                {isExpanded ? (
                                  <ChevronDown className="h-3 w-3" />
                                ) : (
                                  <ChevronRight className="h-3 w-3" />
                                )}
                                <Package className="h-3 w-3" />
                                <span>{subitems.length} {subitems.length === 1 ? 'part' : 'parts'}</span>
                              </button>
                            )}
                            {isStandaloneSpare && (
                              <span className="inline-flex items-center rounded-full bg-ios-orange/15 px-2.5 py-0.5 text-[11px] font-medium text-ios-orange">
                                Spare
                              </span>
                            )}
                            {tx.linked_node_id && tx.linked_node_name && (
                              <button
                                type="button"
                                onClick={() => onJumpToNode?.(tx.linked_node_id!)}
                                className="inline-flex items-center gap-1 rounded-full bg-ios-blue/10 px-2.5 py-0.5 text-[11px] font-medium text-ios-blue hover:bg-ios-blue/15 ios-press"
                                title="Jump to linked hardware node"
                              >
                                <Link2 className="h-3 w-3 shrink-0" />
                                <span>
                                  {tx.linked_node_name}
                                  {tx.linked_component_category ? ` · ${tx.linked_component_category}` : ''}
                                </span>
                              </button>
                            )}
                            {tx.linked_drives && tx.linked_drives.length > 0 && (
                              <button
                                type="button"
                                onClick={() => onJumpToDrives?.()}
                                className="inline-flex items-center gap-1 rounded-full bg-ios-purple/10 px-2.5 py-0.5 text-[11px] font-medium text-ios-purple hover:bg-ios-purple/15 ios-press"
                                title={tx.linked_drives.map((d) => d.name).join(', ')}
                              >
                                <HardDrive className="h-3 w-3 shrink-0" />
                                <span>
                                  {tx.linked_drives.length === 1
                                    ? tx.linked_drives[0].name
                                    : `${tx.linked_drives.length} Drives`}
                                </span>
                              </button>
                            )}
                          </div>
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-4 whitespace-nowrap`}>
                          <IOSBadge
                            label={tx.category}
                            color={getOptionColor('purchase_category', tx.category)}
                          />
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-3 text-right text-[14px] tabular-nums text-ios-label whitespace-nowrap`}>
                          {tx.quantity}
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-4 text-right text-[14px] font-medium tabular-nums text-ios-label whitespace-nowrap`}>
                          <div>{formatCurrency(totalCost)}</div>
                          {tx.quantity > 1 && totalCost > 0 && (
                            <div className="text-[11px] font-normal text-ios-secondary">
                              {formatCurrency(totalCost / tx.quantity)} / ea
                            </div>
                          )}
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-4 text-right text-[14px] font-medium tabular-nums text-ios-green whitespace-nowrap`}>
                          {effectiveSold !== null ? formatCurrency(effectiveSold) : '—'}
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-4 text-right text-[14px] font-semibold tabular-nums text-ios-label whitespace-nowrap`}>
                          {formatCurrency(net)}
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-4 text-[13px] tabular-nums text-ios-secondary whitespace-nowrap`}>
                          {tx.purchase_date || '—'}
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-4 whitespace-nowrap`}>
                          <IOSBadge
                            label={tx.status}
                            color={getOptionColor('purchase_status', tx.status)}
                            dot
                          />
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} pl-4 pr-5 text-right whitespace-nowrap`}>
                          <div className="inline-flex items-center gap-1 opacity-75 group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => {
                                setSubitemParentTx(tx);
                                setEditingSubitem(null);
                              }}
                              className="rounded p-1.5 text-ios-indigo hover:bg-ios-indigo/10"
                              title="Add included part (bundle)"
                              aria-label="Add included part"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDrivePrefill(inferDrivePrefill(tx))}
                              className="rounded p-1.5 text-ios-purple hover:bg-ios-purple/10"
                              title="Add to Mass Storage Drives"
                              aria-label="Add to Mass Storage Drives"
                            >
                              <HardDrive className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(tx);
                                setSheetOpen(true);
                              }}
                              className="rounded p-1.5 text-ios-secondary hover:bg-ios-fill hover:text-ios-label"
                              aria-label="Edit record"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(tx)}
                              className="rounded p-1.5 text-ios-red hover:bg-ios-red/10"
                              aria-label="Delete record"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Nested Bundle Included Parts */}
                      {hasSubs && isExpanded && subitems.map((sub) => {
                        const isSubSpare =
                          sub.status === 'Owned' &&
                          !sub.linked_node_id &&
                          (sub.linked_drives?.length ?? 0) === 0;
                        return (
                          <tr key={sub.id} className="bg-ios-fill/25 hover:bg-ios-fill/40 transition-colors">
                            <td className="py-2 pl-4 pr-2 text-right text-ios-tertiary text-[12px]">↳</td>
                            <td className="py-2 px-4">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[13px] font-medium text-ios-label">{sub.name}</span>
                                {sub.buyer_notes && (
                                  <span className="text-[11px] text-ios-secondary">· {sub.buyer_notes}</span>
                                )}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                {sub.linked_node_id && sub.linked_node_name ? (
                                  <button
                                    type="button"
                                    onClick={() => onJumpToNode?.(sub.linked_node_id!)}
                                    className="inline-flex items-center gap-1 rounded-full bg-ios-blue/10 px-2 py-0.5 text-[11px] font-medium text-ios-blue hover:bg-ios-blue/15 ios-press"
                                  >
                                    <Link2 className="h-3 w-3" />
                                    <span>
                                      {sub.linked_node_name}
                                      {sub.linked_component_category ? ` · ${sub.linked_component_category}` : ''}
                                    </span>
                                  </button>
                                ) : isSubSpare ? (
                                  <span className="inline-flex items-center rounded-full bg-ios-orange/15 px-2 py-0.5 text-[11px] font-medium text-ios-orange">
                                    Spare / Unassigned
                                  </span>
                                ) : null}
                                {sub.linked_drives && sub.linked_drives.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => onJumpToDrives?.()}
                                    className="inline-flex items-center gap-1 rounded-full bg-ios-purple/10 px-2 py-0.5 text-[11px] font-medium text-ios-purple hover:bg-ios-purple/15 ios-press"
                                  >
                                    <HardDrive className="h-3 w-3" />
                                    <span>{sub.linked_drives.map((d) => d.name).join(', ')}</span>
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="py-2 px-4 whitespace-nowrap">
                              <IOSBadge
                                label={sub.category}
                                color={getOptionColor('component_category', sub.category)}
                              />
                            </td>
                            <td className="py-2 px-3 text-right text-[13px] tabular-nums text-ios-secondary whitespace-nowrap">
                              {sub.quantity}
                            </td>
                            <td className="py-2 px-4 text-right text-[12px] text-ios-tertiary whitespace-nowrap">
                              Included
                            </td>
                            <td className="py-2 px-4 text-right text-[13px] font-medium tabular-nums text-ios-green whitespace-nowrap">
                              {sub.sold_price !== null ? formatCurrency(sub.sold_price) : '—'}
                            </td>
                            <td className="py-2 px-4 text-right text-[12px] text-ios-tertiary whitespace-nowrap">—</td>
                            <td className="py-2 px-4 text-[12px] tabular-nums text-ios-secondary whitespace-nowrap">
                              {sub.sold_date || '—'}
                            </td>
                            <td className="py-2 px-4 whitespace-nowrap">
                              <IOSBadge
                                label={sub.status}
                                color={getOptionColor('purchase_status', sub.status)}
                                dot
                              />
                            </td>
                            <td className="py-2 pl-4 pr-5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDrivePrefill({
                                      ...inferDrivePrefill({ ...tx, item_name: sub.name }),
                                      assigned_node_id: sub.linked_node_id,
                                      linked_transaction_id: tx.id,
                                      linked_subitem_id: sub.id,
                                      description: `From ${tx.item_name}${sub.buyer_notes ? ` · ${sub.buyer_notes}` : ''}`,
                                    })
                                  }
                                  className="rounded p-1 text-ios-purple hover:bg-ios-purple/10"
                                  title="Add part to Mass Storage Drives"
                                >
                                  <HardDrive className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSubitemParentTx(tx);
                                    setEditingSubitem(sub);
                                  }}
                                  className="rounded p-1 text-ios-secondary hover:bg-ios-fill hover:text-ios-label"
                                  title="Edit part"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSub(sub)}
                                  className="rounded p-1 text-ios-red hover:bg-ios-red/10"
                                  title="Delete part"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <TransactionFormSheet
        open={sheetOpen}
        initialTx={editing}
        nodes={nodes}
        onClose={() => setSheetOpen(false)}
        onSave={handleSave}
      />

      <DriveFormSheet
        open={!!drivePrefill}
        initialDrive={null}
        prefill={drivePrefill}
        nodes={nodes}
        transactions={items}
        onClose={() => setDrivePrefill(null)}
        onSave={handleCreateDriveFromTx}
      />

      <SubitemFormSheet
        open={!!subitemParentTx}
        bundleName={subitemParentTx?.item_name ?? ''}
        initialSubitem={editingSubitem}
        nodes={nodes}
        onClose={() => {
          setSubitemParentTx(null);
          setEditingSubitem(null);
        }}
        onSave={handleSaveSubitem}
      />

      <IOSConfirmDialog
        open={!!confirmDelete}
        title="Delete Record?"
        message={`Delete "${confirmDelete?.item_name}" from purchase history?`}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />

      <IOSConfirmDialog
        open={!!confirmDeleteSub}
        title="Delete Included Part?"
        message={`Remove "${confirmDeleteSub?.name}" from this bundle?`}
        onConfirm={handleDeleteSubitem}
        onCancel={() => setConfirmDeleteSub(null)}
      />
    </div>
  );
};
