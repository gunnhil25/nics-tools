import { Router } from 'express';
import { DatabaseSync } from 'node:sqlite';

export function createDashboardRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    const nodeStats = db
      .prepare(`
        SELECT
          COUNT(*) as total,
          SUM(CASE WHEN status = 'Active' THEN 1 ELSE 0 END) as active
        FROM nodes
      `)
      .get() as { total: number; active: number | null };

    const compCount = db
      .prepare('SELECT COUNT(*) as total FROM node_components')
      .get() as { total: number };

    const txStats = db
      .prepare(`
        SELECT
          COUNT(*) as total_items,
          COALESCE(SUM(cost), 0) as total_spent,
          COALESCE(SUM(COALESCE(sold_price, 0)), 0) as total_sold
        FROM transactions
      `)
      .get() as { total_items: number; total_spent: number; total_sold: number };

    const subStats = db
      .prepare('SELECT COALESCE(SUM(COALESCE(sold_price, 0)), 0) as sub_sold FROM transaction_subitems')
      .get() as { sub_sold: number };

    const totalSold = txStats.total_sold + subStats.sub_sold;

    const driveStats = db
      .prepare(`
        SELECT
          COUNT(*) as total,
          COALESCE(SUM(capacity_gb), 0) as total_capacity_gb,
          SUM(CASE WHEN status = 'In Use' THEN 1 ELSE 0 END) as in_use,
          SUM(CASE WHEN status = 'Spare' THEN 1 ELSE 0 END) as spare
        FROM drives
      `)
      .get() as { total: number; total_capacity_gb: number; in_use: number | null; spare: number | null };

    const storageByType = db
      .prepare(`
        SELECT drive_type, COUNT(*) as count, COALESCE(SUM(capacity_gb), 0) as capacity_gb
        FROM drives
        GROUP BY drive_type
        ORDER BY capacity_gb DESC
      `)
      .all() as Array<{ drive_type: string; count: number; capacity_gb: number }>;

    const driveHealth = db
      .prepare(`
        SELECT
          d.id,
          (
            SELECT s.health_status
            FROM smart_snapshots s
            WHERE s.drive_id = d.id
            ORDER BY s.recorded_at DESC
            LIMIT 1
          ) as latest_health
        FROM drives d
      `)
      .all() as Array<{ id: string; latest_health: string | null }>;

    const healthCounts = { PASSED: 0, WARNING: 0, FAILED: 0, UNKNOWN: 0 };
    for (const row of driveHealth) {
      const h = (row.latest_health ?? 'UNKNOWN') as keyof typeof healthCounts;
      if (h in healthCounts) {
        healthCounts[h]++;
      } else {
        healthCounts.UNKNOWN++;
      }
    }

    const wishlistStats = db
      .prepare(`
        SELECT
          COUNT(*) as total,
          COALESCE(SUM(CASE WHEN status != 'Purchased' THEN COALESCE(estimated_cost, 0) ELSE 0 END), 0) as active_budget,
          SUM(CASE WHEN priority = 'High' AND status != 'Purchased' THEN 1 ELSE 0 END) as high_priority
        FROM wishlist_items
      `)
      .get() as { total: number; active_budget: number; high_priority: number | null };

    const activeNodes = db
      .prepare(`
        SELECT n.id, n.name, n.node_role, n.node_type, n.status, n.ip_address, n.os,
          (SELECT COUNT(*) FROM node_components c WHERE c.node_id = n.id) as component_count
        FROM nodes n
        ORDER BY n.sort_order ASC, n.created_at DESC
        LIMIT 6
      `)
      .all();

    const topWishlist = db
      .prepare(`
        SELECT id, name, role, brand, model, estimated_cost, priority, status
        FROM wishlist_items
        WHERE status != 'Purchased'
        ORDER BY CASE priority WHEN 'High' THEN 0 WHEN 'Medium' THEN 1 ELSE 2 END, created_at DESC
        LIMIT 5
      `)
      .all();

    res.json({
      nodes: {
        total: nodeStats.total,
        active: nodeStats.active ?? 0,
        components: compCount.total,
      },
      financials: {
        total_items: txStats.total_items,
        total_spent: txStats.total_spent,
        total_sold: totalSold,
        net_cost: txStats.total_spent - totalSold,
      },
      storage: {
        total_drives: driveStats.total,
        total_capacity_gb: driveStats.total_capacity_gb,
        in_use: driveStats.in_use ?? 0,
        spare: driveStats.spare ?? 0,
        by_type: storageByType,
        health: healthCounts,
      },
      wishlist: {
        total: wishlistStats.total,
        active_budget: wishlistStats.active_budget,
        high_priority: wishlistStats.high_priority ?? 0,
      },
      recent: {
        nodes: activeNodes,
        wishlist: topWishlist,
      },
    });
  });

  return router;
}
