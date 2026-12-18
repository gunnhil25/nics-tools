import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Edit3, Link2, Plus, Receipt, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import type { HardwareNode, Transaction } from '../types';
import { useSettings } from '../contexts/SettingsContext';
import { useToast } from '../contexts/ToastContext';
import { PageHeader } from '../components/layout/PageHeader';
import { IOSBadge } from '../components/ios/IOSBadge';
import { IOSConfirmDialog } from '../components/ios/IOSConfirmDialog';
import { TransactionFormSheet } from '../components/history/TransactionFormSheet';

type SortKey =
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
}

export const HistoryPage: React.FC<HistoryPageProps> = ({ onDataChanged, onJumpToNode }) => {
  const [items, setItems] = useState<Transaction[]>([]);
  const [nodes, setNodes] = useState<HardwareNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortKey, setSortKey] = useState<SortKey>('purchase_date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Transaction | null>(null);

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
      setSortDir(key === 'item_name' || key === 'category' || key === 'status' ? 'asc' : 'desc');
    }
  };

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.item_name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.vendor.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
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
          return (a.cost * a.quantity - b.cost * b.quantity) * mult;
        case 'sold_price':
          return ((a.sold_price ?? -1) - (b.sold_price ?? -1)) * mult;
        case 'net': {
          const netA = a.cost * a.quantity - (a.sold_price ?? 0);
          const netB = b.cost * b.quantity - (b.sold_price ?? 0);
          return (netA - netB) * mult;
        }
        case 'purchase_date':
        default:
          return (a.purchase_date || '').localeCompare(b.purchase_date || '') * mult;
      }
    });
  }, [items, search, categoryFilter, statusFilter, sortKey, sortDir]);

  const totals = useMemo(() => {
    let spent = 0;
    let sold = 0;
    for (const i of filteredAndSorted) {
      spent += i.cost * i.quantity;
      sold += i.sold_price ?? 0;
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
      setItems((prev) => [created, ...prev]);
      showToast('Purchase record added');
    }
    onDataChanged();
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
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search items, descriptions, or vendors…"
        primaryActionLabel="Add Record"
        onPrimaryAction={() => {
          setEditing(null);
          setSheetOpen(true);
        }}
      />

      <div className="mx-auto max-w-6xl px-4 sm:px-8 pt-5 space-y-5">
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
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-full bg-ios-surface border border-ios-separator px-3.5 py-1.5 text-[13px] font-medium text-ios-label focus:outline-none focus:ring-2 focus:ring-ios-blue"
          >
            <option value="All">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.label}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-full bg-ios-surface border border-ios-separator px-3.5 py-1.5 text-[13px] font-medium text-ios-label focus:outline-none focus:ring-2 focus:ring-ios-blue"
          >
            <option value="All">All Statuses</option>
            {statuses.map((s) => (
              <option key={s.id} value={s.label}>
                {s.label}
              </option>
            ))}
          </select>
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
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-ios-separator bg-ios-fill/30">
                    <th className="py-3 pl-5 pr-3">{renderSortHeader('Item', 'item_name')}</th>
                    <th className="py-3 px-3">{renderSortHeader('Category', 'category')}</th>
                    <th className="py-3 px-3 text-right">{renderSortHeader('Qty', 'quantity', true)}</th>
                    <th className="py-3 px-3 text-right">{renderSortHeader('Cost', 'cost', true)}</th>
                    <th className="py-3 px-3 text-right">{renderSortHeader('Sold', 'sold_price', true)}</th>
                    <th className="py-3 px-3 text-right">{renderSortHeader('Net', 'net', true)}</th>
                    <th className="py-3 px-3">{renderSortHeader('Date', 'purchase_date')}</th>
                    <th className="py-3 px-3">{renderSortHeader('Status', 'status')}</th>
                    <th className="py-3 pl-3 pr-5 text-right text-[11px] font-semibold uppercase tracking-wider text-ios-secondary">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ios-separator">
                  {filteredAndSorted.map((tx) => {
                    const totalCost = tx.cost * tx.quantity;
                    const net = totalCost - (tx.sold_price ?? 0);
                    return (
                      <tr key={tx.id} className="group hover:bg-ios-fill/35 transition-colors">
                        <td className={`${compact ? 'py-2' : 'py-3'} pl-5 pr-3 max-w-xs`}>
                          <div className="text-[14px] font-semibold text-ios-label">{tx.item_name}</div>
                          {tx.description && (
                            <div className="text-[12px] text-ios-secondary mt-0.5 line-clamp-2">
                              {tx.description}
                            </div>
                          )}
                          {tx.vendor && (
                            <div className="text-[11px] text-ios-tertiary mt-0.5">{tx.vendor}</div>
                          )}
                          {tx.linked_node_id && tx.linked_node_name && (
                            <button
                              type="button"
                              onClick={() => onJumpToNode?.(tx.linked_node_id!)}
                              className="mt-1 inline-flex items-center gap-1 rounded-full bg-ios-blue/10 px-2.5 py-0.5 text-[11px] font-medium text-ios-blue hover:bg-ios-blue/15 ios-press"
                              title="Jump to linked hardware node"
                            >
                              <Link2 className="h-3 w-3 shrink-0" />
                              <span>
                                {tx.linked_node_name}
                                {tx.linked_component_category ? ` · ${tx.linked_component_category}` : ''}
                              </span>
                            </button>
                          )}
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-3`}>
                          <IOSBadge
                            label={tx.category}
                            color={getOptionColor('purchase_category', tx.category)}
                          />
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-3 text-right text-[14px] tabular-nums text-ios-label`}>
                          {tx.quantity}
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-3 text-right text-[14px] font-medium tabular-nums text-ios-label`}>
                          {formatCurrency(totalCost)}
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-3 text-right text-[14px] font-medium tabular-nums text-ios-green`}>
                          {tx.sold_price !== null ? formatCurrency(tx.sold_price) : '—'}
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-3 text-right text-[14px] font-semibold tabular-nums text-ios-label`}>
                          {formatCurrency(net)}
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-3 text-[13px] tabular-nums text-ios-secondary whitespace-nowrap`}>
                          {tx.purchase_date || '—'}
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} px-3`}>
                          <IOSBadge
                            label={tx.status}
                            color={getOptionColor('purchase_status', tx.status)}
                            dot
                          />
                        </td>
                        <td className={`${compact ? 'py-2' : 'py-3'} pl-3 pr-5 text-right`}>
                          <div className="inline-flex items-center gap-1 opacity-75 group-hover:opacity-100">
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

      <IOSConfirmDialog
        open={!!confirmDelete}
        title="Delete Record?"
        message={`Delete "${confirmDelete?.item_name}" from purchase history?`}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
};
