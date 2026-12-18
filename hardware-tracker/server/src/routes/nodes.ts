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

interface LinkedTxRow {
  id: string;
  item_name: string;
  cost: number;
  quantity: number;
  sold_price: number | null;
  purchase_date: string;
  vendor: string;
  status: string;
  linked_node_id: string | null;
  linked_component_id: string | null;
}

interface LinkedSubitemRow {
  id: string;
  transaction_id: string;
  name: string;
  category: string;
  quantity: number;
  status: string;
  linked_node_id: string | null;
  linked_component_id: string | null;
  bundle_name: string;
  bundle_cost: number;
  purchase_date: string;
  vendor: string;
}

function getLinkedTransactionsForComponent(db: DatabaseSync, compId: string): LinkedTxRow[] {
  return db
    .prepare(`
      SELECT id, item_name, cost, quantity, sold_price, purchase_date, vendor, status, linked_node_id, linked_component_id
      FROM transactions
      WHERE linked_component_id = ?
    `)
    .all(compId) as unknown as LinkedTxRow[];
}

function getLinkedSubitemsForComponent(db: DatabaseSync, compId: string): LinkedSubitemRow[] {
  return db
    .prepare(`
      SELECT s.id, s.transaction_id, s.name, s.category, s.quantity, s.status,
        s.linked_node_id, s.linked_component_id,
        t.item_name as bundle_name, t.cost as bundle_cost, t.purchase_date, t.vendor
      FROM transaction_subitems s
      JOIN transactions t ON s.transaction_id = t.id
      WHERE s.linked_component_id = ?
    `)
    .all(compId) as unknown as LinkedSubitemRow[];
}

