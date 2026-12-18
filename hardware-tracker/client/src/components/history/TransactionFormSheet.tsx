import React, { useEffect, useMemo, useState } from 'react';
import type { CustomFieldItem, HardwareNode, Transaction } from '../../types';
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
      setCustomFields([]);
    }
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

        {/* Card 3: Linked Active Hardware */}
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
