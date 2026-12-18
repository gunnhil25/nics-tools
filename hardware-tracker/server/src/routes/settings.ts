import { Router } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { seedDefaults } from '../db/database.js';
import { seedSampleHomelabData } from '../db/seed.js';

export function createSettingsRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/settings', (_req, res) => {
    const rows = db.prepare('SELECT key, value FROM app_settings').all() as Array<{ key: string; value: string }>;
    const obj: Record<string, string> = {};
    for (const r of rows) {
      obj[r.key] = r.value;
    }
    res.json(obj);
  });

  router.put('/settings', (req, res) => {
    const body = req.body ?? {};
    if (typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Invalid settings object' });
      return;
    }
    const stmt = db.prepare('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)');
    for (const [k, v] of Object.entries(body)) {
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        stmt.run(k, String(v));
      }
    }
    const rows = db.prepare('SELECT key, value FROM app_settings').all() as Array<{ key: string; value: string }>;
    const obj: Record<string, string> = {};
    for (const r of rows) {
      obj[r.key] = r.value;
    }
    res.json(obj);
  });

  router.get('/export', (_req, res) => {
    const payload = {
      version: 1,
      exported_at: new Date().toISOString(),
      app_settings: db.prepare('SELECT * FROM app_settings').all(),
      custom_options: db.prepare('SELECT * FROM custom_options').all(),
      custom_field_defs: db.prepare('SELECT * FROM custom_field_defs').all(),
      nodes: db.prepare('SELECT * FROM nodes').all(),
      node_components: db.prepare('SELECT * FROM node_components').all(),
      transactions: db.prepare('SELECT * FROM transactions').all(),
      transaction_subitems: db.prepare('SELECT * FROM transaction_subitems').all(),
      drives: db.prepare('SELECT * FROM drives').all(),
      smart_snapshots: db.prepare('SELECT * FROM smart_snapshots').all(),
      wishlist_items: db.prepare('SELECT * FROM wishlist_items').all(),
    };
    res.json(payload);
  });

  router.post('/import', (req, res) => {
    const data = req.body ?? {};
    if (!data || typeof data !== 'object') {
      res.status(400).json({ error: 'Invalid backup payload' });
      return;
    }

    try {
      db.exec('BEGIN TRANSACTION;');
      db.exec(`
        DELETE FROM smart_snapshots;
        DELETE FROM drives;
        DELETE FROM node_components;
        DELETE FROM nodes;
        DELETE FROM transaction_subitems;
        DELETE FROM transactions;
        DELETE FROM wishlist_items;
        DELETE FROM custom_field_defs;
        DELETE FROM custom_options;
      `);

      if (Array.isArray(data.app_settings)) {
        const s = db.prepare('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)');
        for (const row of data.app_settings) {
          s.run(row.key, row.value);
        }
      }

      if (Array.isArray(data.custom_options)) {
        const s = db.prepare(
          'INSERT OR IGNORE INTO custom_options (id, scope, label, color, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)'
        );
        for (const row of data.custom_options) {
          s.run(row.id, row.scope, row.label, row.color, row.sort_order ?? 0, row.created_at);
        }
      }

      if (Array.isArray(data.custom_field_defs)) {
        const s = db.prepare(
          'INSERT OR IGNORE INTO custom_field_defs (id, entity_type, field_name, field_type, unit, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
        );
        for (const row of data.custom_field_defs) {
          s.run(row.id, row.entity_type, row.field_name, row.field_type, row.unit ?? '', row.sort_order ?? 0, row.created_at);
        }
      }

      if (Array.isArray(data.nodes)) {
        const s = db.prepare(
          'INSERT INTO nodes (id, name, node_role, node_type, status, ip_address, location, os, notes, custom_fields, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        for (const row of data.nodes) {
          s.run(
            row.id,
            row.name,
            row.node_role ?? '',
            row.node_type,
            row.status,
            row.ip_address ?? '',
            row.location ?? '',
            row.os ?? '',
            row.notes ?? '',
            typeof row.custom_fields === 'string' ? row.custom_fields : JSON.stringify(row.custom_fields ?? []),
            row.sort_order ?? 0,
            row.created_at,
            row.updated_at
          );
        }
      }

      if (Array.isArray(data.node_components)) {
        const s = db.prepare(
          'INSERT INTO node_components (id, node_id, category, model_spec, summary, quantity, custom_fields, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        for (const row of data.node_components) {
          s.run(
            row.id,
            row.node_id,
            row.category,
            row.model_spec ?? '',
            row.summary ?? '',
            row.quantity ?? 1,
            typeof row.custom_fields === 'string' ? row.custom_fields : JSON.stringify(row.custom_fields ?? []),
            row.sort_order ?? 0,
            row.created_at,
            row.updated_at
          );
        }
      }

      if (Array.isArray(data.transactions)) {
        const s = db.prepare(
          'INSERT INTO transactions (id, item_name, category, quantity, cost, sold_price, purchase_date, sold_date, vendor, status, description, linked_node_id, linked_component_id, custom_fields, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        data.transactions.forEach((row: Record<string, unknown>, idx: number) => {
          s.run(
            String(row.id),
            String(row.item_name ?? ''),
            String(row.category ?? 'Server / PC'),
            Number(row.quantity ?? 1),
            Number(row.cost ?? 0),
            row.sold_price !== undefined && row.sold_price !== null ? Number(row.sold_price) : null,
            String(row.purchase_date ?? ''),
            String(row.sold_date ?? ''),
            String(row.vendor ?? ''),
            String(row.status ?? 'Owned'),
            String(row.description ?? ''),
            typeof row.linked_node_id === 'string' ? row.linked_node_id : null,
            typeof row.linked_component_id === 'string' ? row.linked_component_id : null,
            typeof row.custom_fields === 'string' ? row.custom_fields : JSON.stringify(row.custom_fields ?? []),
            typeof row.sort_order === 'number' ? row.sort_order : idx,
            String(row.created_at ?? new Date().toISOString()),
            String(row.updated_at ?? new Date().toISOString())
          );
        });
      }

      if (Array.isArray(data.transaction_subitems)) {
        const s = db.prepare(
          'INSERT INTO transaction_subitems (id, transaction_id, name, category, quantity, sold_price, sold_date, buyer_notes, status, linked_node_id, linked_component_id, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        data.transaction_subitems.forEach((row: Record<string, unknown>, idx: number) => {
          s.run(
            String(row.id),
            String(row.transaction_id),
            String(row.name ?? ''),
            String(row.category ?? 'CPU'),
            Number(row.quantity ?? 1),
            row.sold_price !== undefined && row.sold_price !== null ? Number(row.sold_price) : null,
            String(row.sold_date ?? ''),
            String(row.buyer_notes ?? ''),
            String(row.status ?? 'Owned'),
            typeof row.linked_node_id === 'string' ? row.linked_node_id : null,
            typeof row.linked_component_id === 'string' ? row.linked_component_id : null,
            typeof row.sort_order === 'number' ? row.sort_order : idx,
            String(row.created_at ?? new Date().toISOString()),
            String(row.updated_at ?? new Date().toISOString())
          );
        });
      }

      if (Array.isArray(data.drives)) {
        const s = db.prepare(
          'INSERT INTO drives (id, name, model, drive_type, interface, capacity_gb, capacity_label, serial_number, assigned_node_id, linked_transaction_id, linked_subitem_id, status, description, custom_fields, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        for (const row of data.drives) {
          s.run(
            row.id,
            row.name,
            row.model ?? '',
            row.drive_type ?? 'NVMe SSD',
            row.interface ?? 'NVMe PCIe',
            row.capacity_gb ?? 0,
            row.capacity_label ?? '',
            row.serial_number ?? '',
            row.assigned_node_id ?? null,
            row.linked_transaction_id ?? null,
            row.linked_subitem_id ?? null,
            row.status ?? 'In Use',
            row.description ?? '',
            typeof row.custom_fields === 'string' ? row.custom_fields : JSON.stringify(row.custom_fields ?? []),
            row.created_at,
            row.updated_at
          );
        }
      }

      if (Array.isArray(data.smart_snapshots)) {
        const s = db.prepare(
          'INSERT INTO smart_snapshots (id, drive_id, recorded_at, health_status, temperature_c, power_on_hours, power_cycle_count, wear_level_pct, reallocated_sectors, pending_sectors, data_units_written_tb, raw_format, raw_payload, parsed_attributes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        for (const row of data.smart_snapshots) {
          s.run(
            row.id,
            row.drive_id,
            row.recorded_at,
            row.health_status ?? 'UNKNOWN',
            row.temperature_c ?? null,
            row.power_on_hours ?? null,
            row.power_cycle_count ?? null,
            row.wear_level_pct ?? null,
            row.reallocated_sectors ?? null,
            row.pending_sectors ?? null,
            row.data_units_written_tb ?? null,
            row.raw_format ?? 'unknown',
            row.raw_payload ?? '',
            typeof row.parsed_attributes === 'string'
              ? row.parsed_attributes
              : JSON.stringify(row.parsed_attributes ?? [])
          );
        }
      }

      if (Array.isArray(data.wishlist_items)) {
        const s = db.prepare(
          'INSERT INTO wishlist_items (id, name, role, brand, model, estimated_cost, priority, status, url, description, custom_fields, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        for (const row of data.wishlist_items) {
          s.run(
            row.id,
            row.name,
            row.role ?? 'Storage',
            row.brand ?? '',
            row.model ?? '',
            row.estimated_cost ?? null,
            row.priority ?? 'Medium',
            row.status ?? 'Researching',
            row.url ?? '',
            row.description ?? '',
            typeof row.custom_fields === 'string' ? row.custom_fields : JSON.stringify(row.custom_fields ?? []),
            row.created_at,
            row.updated_at
          );
        }
      }

      seedDefaults(db);
      db.exec('COMMIT;');
      res.json({ ok: true });
    } catch (err) {
      db.exec('ROLLBACK;');
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to import backup' });
    }
  });

  router.post('/seed', (_req, res) => {
    const result = seedSampleHomelabData(db);
    res.json(result);
  });

  router.post('/reset', (_req, res) => {
    db.exec(`
      DELETE FROM smart_snapshots;
      DELETE FROM drives;
      DELETE FROM node_components;
      DELETE FROM nodes;
      DELETE FROM transaction_subitems;
      DELETE FROM transactions;
      DELETE FROM wishlist_items;
    `);
    seedDefaults(db);
    res.json({ ok: true });
  });

  return router;
}