function formatNode(
  n: NodeRow,
  components: ComponentRow[],
  allLinkedTx: LinkedTxRow[],
  allLinkedSubitems: LinkedSubitemRow[]
) {
  const byComp = new Map<string, LinkedTxRow[]>();
  const nodeLevelTx: LinkedTxRow[] = [];
  const uniqueNodeTx = new Map<string, LinkedTxRow>();

  for (const tx of allLinkedTx) {
    if (tx.linked_node_id === n.id) {
      uniqueNodeTx.set(tx.id, tx);
      if (!tx.linked_component_id) {
        nodeLevelTx.push(tx);
      }
    }
    if (tx.linked_component_id) {
      const list = byComp.get(tx.linked_component_id) ?? [];
      list.push(tx);
      byComp.set(tx.linked_component_id, list);
    }
  }

  const subByComp = new Map<string, LinkedSubitemRow[]>();
  const nodeLevelSubs: LinkedSubitemRow[] = [];
  for (const s of allLinkedSubitems) {
    if (s.linked_node_id === n.id && !s.linked_component_id) {
      nodeLevelSubs.push(s);
    }
    if (s.linked_component_id) {
      const list = subByComp.get(s.linked_component_id) ?? [];
      list.push(s);
      subByComp.set(s.linked_component_id, list);
    }
  }

  let totalLinkedCost = 0;
  for (const tx of uniqueNodeTx.values()) {
    totalLinkedCost += tx.cost || 0;
  }

  return {
    ...n,
    custom_fields: safeJsonParse<CustomFieldItem[]>(n.custom_fields, []),
    linked_transactions: nodeLevelTx,
    linked_subitems: nodeLevelSubs,
    total_linked_cost: totalLinkedCost,
    components: components.map((c) => ({
      ...c,
      custom_fields: safeJsonParse<CustomFieldItem[]>(c.custom_fields, []),
      linked_transactions: byComp.get(c.id) ?? [],
      linked_subitems: subByComp.get(c.id) ?? [],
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

    const linkedTx = db
      .prepare(`
        SELECT id, item_name, cost, quantity, sold_price, purchase_date, vendor, status, linked_node_id, linked_component_id
        FROM transactions
        WHERE linked_node_id IS NOT NULL OR linked_component_id IS NOT NULL
      `)
      .all() as unknown as LinkedTxRow[];

    const linkedSubs = db
      .prepare(`
        SELECT s.id, s.transaction_id, s.name, s.category, s.quantity, s.status,
          s.linked_node_id, s.linked_component_id,
          t.item_name as bundle_name, t.cost as bundle_cost, t.purchase_date, t.vendor
        FROM transaction_subitems s
        JOIN transactions t ON s.transaction_id = t.id
        WHERE s.linked_node_id IS NOT NULL OR s.linked_component_id IS NOT NULL
      `)
      .all() as unknown as LinkedSubitemRow[];

    const byNode = new Map<string, ComponentRow[]>();
    for (const c of components) {
      const list = byNode.get(c.node_id) ?? [];
      list.push(c);
      byNode.set(c.node_id, list);
    }

    res.json(nodes.map((n) => formatNode(n, byNode.get(n.id) ?? [], linkedTx, linkedSubs)));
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
    res.status(201).json(formatNode(created, [], [], []));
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
    const linkedTx = db
      .prepare(`
        SELECT id, item_name, cost, quantity, sold_price, purchase_date, vendor, status, linked_node_id, linked_component_id
        FROM transactions
        WHERE linked_node_id = ?
      `)
      .all(req.params.id) as unknown as LinkedTxRow[];

    const linkedSubs = db
      .prepare(`
        SELECT s.id, s.transaction_id, s.name, s.category, s.quantity, s.status,
          s.linked_node_id, s.linked_component_id,
          t.item_name as bundle_name, t.cost as bundle_cost, t.purchase_date, t.vendor
        FROM transaction_subitems s
        JOIN transactions t ON s.transaction_id = t.id
        WHERE s.linked_node_id = ?
      `)
      .all(req.params.id) as unknown as LinkedSubitemRow[];

    res.json(formatNode(updated, comps, linkedTx, linkedSubs));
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

    const {
      category,
      model_spec,
      summary,
      quantity,
      custom_fields,
      linked_transaction_id,
      linked_transaction_ids,
      linked_subitem_ids,
    } = req.body ?? {};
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

    if (Array.isArray(linked_transaction_ids)) {
      const linkStmt = db.prepare('UPDATE transactions SET linked_node_id = ?, linked_component_id = ? WHERE id = ?');
      for (const txId of linked_transaction_ids) {
        if (typeof txId === 'string' && txId.trim()) {
          linkStmt.run(req.params.id, id, txId.trim());
        }
      }
    } else if (typeof linked_transaction_id === 'string' && linked_transaction_id.trim()) {
      db.prepare('UPDATE transactions SET linked_node_id = ?, linked_component_id = ? WHERE id = ?').run(
        req.params.id,
        id,
        linked_transaction_id.trim()
      );
    }

    if (Array.isArray(linked_subitem_ids)) {
      const linkSubStmt = db.prepare(
        'UPDATE transaction_subitems SET linked_node_id = ?, linked_component_id = ? WHERE id = ?'
      );
      for (const subId of linked_subitem_ids) {
        if (typeof subId === 'string' && subId.trim()) {
          linkSubStmt.run(req.params.id, id, subId.trim());
        }
      }
    }

    const created = db.prepare('SELECT * FROM node_components WHERE id = ?').get(id) as unknown as ComponentRow;
    res.status(201).json({
      ...created,
      custom_fields: safeJsonParse<CustomFieldItem[]>(created.custom_fields, []),
      linked_transactions: getLinkedTransactionsForComponent(db, id),
      linked_subitems: getLinkedSubitemsForComponent(db, id),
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

    const {
      category,
      model_spec,
      summary,
      quantity,
      custom_fields,
      linked_transaction_id,
      linked_transaction_ids,
      linked_subitem_ids,
    } = req.body ?? {};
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

    if (Array.isArray(linked_transaction_ids)) {
      db.prepare('UPDATE transactions SET linked_component_id = NULL WHERE linked_component_id = ?').run(req.params.id);
      const linkStmt = db.prepare('UPDATE transactions SET linked_node_id = ?, linked_component_id = ? WHERE id = ?');
      for (const txId of linked_transaction_ids) {
        if (typeof txId === 'string' && txId.trim()) {
          linkStmt.run(existing.node_id, req.params.id, txId.trim());
        }
      }
    } else if (linked_transaction_id !== undefined) {
      db.prepare('UPDATE transactions SET linked_component_id = NULL WHERE linked_component_id = ?').run(req.params.id);
      if (typeof linked_transaction_id === 'string' && linked_transaction_id.trim()) {
        db.prepare('UPDATE transactions SET linked_node_id = ?, linked_component_id = ? WHERE id = ?').run(
          existing.node_id,
          req.params.id,
          linked_transaction_id.trim()
        );
      }
    }

    if (Array.isArray(linked_subitem_ids)) {
      db.prepare('UPDATE transaction_subitems SET linked_component_id = NULL WHERE linked_component_id = ?').run(
        req.params.id
      );
      const linkSubStmt = db.prepare(
        'UPDATE transaction_subitems SET linked_node_id = ?, linked_component_id = ? WHERE id = ?'
      );
      for (const subId of linked_subitem_ids) {
        if (typeof subId === 'string' && subId.trim()) {
          linkSubStmt.run(existing.node_id, req.params.id, subId.trim());
        }
      }
    }

    const updated = db.prepare('SELECT * FROM node_components WHERE id = ?').get(req.params.id) as unknown as ComponentRow;
    res.json({
      ...updated,
      custom_fields: safeJsonParse<CustomFieldItem[]>(updated.custom_fields, []),
      linked_transactions: getLinkedTransactionsForComponent(db, req.params.id),
      linked_subitems: getLinkedSubitemsForComponent(db, req.params.id),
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
