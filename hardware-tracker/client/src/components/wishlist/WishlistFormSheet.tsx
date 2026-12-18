import React, { useEffect, useState } from 'react';
import type { CustomFieldItem, WishlistItem } from '../../types';
import { IOSSheet } from '../ios/IOSSheet';
import { CreatableSelect } from '../ios/CreatableSelect';
import { IOSSegmentedControl } from '../ios/IOSSegmentedControl';
import { CustomFieldsEditor } from '../ios/CustomFieldsEditor';
import { useSettings } from '../../contexts/SettingsContext';

interface WishlistFormSheetProps {
  open: boolean;
  initialItem: WishlistItem | null;
  onClose: () => void;
  onSave: (payload: Partial<WishlistItem>) => Promise<void>;
}

export const WishlistFormSheet: React.FC<WishlistFormSheetProps> = ({
  open,
  initialItem,
  onClose,
  onSave,
}) => {
  const { settings } = useSettings();
  const [name, setName] = useState('');
  const [role, setRole] = useState('Core Switch');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [estimatedCost, setEstimatedCost] = useState('');
  const [priority, setPriority] = useState<'High' | 'Medium' | 'Low'>('Medium');
  const [status, setStatus] = useState('Researching');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [customFields, setCustomFields] = useState<CustomFieldItem[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialItem) {
      setName(initialItem.name);
      setRole(initialItem.role);
      setBrand(initialItem.brand);
      setModel(initialItem.model);
      setEstimatedCost(
        initialItem.estimated_cost !== null && initialItem.estimated_cost !== undefined
          ? String(initialItem.estimated_cost)
          : ''
      );
      setPriority(initialItem.priority);
      setStatus(initialItem.status);
      setUrl(initialItem.url);
      setDescription(initialItem.description);
      setCustomFields(initialItem.custom_fields ?? []);
    } else {
      setName('');
      setRole('Core Switch');
      setBrand('');
      setModel('');
      setEstimatedCost('');
      setPriority('Medium');
      setStatus('Researching');
      setUrl('');
      setDescription('');
      setCustomFields([]);
    }
  }, [open, initialItem]);

  const handleSubmit = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        role,
        brand: brand.trim(),
        model: model.trim(),
        estimated_cost: estimatedCost.trim() === '' ? null : Number(estimatedCost),
        priority,
        status,
        url: url.trim(),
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
      title={initialItem ? 'Edit Wishlist Item' : 'Add to Wishlist'}
      primaryLabel={initialItem ? 'Save' : 'Add Item'}
      onPrimary={handleSubmit}
      primaryDisabled={!name.trim()}
      primaryLoading={saving}
    >
      <div className="space-y-4">
        <div className="ios-card p-4 space-y-3.5">
          <div>
            <label className="block text-[12px] font-medium text-ios-secondary mb-1">
              Hardware Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. UniFi Pro Max 16 PoE"
              className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Role / Category (type to add custom, e.g. Zigbee Hub)
              </label>
              <CreatableSelect scope="wishlist_role" value={role} onChange={setRole} />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Status
              </label>
              <CreatableSelect scope="wishlist_status" value={status} onChange={setStatus} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Brand
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Ubiquiti, Bambu Lab"
                className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Model
              </label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="e.g. USW-Pro-Max-16-PoE"
                className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Estimated Cost ({settings.currency_symbol})
              </label>
              <input
                type="number"
                step="0.01"
                value={estimatedCost}
                onChange={(e) => setEstimatedCost(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] tabular-nums text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Priority
              </label>
              <IOSSegmentedControl
                value={priority}
                onChange={setPriority}
                className="w-full grid grid-cols-3"
                options={[
                  { value: 'High', label: 'High' },
                  { value: 'Medium', label: 'Medium' },
                  { value: 'Low', label: 'Low' },
                ]}
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-ios-secondary mb-1">
              Product / Review URL
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://…"
              className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[14px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-ios-secondary mb-1">
              Description / Notes
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Why you want it, alternatives considered, specs…"
              className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[14px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue resize-none"
            />
          </div>
        </div>

        <div className="ios-card p-4">
          <CustomFieldsEditor entityType="wishlist" fields={customFields} onChange={setCustomFields} />
        </div>
      </div>
    </IOSSheet>
  );
};
