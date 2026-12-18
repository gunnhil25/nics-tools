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

interface SubitemRow {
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

const SELECT_SUBITEM_JOINED = `
  SELECT s.*,
    n.name as linked_node_name,
    c.category as linked_component_category,
    c.model_spec as linked_component_spec
  FROM transaction_subitems s
  LEFT JOIN nodes n ON s.linked_node_id = n.id
  LEFT JOIN node_components c ON s.linked_component_id = c.id
`;

function formatTx(
  row: TransactionRow,
  subitems: Array<SubitemRow & { linked_drives: Array<{ id: string; name: string }> }>,
  linkedDrives: Array<{ id: string; name: string }>
) {
  const subSoldTotal = subitems.reduce((acc, s) => acc + (s.sold_price ?? 0), 0);
  const hasSubSold = subitems.some((s) => s.sold_price !== null);
  const effectiveSoldPrice =
    row.sold_price === null && !hasSubSold ? null : (row.sold_price ?? 0) + subSoldTotal;

  return {
    ...row,
    custom_fields: safeJsonParse<CustomFieldItem[]>(row.custom_fields, []),
    linked_drives: linkedDrives,
    subitems,
    subitems_sold_total: subSoldTotal,
    effective_sold_price: effectiveSoldPrice,
  };
}

function getTxResponseById(db: DatabaseSync, txId: string) {
  const row = db.prepare(`${SELECT_TX_JOINED} WHERE t.id = ?`).get(txId) as unknown as TransactionRow | undefined;
  if (!row) return null;

  const subRows = db
    .prepare(`${SELECT_SUBITEM_JOINED} WHERE s.transaction_id = ? ORDER BY s.sort_order ASC, s.created_at ASC`)
    .all(txId) as unknown as SubitemRow[];

  const driveRows = db
    .prepare('SELECT id, name, linked_transaction_id, linked_subitem_id FROM drives WHERE linked_transaction_id = ?')
    .all(txId) as Array<{ id: string; name: string; linked_transaction_id: string | null; linked_subitem_id: string | null }>;

  const drivesBySub = new Map<string, Array<{ id: string; name: string }>>();
  const txDrives: Array<{ id: string; name: string }> = [];
  for (const d of driveRows) {
    if (d.linked_subitem_id) {
      const list = drivesBySub.get(d.linked_subitem_id) ?? [];
      list.push({ id: d.id, name: d.name });
      drivesBySub.set(d.linked_subitem_id, list);
    } else if (d.linked_transaction_id === txId) {
      txDrives.push({ id: d.id, name: d.name });
    }
  }

  return formatTx(
    row,
    subRows.map((s) => ({ ...s, linked_drives: drivesBySub.get(s.id) ?? [] })),
    txDrives
  );
}

export function createTransactionsRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    const rows = db
      .prepare(`${SELECT_TX_JOINED} ORDER BY t.sort_order ASC, t.created_at ASC`)
      .all() as unknown as TransactionRow[];

    const subRows = db
      .prepare(`${SELECT_SUBITEM_JOINED} ORDER BY s.sort_order ASC, s.created_at ASC`)
      .all() as unknown as SubitemRow[];

    const driveRows = db
      .prepare(
        'SELECT id, name, linked_transaction_id, linked_subitem_id FROM drives WHERE linked_transaction_id IS NOT NULL OR linked_subitem_id IS NOT NULL'
      )
      .all() as Array<{
      id: string;
      name: string;
      linked_transaction_id: string | null;
      linked_subitem_id: string | null;
    }>;

    const drivesByTx = new Map<string, Array<{ id: string; name: string }>>();
    const drivesBySub = new Map<string, Array<{ id: string; name: string }>>();
    for (const d of driveRows) {
      if (d.linked_subitem_id) {
        const list = drivesBySub.get(d.linked_subitem_id) ?? [];
        list.push({ id: d.id, name: d.name });
        drivesBySub.set(d.linked_subitem_id, list);
      } else if (d.linked_transaction_id) {
        const list = drivesByTx.get(d.linked_transaction_id) ?? [];
        list.push({ id: d.id, name: d.name });
        drivesByTx.set(d.linked_transaction_id, list);
      }
    }

    const subsByTx = new Map<string, Array<SubitemRow & { linked_drives: Array<{ id: string; name: string }> }>>();
    for (const s of subRows) {
      const list = subsByTx.get(s.transaction_id) ?? [];
      list.push({ ...s, linked_drives: drivesBySub.get(s.id) ?? [] });
      subsByTx.set(s.transaction_id, list);
    }

