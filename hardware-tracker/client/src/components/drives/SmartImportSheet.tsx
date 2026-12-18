import React, { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Copy, FileUp, HardDrive, Terminal } from 'lucide-react';
import { api } from '../../api/client';
import type { SmartInspectResult, StorageDrive } from '../../types';
import { IOSSheet } from '../ios/IOSSheet';
import { IOSSwitch } from '../ios/IOSSwitch';
import { IOSSelect } from '../ios/IOSSelect';
import { useToast } from '../../contexts/ToastContext';

interface SmartImportSheetProps {
  open: boolean;
  drive: StorageDrive | null;
  onClose: () => void;
  onImport: (driveId: string, rawPayload: string, autoFill: boolean, driveIndex?: number) => Promise<void>;
}

const COMMANDS = [
  {
    os: 'Proxmox / Linux (Recommended JSON)',
    cmd: 'smartctl -a -j /dev/sda > smart.json',
    note: 'For NVMe drives use /dev/nvme0n1. Requires smartmontools (apt install smartmontools).',
  },
  {
    os: 'Proxmox / Linux (Plain Text)',
    cmd: 'smartctl -a /dev/sda > smart.txt',
    note: 'Works if your smartmontools version is older and lacks -j.',
  },
  {
    os: 'Windows (CrystalDiskInfo)',
    cmd: 'Edit → Copy (or File → Save text)',
    note: 'Open CrystalDiskInfo, select your drive, press Ctrl+C, and paste directly below.',
  },
  {
    os: 'macOS',
    cmd: 'brew install smartmontools && smartctl -a -j /dev/disk0',
    note: 'Copy the JSON output and paste below.',
  },
];

