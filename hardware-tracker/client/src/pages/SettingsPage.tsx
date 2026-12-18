import React, { useState } from 'react';
import { Download, Plus, RefreshCw, Sparkles, Trash2, Upload } from 'lucide-react';
import { api } from '../api/client';
import type { CustomFieldDef } from '../types';
import { useSettings } from '../contexts/SettingsContext';
import { useTheme } from '../contexts/ThemeContext';
import { useToast } from '../contexts/ToastContext';
import { PageHeader } from '../components/layout/PageHeader';
import { IOSSegmentedControl } from '../components/ios/IOSSegmentedControl';
import { IOSSwitch } from '../components/ios/IOSSwitch';
import { IOSConfirmDialog } from '../components/ios/IOSConfirmDialog';

interface SettingsPageProps {
  onDataChanged: () => void;
}

const OPTION_SCOPES = [
  { scope: 'wishlist_role', label: 'Wishlist Roles' },
  { scope: 'component_category', label: 'Component Categories' },
  { scope: 'node_type', label: 'Node Types' },
  { scope: 'node_status', label: 'Node Statuses' },
  { scope: 'drive_type', label: 'Drive Types' },
  { scope: 'drive_interface', label: 'Drive Interfaces' },
  { scope: 'drive_status', label: 'Drive Statuses' },
  { scope: 'purchase_category', label: 'Purchase Categories' },
  { scope: 'purchase_status', label: 'Purchase Statuses' },
  { scope: 'wishlist_status', label: 'Wishlist Statuses' },
];

const ENTITY_TYPES: Array<{ value: CustomFieldDef['entity_type']; label: string }> = [
  { value: 'node', label: 'Active Nodes' },
  { value: 'component', label: 'Node Components' },
  { value: 'transaction', label: 'Purchase History' },
  { value: 'drive', label: 'Storage Drives' },
  { value: 'wishlist', label: 'Wishlist' },
];

const PALETTE = ['#007AFF', '#34C759', '#5856D6', '#FF9500', '#FF2D55', '#AF52DE', '#5AC8FA', '#8E8E93'];

