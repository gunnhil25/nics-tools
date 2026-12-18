import { Router } from 'express';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import { safeJsonParse, CustomFieldItem } from '../db/database.js';

interface NodeRow {
  id: string;
  name: string;
  node_role: string;
  node_type: string;
  status: string;
  ip_address: string;
  location: string;
  os: string;
  notes: string;
  custom_fields: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

interface ComponentRow {
  id: string;
  node_id: string;
  category: string;
  model_spec: string;
  summary: string;
  quantity: number;
  custom_fields: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

function formatNode(n: NodeRow, components: ComponentRow[]) {
  return {
    ...n,
    custom_fields: safeJsonParse<CustomFieldItem[]>(n.custom_fields, []),
    components: components.map((c) => ({
      ...c,
      custom_fields: safeJsonParse<CustomFieldItem[]>(c.custom_fields, []),
    })),
  };
}

export function createNodesRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/nodes', (_req, res) => {
    const nodes = db
      .prepare('SELECT * FROM nodes ORDER BY sort_order ASC, created_at DESC')
      .all() as unknown as NodeRow[];

    const components = db
      .prepare('SELECT * FROM node_components ORDER BY sort_order ASC, created_at ASC')
      .all() as unknown as ComponentRow[];

    const byNode = new Map<string, ComponentRow[]>();
    for (const c of components) {
      const list = byNode.get(c.node_id) ?? [];
      list.push(c);
      byNode.set(c.node_id, list);
    }

