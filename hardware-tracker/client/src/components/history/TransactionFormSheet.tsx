import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { CustomFieldItem, HardwareNode, Transaction, TransactionSubitem } from '../../types';
import { IOSSheet } from '../ios/IOSSheet';
import { IOSSelect } from '../ios/IOSSelect';
import { IOSSegmentedControl } from '../ios/IOSSegmentedControl';
import { CreatableSelect } from '../ios/CreatableSelect';
import { CustomFieldsEditor } from '../ios/CustomFieldsEditor';
import { useSettings } from '../../contexts/SettingsContext';

interface TransactionFormSheetProps {
  open: boolean;
  initialTx: Transaction | null;
  nodes: HardwareNode[];
  onClose: () => void;
  onSave: (payload: Partial<Transaction>) => Promise<void>;
}

export const TransactionFormSheet: React.FC<TransactionFormSheetProps> = ({
  open,
  initialTx,
  nodes,
  onClose,
  onSave,
}) => {
  const { settings, formatCurrency } = useSettings();
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState('Server / PC');
  const [quantity, setQuantity] = useState(1);
  const [cost, setCost] = useState('');
  const [costMode, setCostMode] = useState<'total' | 'unit'>('total');
  const [soldPrice, setSoldPrice] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [soldDate, setSoldDate] = useState('');
  const [vendor, setVendor] = useState('');
  const [status, setStatus] = useState('Owned');
  const [description, setDescription] = useState('');
  const [linkedNodeId, setLinkedNodeId] = useState('');
  const [linkedComponentId, setLinkedComponentId] = useState('');
  const [subitems, setSubitems] = useState<Array<Partial<TransactionSubitem>>>([]);
  const [draftSubName, setDraftSubName] = useState('');
  const [draftSubCategory, setDraftSubCategory] = useState('CPU');
  const [draftSubQty, setDraftSubQty] = useState(1);
  const [customFields, setCustomFields] = useState<CustomFieldItem[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialTx) {
      setItemName(initialTx.item_name);
      setCategory(initialTx.category);
      setQuantity(initialTx.quantity || 1);
      setCost(String(initialTx.cost ?? ''));
      setCostMode('total');
      setSoldPrice(
        initialTx.sold_price !== null && initialTx.sold_price !== undefined
          ? String(initialTx.sold_price)
          : ''
      );
      setPurchaseDate(initialTx.purchase_date);
      setSoldDate(initialTx.sold_date);
      setVendor(initialTx.vendor);
      setStatus(initialTx.status);
      setDescription(initialTx.description);
      setLinkedNodeId(initialTx.linked_node_id ?? '');
      setLinkedComponentId(initialTx.linked_component_id ?? '');
      setSubitems(initialTx.subitems ?? []);
      setCustomFields(initialTx.custom_fields ?? []);
    } else {
      setItemName('');
      setCategory('Server / PC');
      setQuantity(1);
      setCost('');
      setCostMode('total');
      setSoldPrice('');
      setPurchaseDate('');
      setSoldDate('');
      setVendor('');
      setStatus('Owned');
      setDescription('');
      setLinkedNodeId('');
      setLinkedComponentId('');
      setSubitems([]);
      setCustomFields([]);
    }
    setDraftSubName('');
    setDraftSubCategory('CPU');
    setDraftSubQty(1);
  }, [open, initialTx]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === linkedNodeId) ?? null,
    [nodes, linkedNodeId]
  );

  const handleCostModeChange = (nextMode: 'total' | 'unit') => {
    if (nextMode === costMode) return;
    const num = Number(cost);
    const qty = Math.max(1, quantity);
    if (cost.trim() !== '' && !Number.isNaN(num) && qty > 1) {
      const converted = nextMode === 'unit' ? num / qty : num * qty;
      setCost(String(Math.round(converted * 100) / 100));
    }
    setCostMode(nextMode);
  };

  const handleSubmit = async () => {
    if (!itemName.trim()) return;
    setSaving(true);
    const qty = Math.max(1, quantity);
    const rawCost = Number(cost) || 0;
    const finalTotalCost = costMode === 'unit' ? Math.round(rawCost * qty * 100) / 100 : rawCost;
    try {
      await onSave({
        item_name: itemName.trim(),
        category,
        quantity: qty,
        cost: finalTotalCost,
        sold_price: soldPrice.trim() === '' ? null : Number(soldPrice),
        purchase_date: purchaseDate,
        sold_date: soldDate,
        vendor: vendor.trim(),
        status,
        description: description.trim(),
        linked_node_id: linkedNodeId || null,
        linked_component_id: linkedNodeId && linkedComponentId ? linkedComponentId : null,
        subitems: subitems as TransactionSubitem[],
        custom_fields: customFields.filter((f) => f.key.trim() || f.value.trim()),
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
      title={initialTx ? 'Edit Purchase Record' : 'New Purchase Record'}
      primaryLabel={initialTx ? 'Save' : 'Add Record'}
      onPrimary={handleSubmit}
      primaryDisabled={!itemName.trim()}
      primaryLoading={saving}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Card 1: Item Details */}
        <div className="ios-card p-4 space-y-3.5">
          <div className="text-[12px] font-semibold uppercase tracking-wider text-ios-secondary">
            Item Details
          </div>

          <div>
            <label className="block text-[12px] font-medium text-ios-secondary mb-1">
              Item Name *
            </label>
            <input
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g. HP EliteDesk 800 G4 SFF"
              className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Category
              </label>
              <CreatableSelect scope="purchase_category" value={category} onChange={setCategory} />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Status
              </label>
              <CreatableSelect scope="purchase_status" value={status} onChange={setStatus} />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-ios-secondary mb-1">
              Short Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Condition, upgrade notes, or reason sold…"
              className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[14px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue resize-none"
            />
          </div>
        </div>

        {/* Card 2: Pricing & Dates */}
        <div className="ios-card p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-ios-secondary">
              Pricing & Dates
            </span>
            <IOSSegmentedControl
              value={costMode}
              onChange={handleCostModeChange}
              options={[
                { value: 'total', label: 'Total Cost' },
                { value: 'unit', label: 'Per Unit' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                {costMode === 'total' ? 'Total Cost' : 'Unit Cost'} ({settings.currency_symbol})
              </label>
              <input
                type="number"
                step="0.01"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] tabular-nums text-ios-label focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Sold Price ({settings.currency_symbol})
              </label>
              <input
                type="number"
                step="0.01"
                value={soldPrice}
                onChange={(e) => setSoldPrice(e.target.value)}
                placeholder="Optional"
                className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] tabular-nums text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
            </div>
          </div>

          {quantity > 1 && Number(cost) > 0 && (
            <div className="rounded-[10px] bg-ios-fill/55 px-3 py-1.5 text-[12px] text-ios-secondary tabular-nums">
              {costMode === 'total'
                ? `${quantity} items · ≈ ${formatCurrency(Number(cost) / quantity)} each`
                : `${quantity} × ${formatCurrency(Number(cost))} = ${formatCurrency(Number(cost) * quantity)} total`}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[12px] font-medium text-ios-secondary">
                  Purchase Date
                </label>
                <button
                  type="button"
                  onClick={() => setPurchaseDate(new Date().toISOString().slice(0, 10))}
                  className="text-[11px] font-semibold text-ios-blue hover:underline leading-none"
                >
                  Today
                </button>
              </div>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[14px] text-ios-label focus:outline-none focus:ring-2 focus:ring-ios-blue"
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
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Vendor / Buyer
              </label>
              <input
                type="text"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="eBay, Amazon…"
                className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[14px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
            </div>
          </div>
        </div>

        {/* Card 3: Bundle / Included Parts */}
        <div className="ios-card p-4 space-y-3">
          <div>
            <div className="text-[12px] font-semibold uppercase tracking-wider text-ios-secondary">
              Bundle / Included Parts (Optional)
            </div>
            <p className="text-[12px] text-ios-secondary mt-0.5">
              Bought a used PC or bundle? List its included parts so you can move them between PCs or sell them individually.
            </p>
          </div>

          {subitems.length > 0 && (
            <div className="space-y-1.5">
              {subitems.map((sub, idx) => (
                <div
                  key={sub.id ?? `draft-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-[10px] bg-ios-fill/60 px-3 py-2 text-[13px]"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-ios-label">{sub.name}</span>
                    <span className="ml-2 text-[11px] text-ios-secondary">
                      {sub.category}
                      {(sub.quantity ?? 1) > 1 ? ` ×${sub.quantity}` : ''}
                      {sub.sold_price !== null && sub.sold_price !== undefined
                        ? ` · Sold ${formatCurrency(sub.sold_price)}`
                        : sub.linked_node_name
                        ? ` · ${sub.linked_node_name}`
                        : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubitems((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded p-1 text-ios-secondary hover:text-ios-red"
                    aria-label="Remove part"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
            <input
              type="text"
              value={draftSubName}
              onChange={(e) => setDraftSubName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && draftSubName.trim()) {
                  e.preventDefault();
                  setSubitems((prev) => [
                    ...prev,
                    { name: draftSubName.trim(), category: draftSubCategory, quantity: draftSubQty, status: 'Owned' },
                  ]);
                  setDraftSubName('');
                  setDraftSubQty(1);
                }
              }}
              placeholder="Part name (e.g. SK Hynix 16GB DDR4)"
              className="sm:col-span-6 rounded-[10px] bg-ios-fill px-3 py-2 text-[13px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
            />
            <div className="sm:col-span-3">
              <CreatableSelect
                scope="component_category"
                compact
                value={draftSubCategory}
                onChange={setDraftSubCategory}
              />
            </div>
            <input
              type="number"
              min={1}
              value={draftSubQty}
              onChange={(e) => setDraftSubQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className="sm:col-span-1 rounded-[10px] bg-ios-fill px-2 py-2 text-center text-[13px] tabular-nums text-ios-label focus:outline-none focus:ring-2 focus:ring-ios-blue"
              title="Quantity"
            />
            <button
              type="button"
              disabled={!draftSubName.trim()}
              onClick={() => {
                if (!draftSubName.trim()) return;
                setSubitems((prev) => [
                  ...prev,
                  { name: draftSubName.trim(), category: draftSubCategory, quantity: draftSubQty, status: 'Owned' },
                ]);
                setDraftSubName('');
                setDraftSubQty(1);
              }}
              className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-[10px] bg-ios-blue/15 px-3 py-2 text-[12px] font-semibold text-ios-blue hover:bg-ios-blue/25 disabled:opacity-40 ios-press"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
        </div>

        {/* Card 4: Linked Active Hardware */}
        <div className="ios-card p-4 space-y-3">
          <div className="text-[12px] font-semibold uppercase tracking-wider text-ios-secondary">
            Linked Active Hardware
          </div>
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
                  { value: '', label: 'Unlinked' },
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
                    { value: '', label: 'Whole Node (no specific component)' },
                    ...selectedNode.components.map((c) => ({
                      value: c.id,
                      label: `${c.category} — ${c.model_spec || c.summary || 'No spec'}`,
                      sublabel: c.summary || undefined,
                    })),
                  ]}
                />
              </div>
            )}
          </div>
        </div>

        {/* Card 4: Custom Variables */}
        <div className="ios-card p-4">
          <CustomFieldsEditor entityType="transaction" fields={customFields} onChange={setCustomFields} />
        </div>
      </div>
    </IOSSheet>
  );
};
