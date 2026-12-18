import type {
  AppSettings,
  CustomFieldDef,
  CustomOption,
  DashboardData,
  HardwareNode,
  NodeComponent,
  SmartInspectResult,
  SmartSnapshot,
  StorageDrive,
  Transaction,
  TransactionSubitem,
  WishlistItem,
} from '../types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    let msg = `Request failed (${res.status})`;
    try {
      const parsed = JSON.parse(text);
      if (parsed.error) msg = parsed.error;
    } catch {
      if (text) msg = text;
    }
    throw new Error(msg);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  getDashboard: () => request<DashboardData>('/api/dashboard'),

  // Nodes & Components
  getNodes: () => request<HardwareNode[]>('/api/nodes'),
  createNode: (data: Partial<HardwareNode>) =>
    request<HardwareNode>('/api/nodes', { method: 'POST', body: JSON.stringify(data) }),
  updateNode: (id: string, data: Partial<HardwareNode>) =>
    request<HardwareNode>(`/api/nodes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteNode: (id: string) => request<void>(`/api/nodes/${id}`, { method: 'DELETE' }),
  reorderNodes: (orderedIds: string[]) =>
    request<{ ok: boolean }>('/api/nodes/reorder', {
      method: 'POST',
      body: JSON.stringify({ orderedIds }),
    }),

  createComponent: (
    nodeId: string,
    data: Partial<NodeComponent> & {
      linked_transaction_id?: string | null;
      linked_transaction_ids?: string[];
      linked_subitem_ids?: string[];
    }
  ) =>
    request<NodeComponent>(`/api/nodes/${nodeId}/components`, { method: 'POST', body: JSON.stringify(data) }),
  updateComponent: (
    id: string,
    data: Partial<NodeComponent> & {
      linked_transaction_id?: string | null;
      linked_transaction_ids?: string[];
      linked_subitem_ids?: string[];
    }
  ) =>
    request<NodeComponent>(`/api/components/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteComponent: (id: string) => request<void>(`/api/components/${id}`, { method: 'DELETE' }),
  reorderComponents: (nodeId: string, orderedIds: string[]) =>
    request<{ ok: boolean }>(`/api/nodes/${nodeId}/components/reorder`, {
      method: 'POST',
      body: JSON.stringify({ orderedIds }),
    }),

  // Purchase & Sold History
  getTransactions: () => request<Transaction[]>('/api/transactions'),
  createTransaction: (data: Partial<Transaction>) =>
    request<Transaction>('/api/transactions', { method: 'POST', body: JSON.stringify(data) }),
  updateTransaction: (id: string, data: Partial<Transaction>) =>
    request<Transaction>(`/api/transactions/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteTransaction: (id: string) => request<void>(`/api/transactions/${id}`, { method: 'DELETE' }),
  reorderTransactions: (orderedIds: string[]) =>
    request<{ ok: boolean }>('/api/transactions/reorder', {
      method: 'POST',
      body: JSON.stringify({ orderedIds }),
    }),
  createSubitem: (txId: string, data: Partial<TransactionSubitem>) =>
    request<TransactionSubitem>(`/api/transactions/${txId}/subitems`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateSubitem: (subId: string, data: Partial<TransactionSubitem>) =>
    request<TransactionSubitem>(`/api/transactions/subitems/${subId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteSubitem: (subId: string) =>
    request<void>(`/api/transactions/subitems/${subId}`, { method: 'DELETE' }),

  // Drives & SMART
  getDrives: () => request<StorageDrive[]>('/api/drives'),
  createDrive: (data: Partial<StorageDrive>) =>
    request<StorageDrive>('/api/drives', { method: 'POST', body: JSON.stringify(data) }),
  updateDrive: (id: string, data: Partial<StorageDrive>) =>
    request<StorageDrive>(`/api/drives/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteDrive: (id: string) => request<void>(`/api/drives/${id}`, { method: 'DELETE' }),
  getDriveSmart: (driveId: string) => request<SmartSnapshot[]>(`/api/drives/${driveId}/smart`),
  inspectSmartPayload: (rawPayload: string, driveId?: string) =>
    request<SmartInspectResult>('/api/smart/inspect', {
      method: 'POST',
      body: JSON.stringify({ rawPayload, driveId }),
    }),
  importDriveSmart: (driveId: string, rawPayload: string, autoFill: boolean, driveIndex?: number) =>
    request<SmartSnapshot>(`/api/drives/${driveId}/smart`, {
      method: 'POST',
      body: JSON.stringify({ rawPayload, autoFill, driveIndex }),
    }),
  deleteSmartSnapshot: (id: string) => request<void>(`/api/smart/${id}`, { method: 'DELETE' }),

  // Wishlist
  getWishlist: () => request<WishlistItem[]>('/api/wishlist'),
  createWishlistItem: (data: Partial<WishlistItem>) =>
    request<WishlistItem>('/api/wishlist', { method: 'POST', body: JSON.stringify(data) }),
  updateWishlistItem: (id: string, data: Partial<WishlistItem>) =>
    request<WishlistItem>(`/api/wishlist/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteWishlistItem: (id: string) => request<void>(`/api/wishlist/${id}`, { method: 'DELETE' }),
  markWishlistPurchased: (id: string, payload: { actual_cost?: number; purchase_date?: string; vendor?: string }) =>
    request<{ wishlist_item: WishlistItem; transaction: Transaction }>(`/api/wishlist/${id}/purchase`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Custom Options & Field Defs
  getOptions: (scope?: string) =>
    request<CustomOption[]>(scope ? `/api/options?scope=${encodeURIComponent(scope)}` : '/api/options'),
  createOption: (data: { scope: string; label: string; color?: string }) =>
    request<CustomOption>('/api/options', { method: 'POST', body: JSON.stringify(data) }),
  updateOption: (id: string, data: Partial<CustomOption>) =>
    request<CustomOption>(`/api/options/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteOption: (id: string) => request<void>(`/api/options/${id}`, { method: 'DELETE' }),

  getFieldDefs: (entityType?: string) =>
    request<CustomFieldDef[]>(
      entityType ? `/api/field-defs?entity_type=${encodeURIComponent(entityType)}` : '/api/field-defs'
    ),
  createFieldDef: (data: Partial<CustomFieldDef>) =>
    request<CustomFieldDef>('/api/field-defs', { method: 'POST', body: JSON.stringify(data) }),
  updateFieldDef: (id: string, data: Partial<CustomFieldDef>) =>
    request<CustomFieldDef>(`/api/field-defs/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteFieldDef: (id: string) => request<void>(`/api/field-defs/${id}`, { method: 'DELETE' }),

  // Settings & Data
  getSettings: () => request<AppSettings>('/api/settings'),
  updateSettings: (data: Partial<AppSettings>) =>
    request<AppSettings>('/api/settings', { method: 'PUT', body: JSON.stringify(data) }),
  exportBackup: () => request<Record<string, unknown>>('/api/export'),
  importBackup: (payload: Record<string, unknown>) =>
    request<{ ok: boolean }>('/api/import', { method: 'POST', body: JSON.stringify(payload) }),
  seedSampleData: () => request<{ inserted: boolean }>('/api/seed', { method: 'POST' }),
  resetAllData: () => request<{ ok: boolean }>('/api/reset', { method: 'POST' }),
};
