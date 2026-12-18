import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export type CustomFieldItem = {
  key: string;
  value: string;
};

export interface CustomOptionRow {
  id: string;
  scope: string;
  label: string;
  color: string;
  sort_order: number;
  created_at: string;
}

export interface CustomFieldDefRow {
  id: string;
  entity_type: string;
  field_name: string;
  field_type: string;
  unit: string;
  sort_order: number;
  created_at: string;
}

const DEFAULT_OPTIONS: Array<{ scope: string; label: string; color: string }> = [
  // Node Types
  { scope: 'node_type', label: 'Server', color: '#007AFF' },
  { scope: 'node_type', label: 'NAS', color: '#5856D6' },
  { scope: 'node_type', label: 'Mini PC', color: '#34C759' },
  { scope: 'node_type', label: 'Workstation', color: '#AF52DE' },
  { scope: 'node_type', label: 'Router / Firewall', color: '#FF9500' },
  { scope: 'node_type', label: 'Switch', color: '#5AC8FA' },
  { scope: 'node_type', label: 'Access Point', color: '#30B0C7' },
  { scope: 'node_type', label: 'Raspberry Pi / SBC', color: '#FF2D55' },
  { scope: 'node_type', label: 'UPS', color: '#8E8E93' },

  // Node Statuses
  { scope: 'node_status', label: 'Active', color: '#34C759' },
  { scope: 'node_status', label: 'Standby', color: '#FF9500' },
  { scope: 'node_status', label: 'Maintenance', color: '#007AFF' },
  { scope: 'node_status', label: 'Offline', color: '#8E8E93' },
  { scope: 'node_status', label: 'Decommissioned', color: '#FF3B30' },

  // Component Categories
  { scope: 'component_category', label: 'CPU', color: '#007AFF' },
  { scope: 'component_category', label: 'RAM', color: '#34C759' },
  { scope: 'component_category', label: 'Storage (OS)', color: '#5856D6' },
  { scope: 'component_category', label: 'Storage (Data)', color: '#AF52DE' },
  { scope: 'component_category', label: 'NIC', color: '#5AC8FA' },
  { scope: 'component_category', label: 'GPU', color: '#FF9500' },
  { scope: 'component_category', label: 'MOBO', color: '#FF2D55' },
  { scope: 'component_category', label: 'PSU', color: '#8E8E93' },
  { scope: 'component_category', label: 'Fans', color: '#30B0C7' },
  { scope: 'component_category', label: 'Cooler', color: '#00C7BE' },
  { scope: 'component_category', label: 'Case', color: '#636366' },
  { scope: 'component_category', label: 'HBA / RAID', color: '#FF6B00' },
  { scope: 'component_category', label: 'PCIe Card', color: '#007AFF' },

  // Purchase Categories
  { scope: 'purchase_category', label: 'Server / PC', color: '#007AFF' },
  { scope: 'purchase_category', label: 'CPU', color: '#5856D6' },
  { scope: 'purchase_category', label: 'Memory', color: '#34C759' },
  { scope: 'purchase_category', label: 'Storage', color: '#AF52DE' },
  { scope: 'purchase_category', label: 'Networking', color: '#5AC8FA' },
  { scope: 'purchase_category', label: 'GPU', color: '#FF9500' },
  { scope: 'purchase_category', label: 'Peripherals', color: '#FF2D55' },
  { scope: 'purchase_category', label: 'Rack & Power', color: '#8E8E93' },
  { scope: 'purchase_category', label: 'Cables & Adapters', color: '#30B0C7' },

  // Purchase Statuses
  { scope: 'purchase_status', label: 'Owned', color: '#34C759' },
  { scope: 'purchase_status', label: 'Sold', color: '#007AFF' },
  { scope: 'purchase_status', label: 'Returned', color: '#FF9500' },
  { scope: 'purchase_status', label: 'Dead / E-Waste', color: '#FF3B30' },

  // Drive Types
  { scope: 'drive_type', label: 'NVMe SSD', color: '#007AFF' },
  { scope: 'drive_type', label: 'SATA SSD', color: '#34C759' },
  { scope: 'drive_type', label: '3.5" HDD', color: '#5856D6' },
  { scope: 'drive_type', label: '2.5" HDD', color: '#AF52DE' },
  { scope: 'drive_type', label: 'Portable SSD', color: '#FF9500' },
  { scope: 'drive_type', label: 'USB Flash Drive', color: '#5AC8FA' },
  { scope: 'drive_type', label: 'SD / microSD', color: '#FF2D55' },

  // Drive Interfaces
  { scope: 'drive_interface', label: 'NVMe PCIe', color: '#007AFF' },
  { scope: 'drive_interface', label: 'SATA III', color: '#34C759' },
  { scope: 'drive_interface', label: 'SAS', color: '#5856D6' },
  { scope: 'drive_interface', label: 'USB-C / USB 3.2', color: '#FF9500' },
  { scope: 'drive_interface', label: 'USB-A', color: '#8E8E93' },
  { scope: 'drive_interface', label: 'Thunderbolt', color: '#5AC8FA' },

  // Drive Statuses
  { scope: 'drive_status', label: 'In Use', color: '#34C759' },
  { scope: 'drive_status', label: 'Spare', color: '#007AFF' },
  { scope: 'drive_status', label: 'Cold Storage', color: '#5856D6' },
  { scope: 'drive_status', label: 'Failing', color: '#FF9500' },
  { scope: 'drive_status', label: 'Retired', color: '#8E8E93' },

  // Wishlist Roles
  { scope: 'wishlist_role', label: 'Core Switch', color: '#007AFF' },
  { scope: 'wishlist_role', label: 'Router', color: '#FF9500' },
  { scope: 'wishlist_role', label: 'AP', color: '#5AC8FA' },
  { scope: 'wishlist_role', label: 'Storage', color: '#5856D6' },
  { scope: 'wishlist_role', label: 'Rack', color: '#8E8E93' },
  { scope: 'wishlist_role', label: '3D Printer', color: '#AF52DE' },
  { scope: 'wishlist_role', label: 'GPU', color: '#FF2D55' },
  { scope: 'wishlist_role', label: 'Monitor', color: '#34C759' },
  { scope: 'wishlist_role', label: 'Keyboard', color: '#30B0C7' },
  { scope: 'wishlist_role', label: 'Mini PC', color: '#00C7BE' },
  { scope: 'wishlist_role', label: 'UPS', color: '#636366' },
  { scope: 'wishlist_role', label: 'Sensor / IoT', color: '#FF6B00' },

  // Wishlist Statuses
  { scope: 'wishlist_status', label: 'Researching', color: '#007AFF' },
  { scope: 'wishlist_status', label: 'Ready to Buy', color: '#34C759' },
  { scope: 'wishlist_status', label: 'Watching Price', color: '#FF9500' },
  { scope: 'wishlist_status', label: 'Ordered', color: '#5856D6' },
  { scope: 'wishlist_status', label: 'Purchased', color: '#8E8E93' },
];