    res.json(nodes.map((n) => formatNode(n, byNode.get(n.id) ?? [])));
  });

  router.post('/nodes', (req, res) => {
    const { name, node_role, node_type, status, ip_address, location, os, notes, custom_fields } = req.body ?? {};
    if (!name || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Node name is required' });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), -1) as m FROM nodes').get() as { m: number };

    db.prepare(`
      INSERT INTO nodes (id, name, node_role, node_type, status, ip_address, location, os, notes, custom_fields, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      name.trim(),
      typeof node_role === 'string' ? node_role.trim() : '',
      typeof node_type === 'string' && node_type.trim() ? node_type.trim() : 'Server',
      typeof status === 'string' && status.trim() ? status.trim() : 'Active',
      typeof ip_address === 'string' ? ip_address.trim() : '',
      typeof location === 'string' ? location.trim() : '',
      typeof os === 'string' ? os.trim() : '',
      typeof notes === 'string' ? notes.trim() : '',
      JSON.stringify(Array.isArray(custom_fields) ? custom_fields : []),
      maxOrder.m + 1,
      now,
      now
    );

    const created = db.prepare('SELECT * FROM nodes WHERE id = ?').get(id) as unknown as NodeRow;
    res.status(201).json(formatNode(created, []));
  });

  router.put('/nodes/:id', (req, res) => {
    const existing = db.prepare('SELECT * FROM nodes WHERE id = ?').get(req.params.id) as unknown as NodeRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Node not found' });
      return;
    }

    const { name, node_role, node_type, status, ip_address, location, os, notes, custom_fields } = req.body ?? {};
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE nodes
      SET name = ?, node_role = ?, node_type = ?, status = ?, ip_address = ?, location = ?, os = ?, notes = ?, custom_fields = ?, updated_at = ?
      WHERE id = ?
    `).run(
      typeof name === 'string' && name.trim() ? name.trim() : existing.name,
      typeof node_role === 'string' ? node_role.trim() : existing.node_role,
      typeof node_type === 'string' && node_type.trim() ? node_type.trim() : existing.node_type,
      typeof status === 'string' && status.trim() ? status.trim() : existing.status,
      typeof ip_address === 'string' ? ip_address.trim() : existing.ip_address,
      typeof location === 'string' ? location.trim() : existing.location,
      typeof os === 'string' ? os.trim() : existing.os,
      typeof notes === 'string' ? notes.trim() : existing.notes,
      Array.isArray(custom_fields) ? JSON.stringify(custom_fields) : existing.custom_fields,
      now,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM nodes WHERE id = ?').get(req.params.id) as unknown as NodeRow;
    const comps = db
      .prepare('SELECT * FROM node_components WHERE node_id = ? ORDER BY sort_order ASC, created_at ASC')
      .all(req.params.id) as unknown as ComponentRow[];
    res.json(formatNode(updated, comps));
  });

  router.delete('/nodes/:id', (req, res) => {
    const info = db.prepare('DELETE FROM nodes WHERE id = ?').run(req.params.id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Node not found' });
      return;
    }
    res.status(204).end();
  });

  router.post('/nodes/reorder', (req, res) => {
    const { orderedIds } = req.body ?? {};
    if (!Array.isArray(orderedIds)) {
      res.status(400).json({ error: 'orderedIds array is required' });
      return;
    }

    const stmt = db.prepare('UPDATE nodes SET sort_order = ? WHERE id = ?');
    orderedIds.forEach((nodeId, index) => {
      if (typeof nodeId === 'string') {
        stmt.run(index, nodeId);
      }
    });

    res.json({ ok: true });
  });

  router.post('/nodes/:id/components', (req, res) => {
    const node = db.prepare('SELECT id FROM nodes WHERE id = ?').get(req.params.id);
    if (!node) {
      res.status(404).json({ error: 'Node not found' });
      return;
    }

    const { category, model_spec, summary, quantity, custom_fields } = req.body ?? {};
    if (!category || typeof category !== 'string' || !category.trim()) {
      res.status(400).json({ error: 'Component category is required' });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const maxOrder = db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) as m FROM node_components WHERE node_id = ?')
      .get(req.params.id) as { m: number };

    db.prepare(`
      INSERT INTO node_components (id, node_id, category, model_spec, summary, quantity, custom_fields, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      req.params.id,
      category.trim(),
      typeof model_spec === 'string' ? model_spec.trim() : '',
      typeof summary === 'string' ? summary.trim() : '',
      typeof quantity === 'number' && quantity > 0 ? Math.floor(quantity) : 1,
      JSON.stringify(Array.isArray(custom_fields) ? custom_fields : []),
      maxOrder.m + 1,
      now,
      now
    );

    const created = db.prepare('SELECT * FROM node_components WHERE id = ?').get(id) as unknown as ComponentRow;
    res.status(201).json({
      ...created,
      custom_fields: safeJsonParse<CustomFieldItem[]>(created.custom_fields, []),
    });
  });

  router.put('/components/:id', (req, res) => {
    const existing = db
      .prepare('SELECT * FROM node_components WHERE id = ?')
      .get(req.params.id) as unknown as ComponentRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Component not found' });
      return;
    }

    const { category, model_spec, summary, quantity, custom_fields } = req.body ?? {};
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE node_components
      SET category = ?, model_spec = ?, summary = ?, quantity = ?, custom_fields = ?, updated_at = ?
      WHERE id = ?
    `).run(
      typeof category === 'string' && category.trim() ? category.trim() : existing.category,
      typeof model_spec === 'string' ? model_spec.trim() : existing.model_spec,
      typeof summary === 'string' ? summary.trim() : existing.summary,
      typeof quantity === 'number' && quantity > 0 ? Math.floor(quantity) : existing.quantity,
      Array.isArray(custom_fields) ? JSON.stringify(custom_fields) : existing.custom_fields,
      now,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM node_components WHERE id = ?').get(req.params.id) as unknown as ComponentRow;
    res.json({
      ...updated,
      custom_fields: safeJsonParse<CustomFieldItem[]>(updated.custom_fields, []),
    });
  });

  router.delete('/components/:id', (req, res) => {
    const info = db.prepare('DELETE FROM node_components WHERE id = ?').run(req.params.id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Component not found' });
      return;
    }
    res.status(204).end();
  });

  router.post('/nodes/:id/components/reorder', (req, res) => {
    const { orderedIds } = req.body ?? {};
    if (!Array.isArray(orderedIds)) {
      res.status(400).json({ error: 'orderedIds array is required' });
      return;
    }

    const stmt = db.prepare('UPDATE node_components SET sort_order = ? WHERE id = ? AND node_id = ?');
    orderedIds.forEach((compId, index) => {
      if (typeof compId === 'string') {
        stmt.run(index, compId, req.params.id);
      }
    });

    res.json({ ok: true });
  });

  return router;
}