export const SmartImportSheet: React.FC<SmartImportSheetProps> = ({
  open,
  drive,
  onClose,
  onImport,
}) => {
  const [rawPayload, setRawPayload] = useState('');
  const [autoFill, setAutoFill] = useState(true);
  const [showGuide, setShowGuide] = useState(true);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [inspectResult, setInspectResult] = useState<SmartInspectResult | null>(null);
  const [selectedDriveIndex, setSelectedDriveIndex] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    if (!open) {
      setInspectResult(null);
      setSelectedDriveIndex(0);
      return;
    }
    const trimmed = rawPayload.trim();
    if (!trimmed) {
      setInspectResult(null);
      setSelectedDriveIndex(0);
      return;
    }
    const timer = setTimeout(() => {
      api
        .inspectSmartPayload(trimmed, drive?.id)
        .then((res) => {
          setInspectResult(res);
          setSelectedDriveIndex(res.recommendedIndex);
        })
        .catch(() => {
          setInspectResult(null);
        });
    }, 250);
    return () => clearTimeout(timer);
  }, [rawPayload, open, drive?.id]);

  const handleFile = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawPayload(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const copyCmd = async (text: string, idx: number) => {
    await navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    showToast('Command copied', 'info');
    setTimeout(() => setCopiedIdx(null), 1500);
  };

  const handleSubmit = async () => {
    if (!drive || !rawPayload.trim()) return;
    setSaving(true);
    try {
      await onImport(
        drive.id,
        rawPayload,
        autoFill,
        inspectResult && inspectResult.count > 1 ? selectedDriveIndex : undefined
      );
      setRawPayload('');
      setInspectResult(null);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <IOSSheet
      open={open}
      onClose={onClose}
      title="Import SMART Data"
      subtitle={drive ? `${drive.name}${drive.model ? ` · ${drive.model}` : ''}` : ''}
      primaryLabel="Parse & Save"
      onPrimary={handleSubmit}
      primaryDisabled={!rawPayload.trim()}
      primaryLoading={saving}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        {/* How to Generate SMART Data Guide */}
        <div className="ios-card overflow-hidden">
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-ios-fill/40 transition-colors"
          >
            <span className="flex items-center gap-2 text-[14px] font-semibold text-ios-label">
              <Terminal className="h-4 w-4 text-ios-blue" />
              How to Generate SMART Data (smartctl & CrystalDiskInfo)
            </span>
            {showGuide ? (
              <ChevronDown className="h-4 w-4 text-ios-secondary" />
            ) : (
              <ChevronRight className="h-4 w-4 text-ios-secondary" />
            )}
          </button>

          {showGuide && (
            <div className="border-t border-ios-separator px-4 py-3 space-y-3 bg-ios-fill/25">
              {COMMANDS.map((item, idx) => (
                <div key={item.os} className="space-y-1">
                  <div className="text-[12px] font-semibold text-ios-secondary">{item.os}</div>
                  <div className="flex items-center justify-between gap-2 rounded-[10px] bg-ios-surface border border-ios-separator px-3 py-2">
                    <code className="text-[12px] font-mono text-ios-label overflow-x-auto">
                      {item.cmd}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyCmd(item.cmd, idx)}
                      className="shrink-0 rounded-md p-1.5 text-ios-blue hover:bg-ios-blue/10 ios-press"
                      aria-label="Copy command"
                    >
                      {copiedIdx === idx ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                  <div className="text-[11px] text-ios-secondary">{item.note}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* File Upload Dropzone */}
        <label className="ios-card flex flex-col items-center justify-center gap-2 border-dashed border-2 border-ios-separator p-5 cursor-pointer hover:border-ios-blue/50 transition-colors">
          <FileUp className="h-6 w-6 text-ios-blue" />
          <span className="text-[14px] font-medium text-ios-label">
            Upload <code className="font-mono text-[13px]">.json</code> or{' '}
            <code className="font-mono text-[13px]">.txt</code> SMART export
          </span>
          <span className="text-[12px] text-ios-secondary">
            Supports smartctl JSON, smartctl plain text, and CrystalDiskInfo text
          </span>
          <input
            type="file"
            accept=".json,.txt,.log"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
          />
        </label>

        {/* Paste Textarea */}
        <div className="ios-card p-4 space-y-3">
          <label className="block text-[12px] font-medium text-ios-secondary">
            Or Paste Raw Output Directly
          </label>
          <textarea
            rows={7}
            value={rawPayload}
            onChange={(e) => setRawPayload(e.target.value)}
            placeholder='Paste output from "smartctl -a -j /dev/sda", "smartctl -a", or CrystalDiskInfo…'
            className="w-full rounded-[12px] bg-ios-fill p-3 text-[12px] font-mono text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
          />

          {inspectResult && inspectResult.count > 1 && (
            <div className="rounded-[14px] border border-ios-blue/35 bg-ios-blue/10 p-3.5 space-y-2.5">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-ios-blue">
                <HardDrive className="h-4 w-4 shrink-0" />
                <span>
                  Detected {inspectResult.count} drives in CrystalDiskInfo paste — select which drive to import:
                </span>
              </div>
              <IOSSelect
                value={String(selectedDriveIndex)}
                onChange={(val) => setSelectedDriveIndex(Number(val))}
                options={inspectResult.candidates.map((c) => {
                  const cap =
                    c.capacity_gb && c.capacity_gb >= 1000
                      ? `${Number.isInteger(c.capacity_gb / 1000) ? c.capacity_gb / 1000 : (c.capacity_gb / 1000).toFixed(1)} TB`
                      : c.capacity_gb
                      ? `${Math.round(c.capacity_gb)} GB`
                      : null;
                  const details = [
                    cap,
                    c.temperature_c !== null ? `${c.temperature_c}°C` : null,
                    c.power_on_hours !== null ? `${c.power_on_hours.toLocaleString()}h` : null,
                    c.serial_number ? `S/N ${c.serial_number}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  return {
                    value: String(c.index),
                    label: `(${c.index + 1}) ${c.model || 'Unknown Drive'}`,
                    sublabel: details || undefined,
                  };
                })}
              />
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <div>
              <div className="text-[14px] font-medium text-ios-label">Auto-fill drive metadata</div>
              <div className="text-[12px] text-ios-secondary">
                Update Model, Serial Number, and Capacity from parsed SMART data
              </div>
            </div>
            <IOSSwitch checked={autoFill} onChange={setAutoFill} label="Auto-fill drive metadata" />
          </div>
        </div>
      </div>
    </IOSSheet>
  );
};
