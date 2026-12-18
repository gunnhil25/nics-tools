import { Router } from 'express';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import { safeJsonParse, CustomFieldItem } from '../db/database.js';
import {
  parseSmartDataCandidates,
  selectBestSmartCandidate,
  ParsedSmartAttribute,
} from '../utils/smartParser.js';

interface DriveRow {
  id: string;
  name: string;
  model: string;
  drive_type: string;
  interface: string;
  capacity_gb: number;
  capacity_label: string;
  serial_number: string;
  assigned_node_id: string | null;
  linked_transaction_id: string | null;
  linked_subitem_id: string | null;
  status: string;
  description: string;
  custom_fields: string;
  created_at: string;
  updated_at: string;
  assigned_node_name?: string | null;
  linked_transaction_name?: string | null;
  linked_transaction_cost?: number | null;
  linked_transaction_date?: string | null;
  linked_subitem_name?: string | null;
}

interface SmartSnapshotRow {
  id: string;
  drive_id: string;
  recorded_at: string;
  health_status: string;
  temperature_c: number | null;
  power_on_hours: number | null;
  power_cycle_count: number | null;
  wear_level_pct: number | null;
  reallocated_sectors: number | null;
  pending_sectors: number | null;
  data_units_written_tb: number | null;
  raw_format: string;
  raw_payload: string;
  parsed_attributes: string;
}

function formatSnapshot(s: SmartSnapshotRow) {
  return {
    ...s,
    parsed_attributes: safeJsonParse<ParsedSmartAttribute[]>(s.parsed_attributes, []),
  };
}

function formatCapacityLabel(gb: number): string {
  if (gb >= 1000) {
    const tb = gb / 1000;
    return `${Number.isInteger(tb) ? tb : tb.toFixed(1)} TB`;
  }
  return `${Math.round(gb)} GB`;
}

