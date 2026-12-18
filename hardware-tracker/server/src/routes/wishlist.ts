import { Router } from 'express';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import { safeJsonParse, CustomFieldItem } from '../db/database.js';

interface WishlistRow {
  id: string;
  name: string;
  role: string;
  brand: string;
  model: string;
  estimated_cost: number | null;
  priority: string;
  status: string;
  url: string;
  description: string;
  custom_fields: string;
  created_at: string;
  updated_at: string;
}

function formatWish(row: WishlistRow) {
  return {
    ...row,
    custom_fields: safeJsonParse<CustomFieldItem[]>(row.custom_fields, []),
  };
}

export function createWishlistRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    const rows = db
      .prepare('SELECT * FROM wishlist_items ORDER BY created_at DESC')
      .all() as unknown as WishlistRow[];
    res.json(rows.map(formatWish));
  });

  router.post('/', (req, res) => {
    const { name, role, brand, model, estimated_cost, priority, status, url, description, custom_fields } =
      req.body ?? {};

    if (!name || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Wishlist item name is required' });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const cost =
      estimated_cost === null || estimated_cost === undefined || estimated_cost === ''
        ? null
        : Number(estimated_cost);

    db.prepare(`
      INSERT INTO wishlist_items (
        id, name, role, brand, model, estimated_cost, priority, status, url, description, custom_fields, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      name.trim(),
      typeof role === 'string' && role.trim() ? role.trim() : 'Storage',
      typeof brand === 'string' ? brand.trim() : '',
      typeof model === 'string' ? model.trim() : '',
      cost !== null && !Number.isNaN(cost) ? cost : null,
      typeof priority === 'string' && ['High', 'Medium', 'Low'].includes(priority) ? priority : 'Medium',
      typeof status === 'string' && status.trim() ? status.trim() : 'Researching',
      typeof url === 'string' ? url.trim() : '',
      typeof description === 'string' ? description.trim() : '',
      JSON.stringify(Array.isArray(custom_fields) ? custom_fields : []),
      now,
      now
    );

    const created = db.prepare('SELECT * FROM wishlist_items WHERE id = ?').get(id) as unknown as WishlistRow;
    res.status(201).json(formatWish(created));
  });

  router.put('/:id', (req, res) => {
    const existing = db
      .prepare('SELECT * FROM wishlist_items WHERE id = ?')
      .get(req.params.id) as unknown as WishlistRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Wishlist item not found' });
      return;
    }

    const { name, role, brand, model, estimated_cost, priority, status, url, description, custom_fields } =
      req.body ?? {};
    const now = new Date().toISOString();

    const cost =
      estimated_cost === undefined
        ? existing.estimated_cost
        : estimated_cost === null || estimated_cost === ''
        ? null
        : Number(estimated_cost);

    db.prepare(`
      UPDATE wishlist_items
      SET name = ?, role = ?, brand = ?, model = ?, estimated_cost = ?, priority = ?,
          status = ?, url = ?, description = ?, custom_fields = ?, updated_at = ?
      WHERE id = ?
    `).run(
      typeof name === 'string' && name.trim() ? name.trim() : existing.name,
      typeof role === 'string' && role.trim() ? role.trim() : existing.role,
      typeof brand === 'string' ? brand.trim() : existing.brand,
      typeof model === 'string' ? model.trim() : existing.model,
      cost !== null && !Number.isNaN(cost) ? cost : null,
      typeof priority === 'string' && ['High', 'Medium', 'Low'].includes(priority) ? priority : existing.priority,
      typeof status === 'string' && status.trim() ? status.trim() : existing.status,
      typeof url === 'string' ? url.trim() : existing.url,
      typeof description === 'string' ? description.trim() : existing.description,
      Array.isArray(custom_fields) ? JSON.stringify(custom_fields) : existing.custom_fields,
      now,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM wishlist_items WHERE id = ?').get(req.params.id) as unknown as WishlistRow;
    res.json(formatWish(updated));
  });

  router.delete('/:id', (req, res) => {
    const info = db.prepare('DELETE FROM wishlist_items WHERE id = ?').run(req.params.id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Wishlist item not found' });
      return;
    }
    res.status(204).end();
  });

  router.post('/:id/purchase', (req, res) => {
    const item = db
      .prepare('SELECT * FROM wishlist_items WHERE id = ?')
      .get(req.params.id) as unknown as WishlistRow | undefined;
    if (!item) {
      res.status(404).json({ error: 'Wishlist item not found' });
      return;
    }

    const { actual_cost, purchase_date, vendor } = req.body ?? {};
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const txId = crypto.randomUUID();
    const finalCost =
      actual_cost !== undefined && actual_cost !== null && actual_cost !== ''
        ? Number(actual_cost)
        : item.estimated_cost ?? 0;

    db.prepare(`
      UPDATE wishlist_items SET status = 'Purchased', updated_at = ? WHERE id = ?
    `).run(now, req.params.id);

    const itemTitle = [item.brand, item.name].filter(Boolean).join(' ').trim() || item.name;
    const desc = [item.role ? `Role: ${item.role}` : '', item.model ? `Model: ${item.model}` : '', item.description]
      .filter(Boolean)
      .join(' · ');

    db.prepare(`
      INSERT INTO transactions (
        id, item_name, category, quantity, cost, sold_price, purchase_date, sold_date,
        vendor, status, description, custom_fields, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      txId,
      itemTitle,
      item.role || 'Hardware',
      1,
      Number.isNaN(finalCost) ? 0 : finalCost,
      null,
      typeof purchase_date === 'string' && purchase_date.trim() ? purchase_date.trim() : today,
      '',
      typeof vendor === 'string' ? vendor.trim() : '',
      'Owned',
      desc,
      item.custom_fields,
      now,
      now
    );

    const updatedWish = db.prepare('SELECT * FROM wishlist_items WHERE id = ?').get(req.params.id) as unknown as WishlistRow;
    const createdTx = db.prepare('SELECT * FROM transactions WHERE id = ?').get(txId);

    res.status(201).json({
      wishlist_item: formatWish(updatedWish),
      transaction: createdTx,
    });
  });

  return router;
}