    res.json(rows.map((r) => formatTx(r, subsByTx.get(r.id) ?? [], drivesByTx.get(r.id) ?? [])));
  });

  // Sub-item routes (registered before /:id routes)
  router.put('/subitems/:subId', (req, res) => {
    const existing = db
      .prepare('SELECT * FROM transaction_subitems WHERE id = ?')
      .get(req.params.subId) as unknown as SubitemRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Sub-item not found' });
      return;
    }

    const {
      name,
      category,
      quantity,
      sold_price,
      sold_date,
      buyer_notes,
      status,
      linked_node_id,
      linked_component_id,
    } = req.body ?? {};
    const now = new Date().toISOString();

    const nextSold =
      sold_price === undefined
        ? existing.sold_price
        : sold_price === null || sold_price === ''
        ? null
        : Number(sold_price);

    const nextStatus = typeof status === 'string' && status.trim() ? status.trim() : existing.status;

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
      UPDATE transaction_subitems
      SET name = ?, category = ?, quantity = ?, sold_price = ?, sold_date = ?, buyer_notes = ?,
          status = ?, linked_node_id = ?, linked_component_id = ?, updated_at = ?
      WHERE id = ?
    `).run(
      typeof name === 'string' && name.trim() ? name.trim() : existing.name,
      typeof category === 'string' && category.trim() ? category.trim() : existing.category,
      typeof quantity === 'number' && quantity > 0 ? Math.floor(quantity) : existing.quantity,
      nextSold !== null && !Number.isNaN(nextSold) ? nextSold : null,
      typeof sold_date === 'string' ? sold_date.trim() : existing.sold_date,
      typeof buyer_notes === 'string' ? buyer_notes.trim() : existing.buyer_notes,
      nextStatus,
      nextNodeId,
      nextCompId,
      now,
      req.params.subId
    );

    const updated = db
      .prepare(`${SELECT_SUBITEM_JOINED} WHERE s.id = ?`)
      .get(req.params.subId) as unknown as SubitemRow;
    const drives = db
      .prepare('SELECT id, name FROM drives WHERE linked_subitem_id = ?')
      .all(req.params.subId) as Array<{ id: string; name: string }>;
    res.json({ ...updated, linked_drives: drives });
  });

  router.delete('/subitems/:subId', (req, res) => {
    const info = db.prepare('DELETE FROM transaction_subitems WHERE id = ?').run(req.params.subId);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Sub-item not found' });
      return;
    }
    res.status(204).end();
  });

  router.post('/:id/subitems', (req, res) => {
    const tx = db.prepare('SELECT id FROM transactions WHERE id = ?').get(req.params.id);
    if (!tx) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }

    const {
      name,
      category,
      quantity,
      sold_price,
      sold_date,
      buyer_notes,
      status,
      linked_node_id,
      linked_component_id,
    } = req.body ?? {};
    if (!name || typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Sub-item name is required' });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const maxOrder = db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) as m FROM transaction_subitems WHERE transaction_id = ?')
      .get(req.params.id) as { m: number };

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
      INSERT INTO transaction_subitems (
        id, transaction_id, name, category, quantity, sold_price, sold_date, buyer_notes,
        status, linked_node_id, linked_component_id, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      req.params.id,
      name.trim(),
      typeof category === 'string' && category.trim() ? category.trim() : 'CPU',
      typeof quantity === 'number' && quantity > 0 ? Math.floor(quantity) : 1,
      parsedSold !== null && !Number.isNaN(parsedSold) ? parsedSold : null,
      typeof sold_date === 'string' ? sold_date.trim() : '',
      typeof buyer_notes === 'string' ? buyer_notes.trim() : '',
      derivedStatus,
      nodeId,
      compId,
      maxOrder.m + 1,
      now,
      now
    );

    const created = db.prepare(`${SELECT_SUBITEM_JOINED} WHERE s.id = ?`).get(id) as unknown as SubitemRow;
    res.status(201).json({ ...created, linked_drives: [] });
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
      subitems,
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

    if (Array.isArray(subitems) && subitems.length > 0) {
      const insSub = db.prepare(`
        INSERT INTO transaction_subitems (
          id, transaction_id, name, category, quantity, sold_price, sold_date, buyer_notes,
          status, linked_node_id, linked_component_id, sort_order, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      subitems.forEach((sub: Record<string, unknown>, idx: number) => {
        if (typeof sub.name !== 'string' || !sub.name.trim()) return;
        const subSold =
          sub.sold_price === null || sub.sold_price === undefined || sub.sold_price === ''
            ? null
            : Number(sub.sold_price);
        const subNodeId =
          typeof sub.linked_node_id === 'string' && sub.linked_node_id.trim()
            ? sub.linked_node_id.trim()
            : null;
        const subCompId =
          subNodeId && typeof sub.linked_component_id === 'string' && sub.linked_component_id.trim()
            ? sub.linked_component_id.trim()
            : null;
        insSub.run(
          crypto.randomUUID(),
          id,
          sub.name.trim(),
          typeof sub.category === 'string' && sub.category.trim() ? sub.category.trim() : 'CPU',
          typeof sub.quantity === 'number' && sub.quantity > 0 ? Math.floor(sub.quantity) : 1,
          subSold !== null && !Number.isNaN(subSold) ? subSold : null,
          typeof sub.sold_date === 'string' ? sub.sold_date.trim() : '',
          typeof sub.buyer_notes === 'string' ? sub.buyer_notes.trim() : '',
          typeof sub.status === 'string' && sub.status.trim()
            ? sub.status.trim()
            : subSold !== null && !Number.isNaN(subSold)
            ? 'Sold'
            : 'Owned',
          subNodeId,
          subCompId,
          idx,
          now,
          now
        );
      });
    }

    res.status(201).json(getTxResponseById(db, id));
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
      subitems,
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

    if (Array.isArray(subitems)) {
      const existingSubRows = db
        .prepare('SELECT id FROM transaction_subitems WHERE transaction_id = ?')
        .all(req.params.id) as Array<{ id: string }>;
      const keepIds = new Set<string>();

      const updSub = db.prepare(`
        UPDATE transaction_subitems
        SET name = ?, category = ?, quantity = ?, sold_price = ?, sold_date = ?, buyer_notes = ?,
            status = ?, linked_node_id = ?, linked_component_id = ?, sort_order = ?, updated_at = ?
        WHERE id = ? AND transaction_id = ?
      `);
      const insSub = db.prepare(`
        INSERT INTO transaction_subitems (
          id, transaction_id, name, category, quantity, sold_price, sold_date, buyer_notes,
          status, linked_node_id, linked_component_id, sort_order, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      subitems.forEach((sub: Record<string, unknown>, idx: number) => {
        if (typeof sub.name !== 'string' || !sub.name.trim()) return;
        const subSold =
          sub.sold_price === null || sub.sold_price === undefined || sub.sold_price === ''
            ? null
            : Number(sub.sold_price);
        const subNodeId =
          typeof sub.linked_node_id === 'string' && sub.linked_node_id.trim()
            ? sub.linked_node_id.trim()
            : null;
        const subCompId =
          subNodeId && typeof sub.linked_component_id === 'string' && sub.linked_component_id.trim()
            ? sub.linked_component_id.trim()
            : null;
        const subStatus =
          typeof sub.status === 'string' && sub.status.trim()
            ? sub.status.trim()
            : subSold !== null && !Number.isNaN(subSold)
            ? 'Sold'
            : 'Owned';

        if (typeof sub.id === 'string' && existingSubRows.some((e) => e.id === sub.id)) {
          keepIds.add(sub.id);
          updSub.run(
            sub.name.trim(),
            typeof sub.category === 'string' && sub.category.trim() ? sub.category.trim() : 'CPU',
            typeof sub.quantity === 'number' && sub.quantity > 0 ? Math.floor(sub.quantity) : 1,
            subSold !== null && !Number.isNaN(subSold) ? subSold : null,
            typeof sub.sold_date === 'string' ? sub.sold_date.trim() : '',
            typeof sub.buyer_notes === 'string' ? sub.buyer_notes.trim() : '',
            subStatus,
            subNodeId,
            subCompId,
            idx,
            now,
            sub.id,
            req.params.id
          );
        } else {
          const newSubId = crypto.randomUUID();
          keepIds.add(newSubId);
          insSub.run(
            newSubId,
            req.params.id,
            sub.name.trim(),
            typeof sub.category === 'string' && sub.category.trim() ? sub.category.trim() : 'CPU',
            typeof sub.quantity === 'number' && sub.quantity > 0 ? Math.floor(sub.quantity) : 1,
            subSold !== null && !Number.isNaN(subSold) ? subSold : null,
            typeof sub.sold_date === 'string' ? sub.sold_date.trim() : '',
            typeof sub.buyer_notes === 'string' ? sub.buyer_notes.trim() : '',
            subStatus,
            subNodeId,
            subCompId,
            idx,
            now,
            now
          );
        }
      });

      const delSub = db.prepare('DELETE FROM transaction_subitems WHERE id = ?');
      for (const oldRow of existingSubRows) {
        if (!keepIds.has(oldRow.id)) {
          delSub.run(oldRow.id);
        }
      }
    }

    res.json(getTxResponseById(db, req.params.id));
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
