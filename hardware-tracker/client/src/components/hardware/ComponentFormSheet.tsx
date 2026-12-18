import React, { useEffect, useState } from 'react';
import type { CustomFieldItem, NodeComponent, Transaction } from '../../types';
import { IOSSheet } from '../ios/IOSSheet';
import { IOSSelect } from '../ios/IOSSelect';
import { CreatableSelect } from '../ios/CreatableSelect';
import { CustomFieldsEditor } from '../ios/CustomFieldsEditor';
import { useSettings } from '../../contexts/SettingsContext';

interface ComponentFormSheetProps {
  open: boolean;
  nodeName: string;
  initialComponent: NodeComponent | null;
  transactions: Transaction[];
  onClose: () => void;
  onSave: (payload: Partial<NodeComponent> & { linked_transaction_id?: string | null }) => Promise<void>;
}

export const ComponentFormSheet: React.FC<ComponentFormSheetProps> = ({
  open,
  nodeName,
  initialComponent,
  transactions,
  onClose,
  onSave,
}) => {
  const { formatCurrency } = useSettings();
  const [category, setCategory] = useState('CPU');
  const [modelSpec, setModelSpec] = useState('');
  const [summary, setSummary] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [linkedTxId, setLinkedTxId] = useState('');
  const [customFields, setCustomFields] = useState<CustomFieldItem[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialComponent) {
      setCategory(initialComponent.category);
      setModelSpec(initialComponent.model_spec);
      setSummary(initialComponent.summary);
      setQuantity(initialComponent.quantity || 1);
      setLinkedTxId(initialComponent.linked_transactions?.[0]?.id ?? '');
      setCustomFields(initialComponent.custom_fields ?? []);
    } else {
      setCategory('CPU');
      setModelSpec('');
      setSummary('');
      setQuantity(1);
      setLinkedTxId('');
      setCustomFields([]);
    }
  }, [open, initialComponent]);

  const handleSubmit = async () => {
    if (!category.trim()) return;
    setSaving(true);
    try {
      await onSave({
        category: category.trim(),
        model_spec: modelSpec.trim(),
        summary: summary.trim(),
        quantity: Math.max(1, quantity),
        linked_transaction_id: linkedTxId || null,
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
      title={initialComponent ? 'Edit Component' : 'Add Component'}
      subtitle={nodeName}
      primaryLabel={initialComponent ? 'Save' : 'Add'}
      onPrimary={handleSubmit}
      primaryDisabled={!category.trim()}
      primaryLoading={saving}
    >
      <div className="space-y-4">
        <div className="ios-card p-4 space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Component Category *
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

          <div>
            <label className="block text-[12px] font-medium text-ios-secondary mb-1">
              Model / Spec Description
            </label>
            <input
              type="text"
              value={modelSpec}
              onChange={(e) => setModelSpec(e.target.value)}
              placeholder="e.g. Intel Core i5-8500 (Coffee Lake, 3.0–4.1 GHz)"
              className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-ios-secondary mb-1">
              Summary Highlight
            </label>
            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="e.g. 6 cores / 6 threads, 32GB, 1TB"
              className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
            />
          </div>
        </div>

        <div className="ios-card p-4 space-y-2">
          <label className="block text-[12px] font-semibold uppercase tracking-wider text-ios-secondary">
            Linked Purchase Record
          </label>
          <IOSSelect
            searchable
            value={linkedTxId}
            onChange={setLinkedTxId}
            options={[
              { value: '', label: 'Not linked to a purchase' },
              ...transactions.map((tx) => ({
                value: tx.id,
                label: `${tx.item_name} — ${formatCurrency(tx.cost * tx.quantity)}`,
                sublabel: [
                  tx.purchase_date,
                  tx.vendor,
                  tx.linked_node_name ? `Linked: ${tx.linked_node_name}` : '',
                ]
                  .filter(Boolean)
                  .join(' · '),
              })),
            ]}
          />
        </div>

        <div className="ios-card p-4">
          <CustomFieldsEditor entityType="component" fields={customFields} onChange={setCustomFields} />
        </div>
      </div>
    </IOSSheet>
  );
};
