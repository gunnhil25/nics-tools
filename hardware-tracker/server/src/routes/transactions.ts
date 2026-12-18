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
  linked_node_id: string | null;
  linked_component_id: string | null;
  linked_node_name?: string | null;
  linked_component_category?: string | null;
  linked_component_spec?: string | null;
  custom_fields: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

const SELECT_TX_JOINED = `
  SELECT t.*,
    n.name as linked_node_name,
    c.category as linked_component_category,
    c.model_spec as linked_component_spec
  FROM transactions t
  LEFT JOIN nodes n ON t.linked_node_id = n.id
  LEFT JOIN node_components c ON t.linked_component_id = c.id
`;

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
      .prepare(`${SELECT_TX_JOINED} ORDER BY t.sort_order ASC, t.created_at ASC`)
      .all() as unknown as TransactionRow[];

    const driveRows = db
      .prepare('SELECT id, name, linked_transaction_id FROM drives WHERE linked_transaction_id IS NOT NULL')
      .all() as Array<{ id: string; name: string; linked_transaction_id: string }>;

    const drivesByTx = new Map<string, Array<{ id: string; name: string }>>();
    for (const d of driveRows) {
      const list = drivesByTx.get(d.linked_transaction_id) ?? [];
      list.push({ id: d.id, name: d.name });
      drivesByTx.set(d.linked_transaction_id, list);
    }

    res.json(
      rows.map((r) => ({
        ...formatTx(r),
        linked_drives: drivesByTx.get(r.id) ?? [],
      }))
    );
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
      linked_node_id,
      linked_component_id,
      custom_fields,
    } = req.body ?? {};

    if (!item_name || typeof item_name !== 'string' || !item_name.trim()) {
      res.status(400).json({ error: 'Item name is required' });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), -1) as m FROM transactions').get() as { m: number };
    const parsedSold = sold_price === null || sold_price === undefined || sold_price === '' ? null : Number(sold_price);
    const derivedStatus =
      typeof status === 'string' && status.trim()
        ? status.trim()
        : parsedSold !== null && !Number.isNaN(parsedSold)
        ? 'Sold'
        : 'Owned';

    const nodeId = typeof linked_node_id === 'string' && linked_node_id.trim() ? linked_node_id.trim() : null;
    const compId =
      nodeId && typeof linked_component_id === 'string' && linked_component_id.trim()
        ? linked_component_id.trim()
        : null;

    db.prepare(`
      INSERT INTO transactions (
        id, item_name, category, quantity, cost, sold_price, purchase_date, sold_date,
        vendor, status, description, linked_node_id, linked_component_id, custom_fields, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
      nodeId,
      compId,
      JSON.stringify(Array.isArray(custom_fields) ? custom_fields : []),
      maxOrder.m + 1,
      now,
      now
    );

    const created = db.prepare(`${SELECT_TX_JOINED} WHERE t.id = ?`).get(id) as unknown as TransactionRow;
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
      linked_node_id,
      linked_component_id,
      custom_fields,
    } = req.body ?? {};
    const now = new Date().toISOString();

    const parsedSold =
      sold_price === undefined
        ? existing.sold_price
        : sold_price === null || sold_price === ''
        ? null
        : Number(sold_price);

    const nextNodeId =
      linked_node_id === undefined
        ? existing.linked_node_id
        : typeof linked_node_id === 'string' && linked_node_id.trim()
        ? linked_node_id.trim()
        : null;

    const nextCompId =
      !nextNodeId
        ? null
        : linked_component_id === undefined
        ? existing.linked_component_id
        : typeof linked_component_id === 'string' && linked_component_id.trim()
        ? linked_component_id.trim()
        : null;

    db.prepare(`
      UPDATE transactions
      SET item_name = ?, category = ?, quantity = ?, cost = ?, sold_price = ?, purchase_date = ?,
          sold_date = ?, vendor = ?, status = ?, description = ?, linked_node_id = ?, linked_component_id = ?,
          custom_fields = ?, updated_at = ?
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
      nextNodeId,
      nextCompId,
      Array.isArray(custom_fields) ? JSON.stringify(custom_fields) : existing.custom_fields,
      now,
      req.params.id
    );

    const updated = db.prepare(`${SELECT_TX_JOINED} WHERE t.id = ?`).get(req.params.id) as unknown as TransactionRow;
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

  router.post('/reorder', (req, res) => {
    const { orderedIds } = req.body ?? {};
    if (!Array.isArray(orderedIds)) {
      res.status(400).json({ error: 'orderedIds array is required' });
      return;
    }

    const stmt = db.prepare('UPDATE transactions SET sort_order = ? WHERE id = ?');
    orderedIds.forEach((txId, index) => {
      if (typeof txId === 'string') {
        stmt.run(index, txId);
      }
    });

    res.json({ ok: true });
  });

  return router;
}
