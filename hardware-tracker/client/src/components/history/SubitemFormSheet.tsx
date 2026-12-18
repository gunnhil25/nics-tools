import React, { useEffect, useMemo, useState } from 'react';
import type { HardwareNode, TransactionSubitem } from '../../types';
import { IOSSheet } from '../ios/IOSSheet';
import { IOSSelect } from '../ios/IOSSelect';
import { CreatableSelect } from '../ios/CreatableSelect';
import { useSettings } from '../../contexts/SettingsContext';

interface SubitemFormSheetProps {
  open: boolean;
  bundleName: string;
  initialSubitem: TransactionSubitem | null;
  nodes: HardwareNode[];
  onClose: () => void;
  onSave: (payload: Partial<TransactionSubitem>) => Promise<void>;
}

export const SubitemFormSheet: React.FC<SubitemFormSheetProps> = ({
  open,
  bundleName,
  initialSubitem,
  nodes,
  onClose,
  onSave,
}) => {
  const { settings } = useSettings();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('CPU');
  const [quantity, setQuantity] = useState(1);
  const [status, setStatus] = useState('Owned');
  const [soldPrice, setSoldPrice] = useState('');
  const [soldDate, setSoldDate] = useState('');
  const [buyerNotes, setBuyerNotes] = useState('');
  const [linkedNodeId, setLinkedNodeId] = useState('');
  const [linkedComponentId, setLinkedComponentId] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialSubitem) {
      setName(initialSubitem.name);
      setCategory(initialSubitem.category);
      setQuantity(initialSubitem.quantity || 1);
      setStatus(initialSubitem.status);
      setSoldPrice(
        initialSubitem.sold_price !== null && initialSubitem.sold_price !== undefined
          ? String(initialSubitem.sold_price)
          : ''
      );
      setSoldDate(initialSubitem.sold_date);
      setBuyerNotes(initialSubitem.buyer_notes);
      setLinkedNodeId(initialSubitem.linked_node_id ?? '');
      setLinkedComponentId(initialSubitem.linked_component_id ?? '');
    } else {
      setName('');
      setCategory('CPU');
      setQuantity(1);
      setStatus('Owned');
      setSoldPrice('');
      setSoldDate('');
      setBuyerNotes('');
      setLinkedNodeId('');
      setLinkedComponentId('');
    }
  }, [open, initialSubitem]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === linkedNodeId) ?? null,
    [nodes, linkedNodeId]
  );

  const handleSubmit = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        category,
        quantity: Math.max(1, quantity),
        status,
        sold_price: soldPrice.trim() === '' ? null : Number(soldPrice),
        sold_date: soldDate,
        buyer_notes: buyerNotes.trim(),
        linked_node_id: status === 'Sold' ? null : linkedNodeId || null,
        linked_component_id:
          status === 'Sold' ? null : linkedNodeId && linkedComponentId ? linkedComponentId : null,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <IOSSheet
      open={open}
      onClose={onClose}
      title={initialSubitem ? 'Edit Included Part' : 'Add Included Part'}
      subtitle={bundleName}
      primaryLabel={initialSubitem ? 'Save' : 'Add Part'}
      onPrimary={handleSubmit}
      primaryDisabled={!name.trim()}
      primaryLoading={saving}
      maxWidth="max-w-xl"
    >
      <div className="space-y-4">
        <div className="ios-card p-4 space-y-3.5">
          <div>
            <label className="block text-[12px] font-medium text-ios-secondary mb-1">
              Part Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. SK Hynix 16GB DDR4, SanDisk 256GB NVMe SSD"
              className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Category
              </label>
              <CreatableSelect scope="component_category" value={category} onChange={setCategory} />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Quantity
              </label>
              <input
                type="number"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] tabular-nums text-ios-label focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Status
              </label>
              <CreatableSelect scope="purchase_status" value={status} onChange={setStatus} />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Sold Price ({settings.currency_symbol})
              </label>
              <input
                type="number"
                step="0.01"
                value={soldPrice}
                onChange={(e) => {
                  setSoldPrice(e.target.value);
                  if (e.target.value.trim() !== '' && status === 'Owned') {
                    setStatus('Sold');
                  }
                }}
                placeholder="Optional"
                className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] tabular-nums text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[12px] font-medium text-ios-secondary">
                  Sold Date
                </label>
                <button
                  type="button"
                  onClick={() => setSoldDate(new Date().toISOString().slice(0, 10))}
                  className="text-[11px] font-semibold text-ios-blue hover:underline leading-none"
                >
                  Today
                </button>
              </div>
              <input
                type="date"
                value={soldDate}
                onChange={(e) => setSoldDate(e.target.value)}
                className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[14px] text-ios-label focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-ios-secondary mb-1">
              Notes / Buyer
            </label>
            <input
              type="text"
              value={buyerNotes}
              onChange={(e) => setBuyerNotes(e.target.value)}
              placeholder="e.g. Sold on Facebook Marketplace, moved to NAS…"
              className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[14px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
            />
          </div>
        </div>

        <div className="ios-card p-4 space-y-3">
          <div className="text-[12px] font-semibold uppercase tracking-wider text-ios-secondary">
            Current Location (Active Hardware)
          </div>
          {status === 'Sold' ? (
            <p className="text-[13px] text-ios-secondary">
              Marked as <strong>Sold</strong> — any active hardware link will be cleared when saved.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                  Node
                </label>
                <IOSSelect
                  searchable
                  value={linkedNodeId}
                  onChange={(val) => {
                    setLinkedNodeId(val);
                    setLinkedComponentId('');
                  }}
                  options={[
                    { value: '', label: 'Spare / Unassigned' },
                    ...nodes.map((n) => ({
                      value: n.id,
                      label: n.name,
                      sublabel: n.node_role || n.node_type,
                    })),
                  ]}
                />
              </div>

              {selectedNode && (
                <div>
                  <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                    Component (Optional)
                  </label>
                  <IOSSelect
                    searchable
                    value={linkedComponentId}
                    onChange={setLinkedComponentId}
                    options={[
                      { value: '', label: 'Whole Node' },
                      ...selectedNode.components.map((c) => ({
                        value: c.id,
                        label: `${c.category} — ${c.model_spec || c.summary || 'No spec'}`,
                      })),
                    ]}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </IOSSheet>
  );
};
