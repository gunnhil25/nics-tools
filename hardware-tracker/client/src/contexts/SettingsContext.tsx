import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';
import type { AppSettings, CustomFieldDef, CustomOption } from '../types';

interface SettingsContextValue {
  settings: AppSettings;
  options: CustomOption[];
  fieldDefs: CustomFieldDef[];
  loading: boolean;
  refreshAll: () => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  getOptionsForScope: (scope: string) => CustomOption[];
  getOptionColor: (scope: string, label: string) => string;
  addCustomOption: (scope: string, label: string, color?: string) => Promise<CustomOption>;
  getFieldDefsForEntity: (entityType: CustomFieldDef['entity_type']) => CustomFieldDef[];
  formatCurrency: (amount: number | null | undefined) => string;
}

const DEFAULT_SETTINGS: AppSettings = {
  currency_symbol: '$',
  currency_code: 'AUD',
  theme: 'system',
  compact_tables: 'false',
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [options, setOptions] = useState<CustomOption[]>([]);
  const [fieldDefs, setFieldDefs] = useState<CustomFieldDef[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshAll = useCallback(async () => {
    try {
      const [s, opts, defs] = await Promise.all([api.getSettings(), api.getOptions(), api.getFieldDefs()]);
      setSettings({ ...DEFAULT_SETTINGS, ...s });
      setOptions(opts);
      setFieldDefs(defs);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const updateSettings = async (patch: Partial<AppSettings>) => {
    const updated = await api.updateSettings(patch);
    setSettings({ ...DEFAULT_SETTINGS, ...updated });
  };

  const getOptionsForScope = useCallback(
    (scope: string) => options.filter((o) => o.scope === scope),
    [options]
  );

  const getOptionColor = useCallback(
    (scope: string, label: string) => {
      const found = options.find((o) => o.scope === scope && o.label.toLowerCase() === label.toLowerCase());
      return found?.color ?? '#007AFF';
    },
    [options]
  );

  const addCustomOption = async (scope: string, label: string, color = '#007AFF') => {
    const created = await api.createOption({ scope, label, color });
    setOptions((prev) => {
      if (prev.some((o) => o.id === created.id)) return prev;
      return [...prev, created];
    });
    return created;
  };

  const getFieldDefsForEntity = useCallback(
    (entityType: CustomFieldDef['entity_type']) => fieldDefs.filter((d) => d.entity_type === entityType),
    [fieldDefs]
  );

  const formatCurrency = useCallback(
    (amount: number | null | undefined) => {
      if (amount === null || amount === undefined || Number.isNaN(amount)) return '—';
      const sym = settings.currency_symbol || '$';
      const abs = Math.abs(amount).toLocaleString(undefined, {
        minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
        maximumFractionDigits: 2,
      });
      return amount < 0 ? `-${sym}${abs}` : `${sym}${abs}`;
    },
    [settings.currency_symbol]
  );

  return (
    <SettingsContext.Provider
      value={{
        settings,
        options,
        fieldDefs,
        loading,
        refreshAll,
        updateSettings,
        getOptionsForScope,
        getOptionColor,
        addCustomOption,
        getFieldDefsForEntity,
        formatCurrency,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
