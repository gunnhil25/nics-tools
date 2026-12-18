import React, { useEffect, useState } from 'react';
import type { CustomFieldItem, HardwareNode, StorageDrive } from '../../types';
import { IOSSheet } from '../ios/IOSSheet';
import { CreatableSelect } from '../ios/CreatableSelect';
import { CustomFieldsEditor } from '../ios/CustomFieldsEditor';

interface DriveFormSheetProps {
  open: boolean;
  initialDrive: StorageDrive | null;
  nodes: HardwareNode[];
  onClose: () => void;
  onSave: (payload: Partial<StorageDrive>) => Promise<void>;
}

export const DriveFormSheet: React.FC<DriveFormSheetProps> = ({
  open,
  initialDrive,
  nodes,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [model, setModel] = useState('');
  const [driveType, setDriveType] = useState('NVMe SSD');
  const [iface, setIface] = useState('NVMe PCIe');
  const [capacityGb, setCapacityGb] = useState('');
  const [capacityLabel, setCapacityLabel] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [assignedNodeId, setAssignedNodeId] = useState('');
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
      setStatus(initialDrive.status);
      setDescription(initialDrive.description);
      setCustomFields(initialDrive.custom_fields ?? []);
    } else {
      setName('');
      setModel('');
      setDriveType('NVMe SSD');
      setIface('NVMe PCIe');
      setCapacityGb('');
      setCapacityLabel('');
      setSerialNumber('');
      setAssignedNodeId('');
      setStatus('In Use');
      setDescription('');
      setCustomFields([]);
    }
  }, [open, initialDrive]);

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
              <select
                value={assignedNodeId}
                onChange={(e) => setAssignedNodeId(e.target.value)}
                className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] text-ios-label focus:outline-none focus:ring-2 focus:ring-ios-blue"
              >
                <option value="">Unassigned / Portable</option>
                {nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </select>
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

        <div className="ios-card p-4">
          <CustomFieldsEditor entityType="drive" fields={customFields} onChange={setCustomFields} />
        </div>
      </div>
    </IOSSheet>
  );
};
