import React, { useEffect, useState } from 'react';
import type { CustomFieldItem, HardwareNode, StorageDrive, Transaction } from '../../types';
import { IOSSheet } from '../ios/IOSSheet';
import { IOSSelect } from '../ios/IOSSelect';
import { CreatableSelect } from '../ios/CreatableSelect';
import { CustomFieldsEditor } from '../ios/CustomFieldsEditor';
import { useSettings } from '../../contexts/SettingsContext';

interface DriveFormSheetProps {
  open: boolean;
  initialDrive: StorageDrive | null;
  prefill?: Partial<StorageDrive> | null;
  nodes: HardwareNode[];
  transactions: Transaction[];
  onClose: () => void;
  onSave: (payload: Partial<StorageDrive>) => Promise<void>;
}

export const DriveFormSheet: React.FC<DriveFormSheetProps> = ({
  open,
  initialDrive,
  prefill,
  nodes,
  transactions,
  onClose,
  onSave,
}) => {
  const { formatCurrency } = useSettings();
  const [name, setName] = useState('');
  const [model, setModel] = useState('');
  const [driveType, setDriveType] = useState('NVMe SSD');
  const [iface, setIface] = useState('NVMe PCIe');
  const [capacityGb, setCapacityGb] = useState('');
  const [capacityLabel, setCapacityLabel] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [assignedNodeId, setAssignedNodeId] = useState('');
  const [linkedTxId, setLinkedTxId] = useState('');
  const [status, setStatus] = useState('In Use');
  const [description, setDescription] = useState('');
  const [customFields, setCustomFields] = useState<CustomFieldItem[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialDrive) {
      setName(initialDrive.name);
      setModel(initialDrive.model);
      setDriveType(initialDrive.drive_type);
      setIface(initialDrive.interface);
      setCapacityGb(initialDrive.capacity_gb ? String(initialDrive.capacity_gb) : '');
      setCapacityLabel(initialDrive.capacity_label);
      setSerialNumber(initialDrive.serial_number);
      setAssignedNodeId(initialDrive.assigned_node_id ?? '');
      setLinkedTxId(initialDrive.linked_transaction_id ?? '');
      setStatus(initialDrive.status);
      setDescription(initialDrive.description);
      setCustomFields(initialDrive.custom_fields ?? []);
    } else if (prefill) {
      setName(prefill.name ?? '');
      setModel(prefill.model ?? '');
      setDriveType(prefill.drive_type ?? 'NVMe SSD');
      setIface(prefill.interface ?? 'NVMe PCIe');
      setCapacityGb(prefill.capacity_gb ? String(prefill.capacity_gb) : '');
      setCapacityLabel(prefill.capacity_label ?? '');
      setSerialNumber(prefill.serial_number ?? '');
      setAssignedNodeId(prefill.assigned_node_id ?? '');
      setLinkedTxId(prefill.linked_transaction_id ?? '');
      setStatus(prefill.status ?? 'In Use');
      setDescription(prefill.description ?? '');
      setCustomFields(prefill.custom_fields ?? []);
    } else {
      setName('');
      setModel('');
      setDriveType('NVMe SSD');
      setIface('NVMe PCIe');
      setCapacityGb('');
      setCapacityLabel('');
      setSerialNumber('');
      setAssignedNodeId('');
      setLinkedTxId('');
      setStatus('In Use');
      setDescription('');
      setCustomFields([]);
    }
  }, [open, initialDrive, prefill]);

  const handleSubmit = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        model: model.trim(),
        drive_type: driveType,
        interface: iface,
        capacity_gb: Number(capacityGb) || 0,
        capacity_label: capacityLabel.trim(),
        serial_number: serialNumber.trim(),
        assigned_node_id: assignedNodeId || null,
        linked_transaction_id: linkedTxId || null,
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
      title={initialDrive ? 'Edit Storage Drive' : 'New Storage Drive'}
      primaryLabel={initialDrive ? 'Save' : 'Add Drive'}
      onPrimary={handleSubmit}
      primaryDisabled={!name.trim()}
      primaryLoading={saving}
    >
      <div className="space-y-4">
        <div className="ios-card p-4 space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Drive Name / Label *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Proxmox Boot NVMe"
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
                placeholder="e.g. Samsung SSD 980 1TB"
                className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Drive Type
              </label>
              <CreatableSelect scope="drive_type" value={driveType} onChange={setDriveType} />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Interface
              </label>
              <CreatableSelect scope="drive_interface" value={iface} onChange={setIface} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Capacity (GB)
              </label>
              <input
                type="number"
                value={capacityGb}
                onChange={(e) => setCapacityGb(e.target.value)}
                placeholder="e.g. 1000 or 8000"
                className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] tabular-nums text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Display Size
              </label>
              <input
                type="text"
                value={capacityLabel}
                onChange={(e) => setCapacityLabel(e.target.value)}
                placeholder="Auto (e.g. 1 TB)"
                className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Status
              </label>
              <CreatableSelect scope="drive_status" value={status} onChange={setStatus} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Assigned Node
              </label>
              <IOSSelect
                value={assignedNodeId}
                onChange={setAssignedNodeId}
                options={[
                  { value: '', label: 'Unassigned / Portable' },
                  ...nodes.map((n) => ({
                    value: n.id,
                    label: n.name,
                    sublabel: n.node_role || n.node_type,
                  })),
                ]}
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Serial Number
              </label>
              <input
                type="text"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                placeholder="Optional"
                className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[14px] font-mono text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-ios-secondary mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Usage, partition layout, or enclosure info…"
              className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[14px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue resize-none"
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
                label: `${tx.item_name} — ${formatCurrency(tx.cost)}`,
                sublabel: [tx.purchase_date, tx.vendor].filter(Boolean).join(' · ') || undefined,
              })),
            ]}
          />
        </div>

        <div className="ios-card p-4">
          <CustomFieldsEditor entityType="drive" fields={customFields} onChange={setCustomFields} />
        </div>
      </div>
    </IOSSheet>
  );
};
