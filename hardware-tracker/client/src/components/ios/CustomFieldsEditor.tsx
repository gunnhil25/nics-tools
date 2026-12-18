import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useSettings } from '../../contexts/SettingsContext';
import type { CustomFieldDef, CustomFieldItem } from '../../types';

interface CustomFieldsEditorProps {
  entityType: CustomFieldDef['entity_type'];
  fields: CustomFieldItem[];
  onChange: (fields: CustomFieldItem[]) => void;
}

export const CustomFieldsEditor: React.FC<CustomFieldsEditorProps> = ({
  entityType,
  fields,
  onChange,
}) => {
  const { getFieldDefsForEntity } = useSettings();
  const defs = getFieldDefsForEntity(entityType);

  const getFieldValue = (key: string) => fields.find((f) => f.key === key)?.value ?? '';

  const setTemplateFieldValue = (key: string, value: string) => {
    const idx = fields.findIndex((f) => f.key === key);
    if (idx >= 0) {
      const next = [...fields];
      next[idx] = { key, value };
      onChange(next);
    } else {
      onChange([...fields, { key, value }]);
    }
  };

  const templateKeys = new Set(defs.map((d) => d.field_name));
  const adHocFields = fields
    .map((f, index) => ({ ...f, index }))
    .filter((f) => !templateKeys.has(f.key));

  const addAdHoc = () => {
    onChange([...fields, { key: '', value: '' }]);
  };

  const updateAdHoc = (index: number, patch: Partial<CustomFieldItem>) => {
    const next = [...fields];
    next[index] = { ...next[index], ...patch };
    onChange(next);
  };

  const removeAdHoc = (index: number) => {
    onChange(fields.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-semibold uppercase tracking-wider text-ios-secondary">
          Custom Variables
        </span>
        <button
          type="button"
          onClick={addAdHoc}
          className="inline-flex items-center gap-1 rounded-full bg-ios-blue/10 px-2.5 py-1 text-[12px] font-medium text-ios-blue hover:bg-ios-blue/15 ios-press"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Variable
        </button>
      </div>

      {/* Reusable Section Templates from Settings */}
      {defs.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {defs.map((def) => (
            <div key={def.id} className="space-y-1">
              <label className="block text-[12px] font-medium text-ios-secondary">
                {def.field_name}
                {def.unit ? ` (${def.unit})` : ''}
              </label>
              <input
                type={def.field_type === 'number' ? 'number' : def.field_type === 'date' ? 'date' : 'text'}
                value={getFieldValue(def.field_name)}
                onChange={(e) => setTemplateFieldValue(def.field_name, e.target.value)}
                placeholder={`Enter ${def.field_name.toLowerCase()}…`}
                className="w-full rounded-[10px] bg-ios-fill px-3 py-2 text-[14px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
            </div>
          ))}
        </div>
      )}

      {/* Ad-hoc key/value custom variables */}
      {adHocFields.length > 0 && (
        <div className="space-y-2">
          {adHocFields.map((item) => (
            <div key={item.index} className="flex items-center gap-2">
              <input
                type="text"
                value={item.key}
                onChange={(e) => updateAdHoc(item.index, { key: e.target.value })}
                placeholder="Variable name (e.g. TDP)"
                className="w-2/5 rounded-[10px] bg-ios-fill px-3 py-2 text-[14px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
              <input
                type="text"
                value={item.value}
                onChange={(e) => updateAdHoc(item.index, { value: e.target.value })}
                placeholder="Value (e.g. 65W)"
                className="flex-1 rounded-[10px] bg-ios-fill px-3 py-2 text-[14px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
              />
              <button
                type="button"
                onClick={() => removeAdHoc(item.index)}
                className="rounded-[10px] p-2 text-ios-red hover:bg-ios-red/10 ios-press"
                aria-label="Remove custom variable"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {defs.length === 0 && adHocFields.length === 0 && (
        <p className="text-[12px] text-ios-secondary">
          Add ad-hoc key/value variables here, or define reusable ones in Settings.
        </p>
      )}
    </div>
  );
};
