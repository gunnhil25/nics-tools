import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, CheckCircle2, Edit3, ExternalLink, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import type { WishlistItem } from '../types';
import { useSettings } from '../contexts/SettingsContext';
import { useToast } from '../contexts/ToastContext';
import { PageHeader } from '../components/layout/PageHeader';
import { IOSBadge } from '../components/ios/IOSBadge';
import { IOSConfirmDialog } from '../components/ios/IOSConfirmDialog';
import { IOSSheet } from '../components/ios/IOSSheet';
import { WishlistFormSheet } from '../components/wishlist/WishlistFormSheet';

interface WishlistPageProps {
  onDataChanged: () => void;
}

const PRIORITY_COLOR: Record<string, string> = {
  High: '#FF3B30',
  Medium: '#FF9500',
  Low: '#8E8E93',
};

export const WishlistPage: React.FC<WishlistPageProps> = ({ onDataChanged }) => {
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'priority' | 'cost_desc' | 'cost_asc' | 'name'>('priority');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<WishlistItem | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<WishlistItem | null>(null);

  // Mark Purchased modal
  const [buyingItem, setBuyingItem] = useState<WishlistItem | null>(null);
  const [actualCost, setActualCost] = useState('');
  const [vendor, setVendor] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [buying, setBuying] = useState(false);

  const { formatCurrency, getOptionsForScope, getOptionColor, settings } = useSettings();
  const { showToast } = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.getWishlist();
      setItems(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load wishlist', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const roles = getOptionsForScope('wishlist_role');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((i) => {
      if (roleFilter !== 'All' && i.role !== roleFilter) return false;
      if (priorityFilter !== 'All' && i.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        i.name.toLowerCase().includes(q) ||
        i.brand.toLowerCase().includes(q) ||
        i.model.toLowerCase().includes(q) ||
        i.role.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q)
      );
    });

    const pOrder: Record<string, number> = { High: 0, Medium: 1, Low: 2 };
    return [...list].sort((a, b) => {
      if (sortBy === 'cost_desc') return (b.estimated_cost ?? 0) - (a.estimated_cost ?? 0);
      if (sortBy === 'cost_asc') return (a.estimated_cost ?? 0) - (b.estimated_cost ?? 0);
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return (pOrder[a.priority] ?? 1) - (pOrder[b.priority] ?? 1);
    });
  }, [items, search, roleFilter, priorityFilter, sortBy]);

  const activeBudget = useMemo(
    () =>
      items
        .filter((i) => i.status !== 'Purchased')
        .reduce((acc, i) => acc + (i.estimated_cost ?? 0), 0),
    [items]
  );

  const readyToBuyBudget = useMemo(
    () =>
      items
        .filter((i) => i.status === 'Ready to Buy')
        .reduce((acc, i) => acc + (i.estimated_cost ?? 0), 0),
    [items]
  );

  const handleSave = async (payload: Partial<WishlistItem>) => {
    if (editing) {
      const updated = await api.updateWishlistItem(editing.id, payload);
      setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      showToast('Wishlist item updated');
    } else {
      const created = await api.createWishlistItem(payload);
      setItems((prev) => [created, ...prev]);
      showToast('Added to wishlist');
    }
    onDataChanged();
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    await api.deleteWishlistItem(confirmDelete.id);
    setItems((prev) => prev.filter((i) => i.id !== confirmDelete.id));
    setConfirmDelete(null);
    showToast('Removed from wishlist');
    onDataChanged();
  };

  const handleConfirmPurchase = async () => {
    if (!buyingItem) return;
    setBuying(true);
    try {
      const res = await api.markWishlistPurchased(buyingItem.id, {
        actual_cost: actualCost.trim() === '' ? undefined : Number(actualCost),
        vendor: vendor.trim(),
        purchase_date: purchaseDate,
      });
      setItems((prev) => prev.map((i) => (i.id === buyingItem.id ? res.wishlist_item : i)));
      setBuyingItem(null);
      showToast('Marked purchased & added to History');
      onDataChanged();
    } finally {
      setBuying(false);
    }
  };

  return (
    <div className="pb-24 md:pb-10">
      <PageHeader
        title="Wishlist"
        subtitle="Plan future homelab upgrades, add custom roles, and convert items to Purchase History in one tap."
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search name, role, brand, model, or notes…"
        primaryActionLabel="Add Item"
        onPrimaryAction={() => {
          setEditing(null);
          setFormOpen(true);
        }}
      />

      <div className="mx-auto max-w-6xl px-4 sm:px-8 pt-5 space-y-5">
        {/* Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="ios-card p-4">
            <div className="text-[12px] font-medium text-ios-secondary">Wishlist Items</div>
            <div className="mt-1 text-[22px] font-bold tabular-nums text-ios-label">
              {items.filter((i) => i.status !== 'Purchased').length}
            </div>
          </div>
          <div className="ios-card p-4">
            <div className="text-[12px] font-medium text-ios-secondary">Total Planned Budget</div>
            <div className="mt-1 text-[22px] font-bold tabular-nums text-ios-pink">
              {formatCurrency(activeBudget)}
            </div>
          </div>
          <div className="ios-card p-4">
            <div className="text-[12px] font-medium text-ios-secondary">Ready to Buy</div>
            <div className="mt-1 text-[22px] font-bold tabular-nums text-ios-green">
              {formatCurrency(readyToBuyBudget)}
            </div>
          </div>
          <div className="ios-card p-4">
            <div className="text-[12px] font-medium text-ios-secondary">High Priority</div>
            <div className="mt-1 text-[22px] font-bold tabular-nums text-ios-red">
              {items.filter((i) => i.priority === 'High' && i.status !== 'Purchased').length}
            </div>
          </div>
        </div>

        {/* Role & Priority Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRoleFilter('All')}
            className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ios-press ${
              roleFilter === 'All'
                ? 'bg-ios-label text-ios-surface'
                : 'bg-ios-surface text-ios-secondary border border-ios-separator hover:text-ios-label'
            }`}
          >
            All Roles ({items.length})
          </button>
          {roles.map((r) => {
            const count = items.filter((i) => i.role === r.label).length;
            if (count === 0 && roleFilter !== r.label) return null;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setRoleFilter(r.label)}
                className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ios-press ${
                  roleFilter === r.label
                    ? 'bg-ios-blue text-white'
                    : 'bg-ios-surface text-ios-secondary border border-ios-separator hover:text-ios-label'
                }`}
              >
                {r.label} ({count})
              </button>
            );
          })}

          <div className="ml-auto flex items-center gap-2">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="rounded-full bg-ios-surface border border-ios-separator px-3.5 py-1.5 text-[13px] font-medium text-ios-label focus:outline-none focus:ring-2 focus:ring-ios-blue"
            >
              <option value="All">All Priorities</option>
              <option value="High">High Priority</option>
              <option value="Medium">Medium Priority</option>
              <option value="Low">Low Priority</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="rounded-full bg-ios-surface border border-ios-separator px-3.5 py-1.5 text-[13px] font-medium text-ios-label focus:outline-none focus:ring-2 focus:ring-ios-blue"
            >
              <option value="priority">Sort: Priority</option>
              <option value="cost_desc">Sort: Cost (High → Low)</option>
              <option value="cost_asc">Sort: Cost (Low → High)</option>
              <option value="name">Sort: Name</option>
            </select>
          </div>
        </div>

        {/* Wishlist Cards Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="ios-card h-40 animate-pulse bg-ios-surface" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="ios-card p-10 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-ios-fill text-ios-secondary">
              <Bookmark className="h-6 w-6" />
            </div>
            <h3 className="text-[17px] font-semibold text-ios-label">Wishlist is Empty</h3>
            <p className="text-[14px] text-ios-secondary">
              Add switches, routers, GPUs, 3D printers, or custom categories like Zigbee Hub.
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
              Add Wishlist Item
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((item) => {
              const isPurchased = item.status === 'Purchased';
              return (
                <div
                  key={item.id}
                  className={`ios-card p-5 flex flex-col justify-between gap-4 ${
                    isPurchased ? 'opacity-70' : ''
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <IOSBadge label={item.role} color={getOptionColor('wishlist_role', item.role)} />
                          <IOSBadge
                            label={item.priority}
                            color={PRIORITY_COLOR[item.priority] ?? '#8E8E93'}
                          />
                          <IOSBadge
                            label={item.status}
                            color={getOptionColor('wishlist_status', item.status)}
                            dot
                          />
                        </div>
                        <h3 className="mt-2 text-[17px] font-bold text-ios-label leading-snug">
                          {item.name}
                        </h3>
                        {(item.brand || item.model) && (
                          <div className="text-[13px] text-ios-secondary">
                            {[item.brand, item.model].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-[20px] font-bold tabular-nums text-ios-label">
                          {formatCurrency(item.estimated_cost)}
                        </div>
                      </div>
                    </div>

                    {item.description && (
                      <p className="text-[13px] text-ios-secondary leading-relaxed">
                        {item.description}
                      </p>
                    )}

                    {item.custom_fields.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {item.custom_fields.map((cf, idx) => (
                          <span
                            key={idx}
                            className="rounded-md bg-ios-fill px-2 py-0.5 text-[11px] text-ios-secondary"
                          >
                            {cf.key}: <strong className="text-ios-label">{cf.value}</strong>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-ios-separator pt-3">
                    <div className="flex items-center gap-2">
                      {!isPurchased ? (
                        <button
                          type="button"
                          onClick={() => {
                            setBuyingItem(item);
                            setActualCost(item.estimated_cost !== null ? String(item.estimated_cost) : '');
                            setVendor('');
                            setPurchaseDate(new Date().toISOString().slice(0, 10));
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full bg-ios-green/15 px-3 py-1.5 text-[12px] font-semibold text-ios-green hover:bg-ios-green/25 ios-press"
                        >
                          <ShoppingCart className="h-3.5 w-3.5" />
                          Mark Purchased
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-ios-green">
                          <CheckCircle2 className="h-4 w-4" />
                          Purchased
                        </span>
                      )}

                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-full bg-ios-fill px-3 py-1.5 text-[12px] font-medium text-ios-blue hover:bg-ios-blue/10 ios-press"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Link
                        </a>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(item);
                          setFormOpen(true);
                        }}
                        className="rounded-full p-2 text-ios-secondary hover:bg-ios-fill hover:text-ios-label"
                        aria-label="Edit item"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(item)}
                        className="rounded-full p-2 text-ios-red hover:bg-ios-red/10"
                        aria-label="Delete item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <WishlistFormSheet
        open={formOpen}
        initialItem={editing}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
      />

      <IOSSheet
        open={!!buyingItem}
        onClose={() => setBuyingItem(null)}
        title="Mark as Purchased"
        subtitle={buyingItem?.name}
        primaryLabel="Confirm Purchase"
        onPrimary={handleConfirmPurchase}
        primaryLoading={buying}
      >
        <div className="ios-card p-4 space-y-3.5">
          <p className="text-[13px] text-ios-secondary">
            This will mark the wishlist item as <strong>Purchased</strong> and automatically log it in your{' '}
            <strong>Purchase & Sold History</strong>.
          </p>
          <div>
            <label className="block text-[12px] font-medium text-ios-secondary mb-1">
              Actual Cost ({settings.currency_symbol})
            </label>
            <input
              type="number"
              step="0.01"
              value={actualCost}
              onChange={(e) => setActualCost(e.target.value)}
              className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] tabular-nums text-ios-label focus:outline-none focus:ring-2 focus:ring-ios-blue"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Purchase Date
              </label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[14px] text-ios-label focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Vendor
              </label>
              <input
                type="text"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="e.g. Ubiquiti Store, Amazon"
                className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[14px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
            </div>
          </div>
        </div>
      </IOSSheet>

      <IOSConfirmDialog
        open={!!confirmDelete}
        title="Delete Wishlist Item?"
        message={`Remove "${confirmDelete?.name}" from your wishlist?`}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
};
