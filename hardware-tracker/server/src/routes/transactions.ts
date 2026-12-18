import { Router } from 'express';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import { safeJsonParse, CustomFieldItem } from '../db/database.js';

interface TransactionRow {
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
  custom_fields: string;
  created_at: string;
  updated_at: string;
}

function formatTx(row: TransactionRow) {
  return {
    ...row,
    custom_fields: safeJsonParse<CustomFieldItem[]>(row.custom_fields, []),
  };
}

export function createTransactionsRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    const rows = db
      .prepare('SELECT * FROM transactions ORDER BY purchase_date DESC, created_at DESC')
      .all() as unknown as TransactionRow[];
    res.json(rows.map(formatTx));
  });

  router.post('/', (req, res) => {
    const {
      item_name,
      category,
      quantity,
      cost,
      sold_price,
      purchase_date,
      sold_date,
      vendor,
      status,
      description,
      custom_fields,
    } = req.body ?? {};

    if (!item_name || typeof item_name !== 'string' || !item_name.trim()) {
      res.status(400).json({ error: 'Item name is required' });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const parsedSold = sold_price === null || sold_price === undefined || sold_price === '' ? null : Number(sold_price);
    const derivedStatus =
      typeof status === 'string' && status.trim()
        ? status.trim()
        : parsedSold !== null && !Number.isNaN(parsedSold)
        ? 'Sold'
        : 'Owned';

    db.prepare(`
      INSERT INTO transactions (
        id, item_name, category, quantity, cost, sold_price, purchase_date, sold_date,
        vendor, status, description, custom_fields, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      item_name.trim(),
      typeof category === 'string' && category.trim() ? category.trim() : 'Server / PC',
      typeof quantity === 'number' && quantity > 0 ? Math.floor(quantity) : 1,
      typeof cost === 'number' && !Number.isNaN(cost) ? cost : Number(cost) || 0,
      parsedSold !== null && !Number.isNaN(parsedSold) ? parsedSold : null,
      typeof purchase_date === 'string' ? purchase_date.trim() : '',
      typeof sold_date === 'string' ? sold_date.trim() : '',
      typeof vendor === 'string' ? vendor.trim() : '',
      derivedStatus,
      typeof description === 'string' ? description.trim() : '',
      JSON.stringify(Array.isArray(custom_fields) ? custom_fields : []),
      now,
      now
    );

    const created = db.prepare('SELECT * FROM transactions WHERE id = ?').get(id) as unknown as TransactionRow;
    res.status(201).json(formatTx(created));
  });

  router.put('/:id', (req, res) => {
    const existing = db
      .prepare('SELECT * FROM transactions WHERE id = ?')
      .get(req.params.id) as unknown as TransactionRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }

    const {
      item_name,
      category,
      quantity,
      cost,
      sold_price,
      purchase_date,
      sold_date,
      vendor,
      status,
      description,
      custom_fields,
    } = req.body ?? {};
    const now = new Date().toISOString();

    const parsedSold =
      sold_price === undefined
        ? existing.sold_price
        : sold_price === null || sold_price === ''
        ? null
        : Number(sold_price);

    db.prepare(`
      UPDATE transactions
      SET item_name = ?, category = ?, quantity = ?, cost = ?, sold_price = ?, purchase_date = ?,
          sold_date = ?, vendor = ?, status = ?, description = ?, custom_fields = ?, updated_at = ?
      WHERE id = ?
    `).run(
      typeof item_name === 'string' && item_name.trim() ? item_name.trim() : existing.item_name,
      typeof category === 'string' && category.trim() ? category.trim() : existing.category,
      typeof quantity === 'number' && quantity > 0 ? Math.floor(quantity) : existing.quantity,
      cost !== undefined ? Number(cost) || 0 : existing.cost,
      parsedSold !== null && !Number.isNaN(parsedSold) ? parsedSold : null,
      typeof purchase_date === 'string' ? purchase_date.trim() : existing.purchase_date,
      typeof sold_date === 'string' ? sold_date.trim() : existing.sold_date,
      typeof vendor === 'string' ? vendor.trim() : existing.vendor,
      typeof status === 'string' && status.trim() ? status.trim() : existing.status,
      typeof description === 'string' ? description.trim() : existing.description,
      Array.isArray(custom_fields) ? JSON.stringify(custom_fields) : existing.custom_fields,
      now,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM transactions WHERE id = ?').get(req.params.id) as unknown as TransactionRow;
    res.json(formatTx(updated));
  });

  router.delete('/:id', (req, res) => {
    const info = db.prepare('DELETE FROM transactions WHERE id = ?').run(req.params.id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }
    res.status(204).end();
  });

  return router;
}
