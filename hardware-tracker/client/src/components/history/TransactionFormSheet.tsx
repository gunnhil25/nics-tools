import React, { useEffect, useState } from 'react';
import type { CustomFieldItem, Transaction } from '../../types';
import { IOSSheet } from '../ios/IOSSheet';
import { CreatableSelect } from '../ios/CreatableSelect';
import { CustomFieldsEditor } from '../ios/CustomFieldsEditor';
import { useSettings } from '../../contexts/SettingsContext';

interface TransactionFormSheetProps {
  open: boolean;
  initialTx: Transaction | null;
  onClose: () => void;
  onSave: (payload: Partial<Transaction>) => Promise<void>;
}

export const TransactionFormSheet: React.FC<TransactionFormSheetProps> = ({
  open,
  initialTx,
  onClose,
  onSave,
}) => {
  const { settings } = useSettings();
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState('Server / PC');
  const [quantity, setQuantity] = useState(1);
  const [cost, setCost] = useState('');
  const [soldPrice, setSoldPrice] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [soldDate, setSoldDate] = useState('');
  const [vendor, setVendor] = useState('');
  const [status, setStatus] = useState('Owned');
  const [description, setDescription] = useState('');
  const [customFields, setCustomFields] = useState<CustomFieldItem[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialTx) {
      setItemName(initialTx.item_name);
      setCategory(initialTx.category);
      setQuantity(initialTx.quantity || 1);
      setCost(String(initialTx.cost ?? ''));
      setSoldPrice(initialTx.sold_price !== null && initialTx.sold_price !== undefined ? String(initialTx.sold_price) : '');
      setPurchaseDate(initialTx.purchase_date);
      setSoldDate(initialTx.sold_date);
      setVendor(initialTx.vendor);
      setStatus(initialTx.status);
      setDescription(initialTx.description);
      setCustomFields(initialTx.custom_fields ?? []);
    } else {
      setItemName('');
      setCategory('Server / PC');
      setQuantity(1);
      setCost('');
      setSoldPrice('');
      setPurchaseDate(new Date().toISOString().slice(0, 10));
      setSoldDate('');
      setVendor('');
      setStatus('Owned');
      setDescription('');
      setCustomFields([]);
    }
  }, [open, initialTx]);

  const handleSubmit = async () => {
    if (!itemName.trim()) return;
    setSaving(true);
    try {
      await onSave({
        item_name: itemName.trim(),
        category,
        quantity: Math.max(1, quantity),
        cost: Number(cost) || 0,
        sold_price: soldPrice.trim() === '' ? null : Number(soldPrice),
        purchase_date: purchaseDate,
        sold_date: soldDate,
        vendor: vendor.trim(),
        status,
        description: description.trim(),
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
    >
      <div className="space-y-4">
        <div className="ios-card p-4 space-y-3.5">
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

          <div className="grid grid-cols-3 gap-3">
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
                Unit Cost ({settings.currency_symbol})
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                Sold Date
              </label>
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

        <div className="ios-card p-4">
          <CustomFieldsEditor entityType="transaction" fields={customFields} onChange={setCustomFields} />
        </div>
      </div>
    </IOSSheet>
  );
};