export const SettingsPage: React.FC<SettingsPageProps> = ({ onDataChanged }) => {
  const { settings, updateSettings, getOptionsForScope, getFieldDefsForEntity, refreshAll } = useSettings();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();

  // Custom Options state
  const [selectedScope, setSelectedScope] = useState('wishlist_role');
  const [newOptLabel, setNewOptLabel] = useState('');
  const [newOptColor, setNewOptColor] = useState('#007AFF');

  // Custom Field Defs state
  const [selectedEntity, setSelectedEntity] = useState<CustomFieldDef['entity_type']>('node');
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldType, setNewFieldType] = useState<CustomFieldDef['field_type']>('text');
  const [newFieldUnit, setNewFieldUnit] = useState('');

  const [confirmReset, setConfirmReset] = useState(false);

  const scopeOptions = getOptionsForScope(selectedScope);
  const entityDefs = getFieldDefsForEntity(selectedEntity);

  const handleAddOption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOptLabel.trim()) return;
    await api.createOption({ scope: selectedScope, label: newOptLabel.trim(), color: newOptColor });
    setNewOptLabel('');
    await refreshAll();
    showToast('Custom option added');
  };

  const handleDeleteOption = async (id: string) => {
    await api.deleteOption(id);
    await refreshAll();
    showToast('Option removed');
  };

  const handleAddFieldDef = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFieldName.trim()) return;
    await api.createFieldDef({
      entity_type: selectedEntity,
      field_name: newFieldName.trim(),
      field_type: newFieldType,
      unit: newFieldUnit.trim(),
    });
    setNewFieldName('');
    setNewFieldUnit('');
    await refreshAll();
    showToast('Custom variable template added');
  };

  const handleDeleteFieldDef = async (id: string) => {
    await api.deleteFieldDef(id);
    await refreshAll();
    showToast('Variable template removed');
  };

  const handleExport = async () => {
    const payload = await api.exportBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hardware-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup exported');
  };

  const handleImport = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        await api.importBackup(parsed);
        await refreshAll();
        onDataChanged();
        showToast('Backup restored successfully');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Invalid backup file', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleSeed = async () => {
    const res = await api.seedSampleData();
    if (res.inserted) {
      await refreshAll();
      onDataChanged();
      showToast('Sample homelab data loaded');
    } else {
      showToast('Clear existing nodes first to load sample data', 'info');
    }
  };

  const handleReset = async () => {
    await api.resetAllData();
    setConfirmReset(false);
    await refreshAll();
    onDataChanged();
    showToast('All hardware data cleared');
  };

  return (
    <div className="pb-24 md:pb-10">
      <PageHeader
        title="Settings"
        subtitle="Customize appearance, categories, reusable custom variables, and backups."
      />

      <div className="mx-auto max-w-4xl px-4 sm:px-8 pt-6 space-y-7">
        {/* Appearance & Preferences */}
        <section className="space-y-2">
          <h2 className="px-2 text-[12px] font-semibold uppercase tracking-wider text-ios-secondary">
            Appearance & Display
          </h2>
          <div className="ios-card divide-y divide-ios-separator">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
              <div>
                <div className="text-[15px] font-medium text-ios-label">Theme</div>
                <div className="text-[12px] text-ios-secondary">Match iOS/macOS or force Light/Dark</div>
              </div>
              <IOSSegmentedControl
                value={theme}
                onChange={(v) => {
                  setTheme(v);
                  updateSettings({ theme: v });
                }}
                options={[
                  { value: 'system', label: 'System' },
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' },
                ]}
              />
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3.5">
              <div>
                <div className="text-[15px] font-medium text-ios-label">Compact Tables</div>
                <div className="text-[12px] text-ios-secondary">Tighter row padding for dense hardware tables</div>
              </div>
              <IOSSwitch
                checked={settings.compact_tables === 'true'}
                onChange={(checked) => updateSettings({ compact_tables: String(checked) })}
                label="Compact Tables"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
              <div>
                <div className="text-[15px] font-medium text-ios-label">Currency</div>
                <div className="text-[12px] text-ios-secondary">Used across Purchase History & Wishlist</div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={4}
                  value={settings.currency_symbol}
                  onChange={(e) => updateSettings({ currency_symbol: e.target.value })}
                  className="w-16 rounded-[10px] bg-ios-fill px-3 py-1.5 text-center text-[14px] font-semibold text-ios-label focus:outline-none focus:ring-2 focus:ring-ios-blue"
                  aria-label="Currency symbol"
                />
                <input
                  type="text"
                  maxLength={6}
                  value={settings.currency_code}
                  onChange={(e) => updateSettings({ currency_code: e.target.value.toUpperCase() })}
                  className="w-20 rounded-[10px] bg-ios-fill px-3 py-1.5 text-center text-[14px] font-semibold text-ios-label focus:outline-none focus:ring-2 focus:ring-ios-blue"
                  aria-label="Currency code"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Custom Categories & Tags */}
        <section className="space-y-2">
          <h2 className="px-2 text-[12px] font-semibold uppercase tracking-wider text-ios-secondary">
            Custom Categories & Tags
          </h2>
          <div className="ios-card p-4 space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {OPTION_SCOPES.map((s) => (
                <button
                  key={s.scope}
                  type="button"
                  onClick={() => setSelectedScope(s.scope)}
                  className={`rounded-full px-3 py-1 text-[12px] font-medium transition-colors ios-press ${
                    selectedScope === s.scope
                      ? 'bg-ios-blue text-white'
                      : 'bg-ios-fill text-ios-secondary hover:text-ios-label'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleAddOption} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={newOptLabel}
                onChange={(e) => setNewOptLabel(e.target.value)}
                placeholder="Add new custom option (e.g. Zigbee Hub)…"
                className="flex-1 min-w-[200px] rounded-[12px] bg-ios-fill px-3.5 py-2 text-[14px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
              <div className="flex items-center gap-1.5 px-1">
                {PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewOptColor(c)}
                    className={`h-6 w-6 rounded-full transition-transform ${
                      newOptColor === c ? 'scale-110 ring-2 ring-offset-2 ring-ios-blue' : ''
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label={`Color ${c}`}
                  />
                ))}
              </div>
              <button
                type="submit"
                disabled={!newOptLabel.trim()}
                className="inline-flex items-center gap-1 rounded-full bg-ios-blue px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-40 ios-press"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            </form>

            <div className="flex flex-wrap gap-2 pt-1">
              {scopeOptions.map((opt) => (
                <div
                  key={opt.id}
                  className="inline-flex items-center gap-2 rounded-full border border-ios-separator bg-ios-fill/50 pl-3 pr-2 py-1 text-[13px]"
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: opt.color }} />
                  <span className="text-ios-label font-medium">{opt.label}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteOption(opt.id)}
                    className="rounded-full p-0.5 text-ios-secondary hover:text-ios-red"
                    aria-label={`Delete ${opt.label}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Custom Variables / Field Templates */}
        <section className="space-y-2">
          <h2 className="px-2 text-[12px] font-semibold uppercase tracking-wider text-ios-secondary">
            Custom Variables (Section Templates)
          </h2>
          <div className="ios-card p-4 space-y-4">
            <p className="text-[13px] text-ios-secondary">
              Define reusable custom fields (like <code className="font-mono">TDP</code>,{' '}
              <code className="font-mono">Rack Unit</code>, or <code className="font-mono">Warranty End</code>) that
              automatically appear in forms for that section.
            </p>

            <div className="flex flex-wrap gap-1.5">
              {ENTITY_TYPES.map((ent) => (
                <button
                  key={ent.value}
                  type="button"
                  onClick={() => setSelectedEntity(ent.value)}
                  className={`rounded-full px-3 py-1 text-[12px] font-medium transition-colors ios-press ${
                    selectedEntity === ent.value
                      ? 'bg-ios-blue text-white'
                      : 'bg-ios-fill text-ios-secondary hover:text-ios-label'
                  }`}
                >
                  {ent.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleAddFieldDef} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                value={newFieldName}
                onChange={(e) => setNewFieldName(e.target.value)}
                placeholder="Variable name (e.g. Idle Power)"
                className="sm:col-span-2 rounded-[12px] bg-ios-fill px-3.5 py-2 text-[14px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
              <select
                value={newFieldType}
                onChange={(e) => setNewFieldType(e.target.value as CustomFieldDef['field_type'])}
                className="rounded-[12px] bg-ios-fill px-3 py-2 text-[14px] text-ios-label focus:outline-none focus:ring-2 focus:ring-ios-blue"
              >
                <option value="text">Text</option>
                <option value="number">Number</option>
                <option value="date">Date</option>
                <option value="url">URL</option>
              </select>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newFieldUnit}
                  onChange={(e) => setNewFieldUnit(e.target.value)}
                  placeholder="Unit (W)"
                  className="w-full rounded-[12px] bg-ios-fill px-3 py-2 text-[14px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
                />
                <button
                  type="submit"
                  disabled={!newFieldName.trim()}
                  className="shrink-0 rounded-full bg-ios-blue px-3.5 py-2 text-[13px] font-semibold text-white disabled:opacity-40 ios-press"
                >
                  Add
                </button>
              </div>
            </form>

            {entityDefs.length === 0 ? (
              <div className="text-[13px] text-ios-secondary py-2">
                No custom variable templates defined for this section yet.
              </div>
            ) : (
              <div className="divide-y divide-ios-separator rounded-[12px] border border-ios-separator overflow-hidden">
                {entityDefs.map((def) => (
                  <div key={def.id} className="flex items-center justify-between px-3.5 py-2.5 text-[14px]">
                    <div>
                      <span className="font-medium text-ios-label">{def.field_name}</span>
                      <span className="ml-2 text-[12px] text-ios-secondary">
                        ({def.field_type}
                        {def.unit ? `, ${def.unit}` : ''})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteFieldDef(def.id)}
                      className="rounded p-1 text-ios-red hover:bg-ios-red/10"
                      aria-label={`Delete ${def.field_name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Data & Backups */}
        <section className="space-y-2">
          <h2 className="px-2 text-[12px] font-semibold uppercase tracking-wider text-ios-secondary">
            Data & Backup
          </h2>
          <div className="ios-card divide-y divide-ios-separator">
            <div className="flex items-center justify-between px-4 py-3.5">
              <div>
                <div className="text-[15px] font-medium text-ios-label">Export Full Backup</div>
                <div className="text-[12px] text-ios-secondary">Download all nodes, drives, SMART snapshots, and settings as JSON</div>
              </div>
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 rounded-full bg-ios-blue/10 px-3.5 py-1.5 text-[13px] font-semibold text-ios-blue hover:bg-ios-blue/15 ios-press"
              >
                <Download className="h-4 w-4" />
                Export JSON
              </button>
            </div>

            <div className="flex items-center justify-between px-4 py-3.5">
              <div>
                <div className="text-[15px] font-medium text-ios-label">Restore from Backup</div>
                <div className="text-[12px] text-ios-secondary">Replace current database with a previously exported JSON file</div>
              </div>
              <label className="inline-flex items-center gap-1.5 rounded-full bg-ios-fill px-3.5 py-1.5 text-[13px] font-semibold text-ios-label hover:bg-neutral-500/20 cursor-pointer ios-press">
                <Upload className="h-4 w-4" />
                Import JSON
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => handleImport(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>

            <div className="flex items-center justify-between px-4 py-3.5">
              <div>
                <div className="text-[15px] font-medium text-ios-label">Load Sample Homelab</div>
                <div className="text-[12px] text-ios-secondary">Populate example nodes, SMART data, and wishlist items</div>
              </div>
              <button
                type="button"
                onClick={handleSeed}
                className="inline-flex items-center gap-1.5 rounded-full bg-ios-indigo/10 px-3.5 py-1.5 text-[13px] font-semibold text-ios-indigo hover:bg-ios-indigo/15 ios-press"
              >
                <Sparkles className="h-4 w-4" />
                Load Sample
              </button>
            </div>

            <div className="flex items-center justify-between px-4 py-3.5">
              <div>
                <div className="text-[15px] font-medium text-ios-red">Reset All Hardware Data</div>
                <div className="text-[12px] text-ios-secondary">Clears nodes, drives, history, and wishlist (keeps custom categories)</div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-ios-red/10 px-3.5 py-1.5 text-[13px] font-semibold text-ios-red hover:bg-ios-red/15 ios-press"
              >
                <RefreshCw className="h-4 w-4" />
                Reset Data
              </button>
            </div>
          </div>
        </section>
      </div>

      <IOSConfirmDialog
        open={confirmReset}
        title="Reset All Data?"
        message="This will permanently delete all nodes, components, purchase records, drives, SMART snapshots, and wishlist items."
        confirmLabel="Reset"
        onConfirm={handleReset}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
};
