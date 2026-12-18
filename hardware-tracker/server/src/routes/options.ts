import { Router } from 'express';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';

export function createOptionsRouter(db: DatabaseSync): Router {
  const router = Router();

  // Custom Options (categories, roles, statuses, types)
  router.get('/options', (req, res) => {
    const scope = typeof req.query.scope === 'string' ? req.query.scope : null;
    if (scope) {
      const rows = db
        .prepare('SELECT * FROM custom_options WHERE scope = ? ORDER BY sort_order ASC, label ASC')
        .all(scope);
      res.json(rows);
      return;
    }
    const rows = db
      .prepare('SELECT * FROM custom_options ORDER BY scope ASC, sort_order ASC, label ASC')
      .all();
    res.json(rows);
  });

  router.post('/options', (req, res) => {
    const { scope, label, color } = req.body ?? {};
    if (!scope || typeof scope !== 'string' || !label || typeof label !== 'string' || !label.trim()) {
      res.status(400).json({ error: 'scope and label are required' });
      return;
    }

    const cleanScope = scope.trim();
    const cleanLabel = label.trim();
    const existing = db
      .prepare('SELECT * FROM custom_options WHERE scope = ? AND label = ?')
      .get(cleanScope, cleanLabel);
    if (existing) {
      res.status(200).json(existing);
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const maxOrder = db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) as m FROM custom_options WHERE scope = ?')
      .get(cleanScope) as { m: number };

    db.prepare(`
      INSERT INTO custom_options (id, scope, label, color, sort_order, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      id,
      cleanScope,
      cleanLabel,
      typeof color === 'string' && color.trim() ? color.trim() : '#007AFF',
      maxOrder.m + 1,
      now
    );

    const created = db.prepare('SELECT * FROM custom_options WHERE id = ?').get(id);
    res.status(201).json(created);
  });

  router.put('/options/:id', (req, res) => {
    const existing = db.prepare('SELECT * FROM custom_options WHERE id = ?').get(req.params.id) as
      | { id: string; label: string; color: string; sort_order: number }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Option not found' });
      return;
    }

    const { label, color, sort_order } = req.body ?? {};
    db.prepare('UPDATE custom_options SET label = ?, color = ?, sort_order = ? WHERE id = ?').run(
      typeof label === 'string' && label.trim() ? label.trim() : existing.label,
      typeof color === 'string' && color.trim() ? color.trim() : existing.color,
      typeof sort_order === 'number' ? sort_order : existing.sort_order,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM custom_options WHERE id = ?').get(req.params.id);
    res.json(updated);
  });

  router.delete('/options/:id', (req, res) => {
    const info = db.prepare('DELETE FROM custom_options WHERE id = ?').run(req.params.id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Option not found' });
      return;
    }
    res.status(204).end();
  });

  // Custom Field Definitions (reusable custom variables per entity type)
  router.get('/field-defs', (req, res) => {
    const entityType = typeof req.query.entity_type === 'string' ? req.query.entity_type : null;
    if (entityType) {
      const rows = db
        .prepare('SELECT * FROM custom_field_defs WHERE entity_type = ? ORDER BY sort_order ASC, field_name ASC')
        .all(entityType);
      res.json(rows);
      return;
    }
    const rows = db
      .prepare('SELECT * FROM custom_field_defs ORDER BY entity_type ASC, sort_order ASC, field_name ASC')
      .all();
    res.json(rows);
  });

  router.post('/field-defs', (req, res) => {
    const { entity_type, field_name, field_type, unit } = req.body ?? {};
    if (!entity_type || typeof entity_type !== 'string' || !field_name || typeof field_name !== 'string' || !field_name.trim()) {
      res.status(400).json({ error: 'entity_type and field_name are required' });
      return;
    }

    const cleanEntity = entity_type.trim();
    const cleanName = field_name.trim();
    const existing = db
      .prepare('SELECT * FROM custom_field_defs WHERE entity_type = ? AND field_name = ?')
      .get(cleanEntity, cleanName);
    if (existing) {
      res.status(200).json(existing);
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const maxOrder = db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) as m FROM custom_field_defs WHERE entity_type = ?')
      .get(cleanEntity) as { m: number };

    db.prepare(`
      INSERT INTO custom_field_defs (id, entity_type, field_name, field_type, unit, sort_order, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      cleanEntity,
      cleanName,
      typeof field_type === 'string' && ['text', 'number', 'url', 'date'].includes(field_type) ? field_type : 'text',
      typeof unit === 'string' ? unit.trim() : '',
      maxOrder.m + 1,
      now
    );

    const created = db.prepare('SELECT * FROM custom_field_defs WHERE id = ?').get(id);
    res.status(201).json(created);
  });

  router.put('/field-defs/:id', (req, res) => {
    const existing = db.prepare('SELECT * FROM custom_field_defs WHERE id = ?').get(req.params.id) as
      | { id: string; field_name: string; field_type: string; unit: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Field definition not found' });
      return;
    }

    const { field_name, field_type, unit } = req.body ?? {};
    db.prepare('UPDATE custom_field_defs SET field_name = ?, field_type = ?, unit = ? WHERE id = ?').run(
      typeof field_name === 'string' && field_name.trim() ? field_name.trim() : existing.field_name,
      typeof field_type === 'string' && ['text', 'number', 'url', 'date'].includes(field_type)
        ? field_type
        : existing.field_type,
      typeof unit === 'string' ? unit.trim() : existing.unit,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM custom_field_defs WHERE id = ?').get(req.params.id);
    res.json(updated);
  });

  router.delete('/field-defs/:id', (req, res) => {
    const info = db.prepare('DELETE FROM custom_field_defs WHERE id = ?').run(req.params.id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Field definition not found' });
      return;
    }
    res.status(204).end();
  });

  return router;
}