export function createDrivesRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/drives', (_req, res) => {
    const drives = db
      .prepare(`
        SELECT d.*, n.name as assigned_node_name,
          t.item_name as linked_transaction_name,
          t.cost as linked_transaction_cost,
          t.purchase_date as linked_transaction_date,
          ts.name as linked_subitem_name
        FROM drives d
        LEFT JOIN nodes n ON d.assigned_node_id = n.id
        LEFT JOIN transactions t ON d.linked_transaction_id = t.id
        LEFT JOIN transaction_subitems ts ON d.linked_subitem_id = ts.id
        ORDER BY d.created_at DESC
      `)
      .all() as unknown as DriveRow[];

    const snapshots = db
      .prepare('SELECT * FROM smart_snapshots ORDER BY recorded_at DESC')
      .all() as unknown as SmartSnapshotRow[];

    const latestByDrive = new Map<string, ReturnType<typeof formatSnapshot>>();
    for (const s of snapshots) {
      if (!latestByDrive.has(s.drive_id)) {
        latestByDrive.set(s.drive_id, formatSnapshot(s));
      }
    }

    res.json(
      drives.map((d) => ({
        ...d,
        custom_fields: safeJsonParse<CustomFieldItem[]>(d.custom_fields, []),
        latest_smart: latestByDrive.get(d.id) ?? null,
      }))
    );
  });

  router.post('/drives', (req, res) => {
    const {
      name,
      model,
      drive_type,
      interface: iface,
      capacity_gb,
      capacity_label,
      serial_number,
      assigned_node_id,
      linked_transaction_id,
      linked_subitem_id,
      status,
      description,
      custom_fields,
    } = req.body ?? {};

    if (!name || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Drive name is required' });
      return;
    }

    const capGb = Number(capacity_gb) || 0;
    const capLabel =
      typeof capacity_label === 'string' && capacity_label.trim()
        ? capacity_label.trim()
        : capGb > 0
        ? formatCapacityLabel(capGb)
        : '';

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO drives (
        id, name, model, drive_type, interface, capacity_gb, capacity_label,
        serial_number, assigned_node_id, linked_transaction_id, linked_subitem_id, status, description, custom_fields, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      name.trim(),
      typeof model === 'string' ? model.trim() : '',
      typeof drive_type === 'string' && drive_type.trim() ? drive_type.trim() : 'NVMe SSD',
      typeof iface === 'string' && iface.trim() ? iface.trim() : 'NVMe PCIe',
      capGb,
      capLabel,
      typeof serial_number === 'string' ? serial_number.trim() : '',
      typeof assigned_node_id === 'string' && assigned_node_id.trim() ? assigned_node_id.trim() : null,
      typeof linked_transaction_id === 'string' && linked_transaction_id.trim() ? linked_transaction_id.trim() : null,
      typeof linked_subitem_id === 'string' && linked_subitem_id.trim() ? linked_subitem_id.trim() : null,
      typeof status === 'string' && status.trim() ? status.trim() : 'In Use',
      typeof description === 'string' ? description.trim() : '',
      JSON.stringify(Array.isArray(custom_fields) ? custom_fields : []),
      now,
      now
    );

    const created = db
      .prepare(`
        SELECT d.*, n.name as assigned_node_name,
          t.item_name as linked_transaction_name,
          t.cost as linked_transaction_cost,
          t.purchase_date as linked_transaction_date,
          ts.name as linked_subitem_name
        FROM drives d
        LEFT JOIN nodes n ON d.assigned_node_id = n.id
        LEFT JOIN transactions t ON d.linked_transaction_id = t.id
        LEFT JOIN transaction_subitems ts ON d.linked_subitem_id = ts.id
        WHERE d.id = ?
      `)
      .get(id) as unknown as DriveRow;

    res.status(201).json({
      ...created,
      custom_fields: safeJsonParse<CustomFieldItem[]>(created.custom_fields, []),
      latest_smart: null,
    });
  });

  router.put('/drives/:id', (req, res) => {
    const existing = db.prepare('SELECT * FROM drives WHERE id = ?').get(req.params.id) as unknown as DriveRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Drive not found' });
      return;
    }

    const {
      name,
      model,
      drive_type,
      interface: iface,
      capacity_gb,
      capacity_label,
      serial_number,
      assigned_node_id,
      linked_transaction_id,
      linked_subitem_id,
      status,
      description,
      custom_fields,
    } = req.body ?? {};
    const now = new Date().toISOString();

    const capGb = capacity_gb !== undefined ? Number(capacity_gb) || 0 : existing.capacity_gb;
    const capLabel =
      typeof capacity_label === 'string' && capacity_label.trim()
        ? capacity_label.trim()
        : capacity_gb !== undefined && capGb > 0
        ? formatCapacityLabel(capGb)
        : existing.capacity_label;

    const nodeId =
      assigned_node_id === undefined
        ? existing.assigned_node_id
        : typeof assigned_node_id === 'string' && assigned_node_id.trim()
        ? assigned_node_id.trim()
        : null;

    const txId =
      linked_transaction_id === undefined
        ? existing.linked_transaction_id
        : typeof linked_transaction_id === 'string' && linked_transaction_id.trim()
        ? linked_transaction_id.trim()
        : null;

    const subId =
      linked_subitem_id === undefined
        ? existing.linked_subitem_id
        : typeof linked_subitem_id === 'string' && linked_subitem_id.trim()
        ? linked_subitem_id.trim()
        : null;

    db.prepare(`
      UPDATE drives
      SET name = ?, model = ?, drive_type = ?, interface = ?, capacity_gb = ?, capacity_label = ?,
          serial_number = ?, assigned_node_id = ?, linked_transaction_id = ?, linked_subitem_id = ?, status = ?, description = ?, custom_fields = ?, updated_at = ?
      WHERE id = ?
    `).run(
      typeof name === 'string' && name.trim() ? name.trim() : existing.name,
      typeof model === 'string' ? model.trim() : existing.model,
      typeof drive_type === 'string' && drive_type.trim() ? drive_type.trim() : existing.drive_type,
      typeof iface === 'string' && iface.trim() ? iface.trim() : existing.interface,
      capGb,
      capLabel,
      typeof serial_number === 'string' ? serial_number.trim() : existing.serial_number,
      nodeId,
      txId,
      subId,
      typeof status === 'string' && status.trim() ? status.trim() : existing.status,
      typeof description === 'string' ? description.trim() : existing.description,
      Array.isArray(custom_fields) ? JSON.stringify(custom_fields) : existing.custom_fields,
      now,
      req.params.id
    );

    const updated = db
      .prepare(`
        SELECT d.*, n.name as assigned_node_name,
          t.item_name as linked_transaction_name,
          t.cost as linked_transaction_cost,
          t.purchase_date as linked_transaction_date,
          ts.name as linked_subitem_name
        FROM drives d
        LEFT JOIN nodes n ON d.assigned_node_id = n.id
        LEFT JOIN transactions t ON d.linked_transaction_id = t.id
        LEFT JOIN transaction_subitems ts ON d.linked_subitem_id = ts.id
        WHERE d.id = ?
      `)
      .get(req.params.id) as unknown as DriveRow;

    const latestSnap = db
      .prepare('SELECT * FROM smart_snapshots WHERE drive_id = ? ORDER BY recorded_at DESC LIMIT 1')
      .get(req.params.id) as unknown as SmartSnapshotRow | undefined;

    res.json({
      ...updated,
      custom_fields: safeJsonParse<CustomFieldItem[]>(updated.custom_fields, []),
      latest_smart: latestSnap ? formatSnapshot(latestSnap) : null,
    });
  });

  router.delete('/drives/:id', (req, res) => {
    const info = db.prepare('DELETE FROM drives WHERE id = ?').run(req.params.id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Drive not found' });
      return;
    }
    res.status(204).end();
  });

  router.get('/drives/:id/smart', (req, res) => {
    const drive = db.prepare('SELECT id FROM drives WHERE id = ?').get(req.params.id);
    if (!drive) {
      res.status(404).json({ error: 'Drive not found' });
      return;
    }
    const rows = db
      .prepare('SELECT * FROM smart_snapshots WHERE drive_id = ? ORDER BY recorded_at DESC')
      .all(req.params.id) as unknown as SmartSnapshotRow[];
    res.json(rows.map(formatSnapshot));
  });

  router.post('/smart/inspect', (req, res) => {
    const { rawPayload, driveId } = req.body ?? {};
    if (!rawPayload || typeof rawPayload !== 'string' || !rawPayload.trim()) {
      res.status(400).json({ error: 'rawPayload is required' });
      return;
    }

    const candidates = parseSmartDataCandidates(rawPayload);
    let hint: { name?: string; model?: string; serial_number?: string } | undefined;
    if (typeof driveId === 'string' && driveId.trim()) {
      const drive = db
        .prepare('SELECT name, model, serial_number FROM drives WHERE id = ?')
        .get(driveId.trim()) as { name: string; model: string; serial_number: string } | undefined;
      if (drive) hint = drive;
    }

    const { selectedIndex } = selectBestSmartCandidate(candidates, hint);
    res.json({
      count: candidates.length,
      recommendedIndex: selectedIndex,
      candidates: candidates.map((c, index) => ({
        index,
        model: c.model,
        serial_number: c.serial_number,
        capacity_gb: c.capacity_gb,
        health_status: c.health_status,
        temperature_c: c.temperature_c,
        power_on_hours: c.power_on_hours,
        raw_format: c.raw_format,
      })),
    });
  });

  router.post('/drives/:id/smart', (req, res) => {
    const drive = db.prepare('SELECT * FROM drives WHERE id = ?').get(req.params.id) as unknown as DriveRow | undefined;
    if (!drive) {
      res.status(404).json({ error: 'Drive not found' });
      return;
    }

    const { rawPayload, autoFill, driveIndex } = req.body ?? {};
    if (!rawPayload || typeof rawPayload !== 'string' || !rawPayload.trim()) {
      res.status(400).json({ error: 'rawPayload is required' });
      return;
    }

    const candidates = parseSmartDataCandidates(rawPayload);
    const { selected: parsed } = selectBestSmartCandidate(candidates, {
      name: drive.name,
      model: drive.model,
      serial_number: drive.serial_number,
      driveIndex: typeof driveIndex === 'number' ? driveIndex : undefined,
    });
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO smart_snapshots (
        id, drive_id, recorded_at, health_status, temperature_c, power_on_hours, power_cycle_count,
        wear_level_pct, reallocated_sectors, pending_sectors, data_units_written_tb,
        raw_format, raw_payload, parsed_attributes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      req.params.id,
      now,
      parsed.health_status,
      parsed.temperature_c,
      parsed.power_on_hours,
      parsed.power_cycle_count,
      parsed.wear_level_pct,
      parsed.reallocated_sectors,
      parsed.pending_sectors,
      parsed.data_units_written_tb,
      parsed.raw_format,
      parsed.raw_block,
      JSON.stringify(parsed.parsed_attributes)
    );

    if (autoFill) {
      const nextModel = parsed.model && !drive.model ? parsed.model : parsed.model ?? drive.model;
      const nextSerial = parsed.serial_number ?? drive.serial_number;
      const nextCapGb = parsed.capacity_gb && parsed.capacity_gb > 0 ? parsed.capacity_gb : drive.capacity_gb;
      const nextCapLabel = nextCapGb > 0 ? formatCapacityLabel(nextCapGb) : drive.capacity_label;

      db.prepare(`
        UPDATE drives SET model = ?, serial_number = ?, capacity_gb = ?, capacity_label = ?, updated_at = ? WHERE id = ?
      `).run(nextModel, nextSerial, nextCapGb, nextCapLabel, now, req.params.id);
    }

    const created = db.prepare('SELECT * FROM smart_snapshots WHERE id = ?').get(id) as unknown as SmartSnapshotRow;
    res.status(201).json(formatSnapshot(created));
  });

  router.delete('/smart/:id', (req, res) => {
    const info = db.prepare('DELETE FROM smart_snapshots WHERE id = ?').run(req.params.id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'SMART snapshot not found' });
      return;
    }
    res.status(204).end();
  });

  return router;
}
