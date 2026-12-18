export type PageTab = 'dashboard' | 'hardware' | 'history' | 'drives' | 'wishlist' | 'settings';

export interface CustomFieldItem {
  key: string;
  value: string;
}

export interface CustomOption {
  id: string;
  scope: string;
  label: string;
  color: string;
  sort_order: number;
  created_at: string;
}

export interface CustomFieldDef {
  id: string;
  entity_type: 'node' | 'component' | 'transaction' | 'drive' | 'wishlist';
  field_name: string;
  field_type: 'text' | 'number' | 'url' | 'date';
  unit: string;
  sort_order: number;
  created_at: string;
}

export interface LinkedTransactionSummary {
  id: string;
  item_name: string;
  cost: number;
  quantity: number;
  sold_price: number | null;
  purchase_date: string;
  vendor: string;
  status: string;
}

export interface LinkedSubitemSummary {
  id: string;
  transaction_id: string;
  name: string;
  category: string;
  quantity: number;
  status: string;
  bundle_name: string;
  bundle_cost: number;
  purchase_date: string;
  vendor: string;
}

export interface NodeComponent {
  id: string;
  node_id: string;
  category: string;
  model_spec: string;
  summary: string;
  quantity: number;
  custom_fields: CustomFieldItem[];
  linked_transactions?: LinkedTransactionSummary[];
  linked_subitems?: LinkedSubitemSummary[];
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface HardwareNode {
  id: string;
  name: string;
  node_role: string;
  node_type: string;
  status: string;
  ip_address: string;
  location: string;
  os: string;
  notes: string;
  custom_fields: CustomFieldItem[];
  linked_transactions?: LinkedTransactionSummary[];
  linked_subitems?: LinkedSubitemSummary[];
  total_linked_cost?: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
  components: NodeComponent[];
}

export interface TransactionSubitem {
  id: string;
  transaction_id: string;
  name: string;
  category: string;
  quantity: number;
  sold_price: number | null;
  sold_date: string;
  buyer_notes: string;
  status: string;
  linked_node_id: string | null;
  linked_component_id: string | null;
  linked_node_name?: string | null;
  linked_component_category?: string | null;
  linked_component_spec?: string | null;
  linked_drives?: Array<{ id: string; name: string }>;
  sort_order: number;
}

export interface Transaction {
  id: string;
  item_name: string;
  category: string;
  quantity: number;
  cost: number;
  sold_price: number | null;
  purchase_date: string;
  sold_date: string;
  vendor: string;
  status: string;
  description: string;
  linked_node_id: string | null;
  linked_component_id: string | null;
  linked_node_name?: string | null;
  linked_component_category?: string | null;
  linked_component_spec?: string | null;
  linked_drives?: Array<{ id: string; name: string }>;
  subitems?: TransactionSubitem[];
  subitems_sold_total?: number;
  effective_sold_price?: number | null;
  custom_fields: CustomFieldItem[];
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ParsedSmartAttribute {
  id: string;
  name: string;
  value: string;
  raw?: string;
}

export interface SmartSnapshot {
  id: string;
  drive_id: string;
  recorded_at: string;
  health_status: 'PASSED' | 'WARNING' | 'FAILED' | 'UNKNOWN';
  temperature_c: number | null;
  power_on_hours: number | null;
  power_cycle_count: number | null;
  wear_level_pct: number | null;
  reallocated_sectors: number | null;
  pending_sectors: number | null;
  data_units_written_tb: number | null;
  raw_format: string;
  raw_payload: string;
  parsed_attributes: ParsedSmartAttribute[];
}

export interface SmartInspectCandidate {
  index: number;
  model: string | null;
  serial_number: string | null;
  capacity_gb: number | null;
  health_status: 'PASSED' | 'WARNING' | 'FAILED' | 'UNKNOWN';
  temperature_c: number | null;
  power_on_hours: number | null;
  raw_format: string;
}

export interface SmartInspectResult {
  count: number;
  recommendedIndex: number;
  candidates: SmartInspectCandidate[];
}

export interface StorageDrive {
  id: string;
  name: string;
  model: string;
  drive_type: string;
  interface: string;
  capacity_gb: number;
  capacity_label: string;
  serial_number: string;
  assigned_node_id: string | null;
  assigned_node_name?: string | null;
  linked_transaction_id: string | null;
  linked_transaction_name?: string | null;
  linked_transaction_cost?: number | null;
  linked_transaction_date?: string | null;
  linked_subitem_id?: string | null;
  linked_subitem_name?: string | null;
  status: string;
  description: string;
  custom_fields: CustomFieldItem[];
  created_at: string;
  updated_at: string;
  latest_smart: SmartSnapshot | null;
}

export interface WishlistItem {
  id: string;
  name: string;
  role: string;
  brand: string;
  model: string;
  estimated_cost: number | null;
  priority: 'High' | 'Medium' | 'Low';
  status: string;
  url: string;
  description: string;
  custom_fields: CustomFieldItem[];
  created_at: string;
  updated_at: string;
}

export interface DashboardData {
  nodes: {
    total: number;
    active: number;
    components: number;
  };
  financials: {
    total_items: number;
    total_spent: number;
    total_sold: number;
    net_cost: number;
  };
  storage: {
    total_drives: number;
    total_capacity_gb: number;
    in_use: number;
    spare: number;
    by_type: Array<{ drive_type: string; count: number; capacity_gb: number }>;
    health: { PASSED: number; WARNING: number; FAILED: number; UNKNOWN: number };
  };
  wishlist: {
    total: number;
    active_budget: number;
    high_priority: number;
  };
  recent: {
    nodes: Array<{
      id: string;
      name: string;
      node_role: string;
      node_type: string;
      status: string;
      ip_address: string;
      os: string;
      component_count: number;
    }>;
    wishlist: Array<{
      id: string;
      name: string;
      role: string;
      brand: string;
      model: string;
      estimated_cost: number | null;
      priority: string;
      status: string;
    }>;
  };
}

export interface AppSettings {
  currency_symbol: string;
  currency_code: string;
  theme: 'light' | 'dark' | 'system';
  compact_tables: string;
}
