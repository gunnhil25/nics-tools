import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { CustomFieldItem, HardwareNode, Transaction } from '../../types';
import { IOSSheet } from '../ios/IOSSheet';
import { CreatableSelect } from '../ios/CreatableSelect';
import { CustomFieldsEditor } from '../ios/CustomFieldsEditor';
import { useSettings } from '../../contexts/SettingsContext';

interface NodeFormSheetProps {
  open: boolean;
  initialNode: HardwareNode | null;
  transactions: Transaction[];
  onLinkTransaction?: (txId: string, nodeId: string | null) => Promise<void>;
  onClose: () => void;
  onSave: (payload: Partial<HardwareNode>) => Promise<void>;
}

export const NodeFormSheet: React.FC<NodeFormSheetProps> = ({
  open,
  initialNode,
  transactions,
  onLinkTransaction,
  onClose,
  onSave,
}) => {
  const { formatCurrency } = useSettings();
  const [name, setName] = useState('');
  const [nodeRole, setNodeRole] = useState('');
  const [nodeType, setNodeType] = useState('Server');
  const [status, setStatus] = useState('Active');
  const [ipAddress, setIpAddress] = useState('');
  const [location, setLocation] = useState('');
  const [os, setOs] = useState('');
  const [notes, setNotes] = useState('');
  const [customFields, setCustomFields] = useState<CustomFieldItem[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialNode) {
      setName(initialNode.name);
      setNodeRole(initialNode.node_role ?? '');
      setNodeType(initialNode.node_type);
      setStatus(initialNode.status);
      setIpAddress(initialNode.ip_address);
      setLocation(initialNode.location);
      setOs(initialNode.os);
      setNotes(initialNode.notes);
      setCustomFields(initialNode.custom_fields ?? []);
    } else {
      setName('');
      setNodeRole('');
      setNodeType('Server');
      setStatus('Active');
      setIpAddress('');
      setLocation('');
      setOs('');
      setNotes('');
      setCustomFields([]);
    }
  }, [open, initialNode]);

  const handleSubmit = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        node_role: nodeRole.trim(),
        node_type: nodeType,
        status,
        ip_address: ipAddress.trim(),
        location: location.trim(),
        os: os.trim(),
        notes: notes.trim(),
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
      title={initialNode ? 'Edit Hardware Node' : 'New Hardware Node'}
      primaryLabel={initialNode ? 'Save' : 'Add Node'}
      onPrimary={handleSubmit}
      primaryDisabled={!name.trim()}
      primaryLoading={saving}
    >
      <div className="space-y-4">
        <div className="ios-card p-4 space-y-3.5">
          <div>
            <label className="block text-[12px] font-medium text-ios-secondary mb-1">
              Node Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. HP EliteDesk 800 G4 SFF, Lenovo P330 Tiny"
              className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-ios-secondary mb-1">
              Node Role
            </label>
            <input
              type="text"
              value={nodeRole}
              onChange={(e) => setNodeRole(e.target.value)}
              placeholder="e.g. OPNsense Router, Proxmox Host, NAS"
              className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Node Type
              </label>
              <CreatableSelect scope="node_type" value={nodeType} onChange={setNodeType} />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Status
              </label>
              <CreatableSelect scope="node_status" value={status} onChange={setStatus} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                IP Address / Hostname
              </label>
              <input
                type="text"
                value={ipAddress}
                onChange={(e) => setIpAddress(e.target.value)}
                placeholder="e.g. 10.0.10.20"
                className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] font-mono text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ios-secondary mb-1">
                Operating System / Firmware
              </label>
              <input
                type="text"
                value={os}
                onChange={(e) => setOs(e.target.value)}
                placeholder="e.g. Proxmox VE 8.3"
                className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-ios-secondary mb-1">
              Physical Location
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Closet 12U Rack, Desk Shelf"
              className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-ios-secondary mb-1">
              Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Role, VMs, or setup notes…"
              className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2.5 text-[15px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue resize-none"
            />
          </div>
        </div>

        {initialNode && onLinkTransaction && (
          <div className="ios-card p-4 space-y-3">
            <div className="text-[12px] font-semibold uppercase tracking-wider text-ios-secondary">
              Linked Node Purchases
            </div>
            {(initialNode.linked_transactions?.length ?? 0) > 0 && (
              <div className="space-y-1.5">
                {initialNode.linked_transactions!.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between rounded-[10px] bg-ios-fill/60 px-3 py-2 text-[13px]"
                  >
                    <span className="truncate font-medium text-ios-label">
                      {tx.item_name} — {formatCurrency(tx.cost * tx.quantity)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onLinkTransaction(tx.id, null)}
                      className="ml-2 rounded p-1 text-ios-secondary hover:text-ios-red"
                      title="Unlink purchase"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) onLinkTransaction(e.target.value, initialNode.id);
              }}
              className="w-full rounded-[12px] bg-ios-fill px-3.5 py-2 text-[13px] text-ios-label focus:outline-none focus:ring-2 focus:ring-ios-blue"
            >
              <option value="">+ Link a purchase record to this node…</option>
              {transactions
                .filter((tx) => tx.linked_node_id !== initialNode.id)
                .map((tx) => (
                  <option key={tx.id} value={tx.id}>
                    {tx.item_name} — {formatCurrency(tx.cost * tx.quantity)}
                    {tx.purchase_date ? ` (${tx.purchase_date})` : ''}
                  </option>
                ))}
            </select>
          </div>
        )}

        <div className="ios-card p-4">
          <CustomFieldsEditor entityType="node" fields={customFields} onChange={setCustomFields} />
        </div>
      </div>
    </IOSSheet>
  );
};