const DEFAULT_SETTINGS: Record<string, string> = {
  currency_symbol: '$',
  currency_code: 'AUD',
  theme: 'system',
  compact_tables: 'false',
};

export function createDatabase(dbPath?: string): DatabaseSync {
  const targetPath = dbPath ?? process.env.DB_PATH ?? path.join(process.cwd(), 'data', 'hardware-tracker.db');

  if (targetPath !== ':memory:') {
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  initializeSchema(db);
  seedDefaults(db);

  return db;
}

export function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS custom_options (
      id TEXT PRIMARY KEY,
      scope TEXT NOT NULL,
      label TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#007AFF',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_custom_options_scope_label
      ON custom_options (scope, label);

    CREATE TABLE IF NOT EXISTS custom_field_defs (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      field_name TEXT NOT NULL,
      field_type TEXT NOT NULL DEFAULT 'text',
      unit TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_custom_field_defs_entity_name
      ON custom_field_defs (entity_type, field_name);

    CREATE TABLE IF NOT EXISTS nodes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      node_role TEXT NOT NULL DEFAULT '',
      node_type TEXT NOT NULL DEFAULT 'Server',
      status TEXT NOT NULL DEFAULT 'Active',
      ip_address TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      os TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      custom_fields TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transaction_subitems (
      id TEXT PRIMARY KEY,
      transaction_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'CPU',
      quantity INTEGER NOT NULL DEFAULT 1,
      sold_price REAL,
      sold_date TEXT NOT NULL DEFAULT '',
      buyer_notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Owned',
      linked_node_id TEXT REFERENCES nodes(id) ON DELETE SET NULL,
      linked_component_id TEXT REFERENCES node_components(id) ON DELETE SET NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS node_components (
      id TEXT PRIMARY KEY,
      node_id TEXT NOT NULL REFERENCES nodes(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      model_spec TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL DEFAULT '',
      quantity INTEGER NOT NULL DEFAULT 1,
      custom_fields TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transaction_subitems (
      id TEXT PRIMARY KEY,
      transaction_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'CPU',
      quantity INTEGER NOT NULL DEFAULT 1,
      sold_price REAL,
      sold_date TEXT NOT NULL DEFAULT '',
      buyer_notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Owned',
      linked_node_id TEXT REFERENCES nodes(id) ON DELETE SET NULL,
      linked_component_id TEXT REFERENCES node_components(id) ON DELETE SET NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      item_name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Server / PC',
      quantity INTEGER NOT NULL DEFAULT 1,
      cost REAL NOT NULL DEFAULT 0,
      sold_price REAL,
      purchase_date TEXT NOT NULL DEFAULT '',
      sold_date TEXT NOT NULL DEFAULT '',
      vendor TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Owned',
      description TEXT NOT NULL DEFAULT '',
      linked_node_id TEXT REFERENCES nodes(id) ON DELETE SET NULL,
      linked_component_id TEXT REFERENCES node_components(id) ON DELETE SET NULL,
      custom_fields TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transaction_subitems (
      id TEXT PRIMARY KEY,
      transaction_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'CPU',
      quantity INTEGER NOT NULL DEFAULT 1,
      sold_price REAL,
      sold_date TEXT NOT NULL DEFAULT '',
      buyer_notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Owned',
      linked_node_id TEXT REFERENCES nodes(id) ON DELETE SET NULL,
      linked_component_id TEXT REFERENCES node_components(id) ON DELETE SET NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS drives (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      model TEXT NOT NULL DEFAULT '',
      drive_type TEXT NOT NULL DEFAULT 'NVMe SSD',
      interface TEXT NOT NULL DEFAULT 'NVMe PCIe',
      capacity_gb REAL NOT NULL DEFAULT 0,
      capacity_label TEXT NOT NULL DEFAULT '',
      serial_number TEXT NOT NULL DEFAULT '',
      assigned_node_id TEXT REFERENCES nodes(id) ON DELETE SET NULL,
      linked_transaction_id TEXT REFERENCES transactions(id) ON DELETE SET NULL,
      linked_subitem_id TEXT REFERENCES transaction_subitems(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'In Use',
      description TEXT NOT NULL DEFAULT '',
      custom_fields TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS smart_snapshots (
      id TEXT PRIMARY KEY,
      drive_id TEXT NOT NULL REFERENCES drives(id) ON DELETE CASCADE,
      recorded_at TEXT NOT NULL,
      health_status TEXT NOT NULL DEFAULT 'UNKNOWN',
      temperature_c REAL,
      power_on_hours INTEGER,
      power_cycle_count INTEGER,
      wear_level_pct REAL,
      reallocated_sectors INTEGER,
      pending_sectors INTEGER,
      data_units_written_tb REAL,
      raw_format TEXT NOT NULL,
      raw_payload TEXT NOT NULL,
      parsed_attributes TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS wishlist_items (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'Storage',
      brand TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT '',
      estimated_cost REAL,
      priority TEXT NOT NULL DEFAULT 'Medium',
      status TEXT NOT NULL DEFAULT 'Researching',
      url TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      custom_fields TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Idempotent migration for existing databases
  const nodeCols = db.prepare('PRAGMA table_info(nodes)').all() as Array<{ name: string }>;
  if (!nodeCols.some((c) => c.name === 'node_role')) {
    db.exec("ALTER TABLE nodes ADD COLUMN node_role TEXT NOT NULL DEFAULT ''");
  }

  const txCols = db.prepare('PRAGMA table_info(transactions)').all() as Array<{ name: string }>;
  if (!txCols.some((c) => c.name === 'linked_node_id')) {
    db.exec('ALTER TABLE transactions ADD COLUMN linked_node_id TEXT REFERENCES nodes(id) ON DELETE SET NULL');
  }
  if (!txCols.some((c) => c.name === 'linked_component_id')) {
    db.exec('ALTER TABLE transactions ADD COLUMN linked_component_id TEXT REFERENCES node_components(id) ON DELETE SET NULL');
  }
  if (!txCols.some((c) => c.name === 'sort_order')) {
    db.exec('ALTER TABLE transactions ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0');
    const existingTx = db
      .prepare('SELECT id FROM transactions ORDER BY created_at ASC, rowid ASC')
      .all() as Array<{ id: string }>;
    const updateOrder = db.prepare('UPDATE transactions SET sort_order = ? WHERE id = ?');
    existingTx.forEach((row, idx) => {
      updateOrder.run(idx, row.id);
    });
  }

  const driveCols = db.prepare('PRAGMA table_info(drives)').all() as Array<{ name: string }>;
  if (!driveCols.some((c) => c.name === 'linked_transaction_id')) {
    db.exec('ALTER TABLE drives ADD COLUMN linked_transaction_id TEXT REFERENCES transactions(id) ON DELETE SET NULL');
  }
  if (!driveCols.some((c) => c.name === 'linked_subitem_id')) {
    db.exec('ALTER TABLE drives ADD COLUMN linked_subitem_id TEXT REFERENCES transaction_subitems(id) ON DELETE SET NULL');
  }
}

export function seedDefaults(db: DatabaseSync): void {
  const now = new Date().toISOString();
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM custom_options').get() as { cnt: number };

  if (countRow.cnt === 0) {
    const insertOpt = db.prepare(`
      INSERT OR IGNORE INTO custom_options (id, scope, label, color, sort_order, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const scopeOrder: Record<string, number> = {};
    for (const opt of DEFAULT_OPTIONS) {
      const idx = scopeOrder[opt.scope] ?? 0;
      scopeOrder[opt.scope] = idx + 1;
      insertOpt.run(crypto.randomUUID(), opt.scope, opt.label, opt.color, idx, now);
    }
  }

  const insertSetting = db.prepare(`
    INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)
  `);
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
    insertSetting.run(k, v);
  }
}

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
