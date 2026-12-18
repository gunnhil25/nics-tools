import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createDatabase } from '../server/src/db/database.js';
import { createApp } from '../server/src/app.js';

describe('Hardware Tracker API', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    const db = createDatabase(':memory:');
    app = createApp(db);
  });

  it('returns health status and seeded default options', async () => {
    const healthRes = await request(app).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.status).toBe('ok');

    const optsRes = await request(app).get('/api/options?scope=wishlist_role');
    expect(optsRes.status).toBe(200);
    expect(optsRes.body.some((o: { label: string }) => o.label === 'Core Switch')).toBe(true);
  });

  it('creates a node and its components with custom category', async () => {
    const nodeRes = await request(app)
      .post('/api/nodes')
      .send({
        name: 'Lenovo P330 Tiny',
        node_role: 'OPNsense Router',
        node_type: 'Router / Firewall',
        status: 'Active',
        ip_address: '10.0.10.1',
        os: 'OPNsense 24.7',
        custom_fields: [{ key: 'Idle Power', value: '14W' }],
      });
    expect(nodeRes.status).toBe(201);
    expect(nodeRes.body.node_role).toBe('OPNsense Router');
    const nodeId = nodeRes.body.id;

    const compRes = await request(app)
      .post(`/api/nodes/${nodeId}/components`)
      .send({
        category: 'CPU',
        model_spec: 'Intel Core i5-8500T',
        summary: '6 cores / 6 threads',
        quantity: 1,
      });
    expect(compRes.status).toBe(201);

    const listRes = await request(app).get('/api/nodes');
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveLength(1);
    expect(listRes.body[0].node_role).toBe('OPNsense Router');
    expect(listRes.body[0].components).toHaveLength(1);
    expect(listRes.body[0].components[0].summary).toBe('6 cores / 6 threads');

    const updRes = await request(app)
      .put(`/api/nodes/${nodeId}`)
      .send({ node_role: 'Core OPNsense Firewall' });
    expect(updRes.status).toBe(200);
    expect(updRes.body.node_role).toBe('Core OPNsense Firewall');
  });

  it('reorders hardware nodes and persists sort_order', async () => {
    const n1 = await request(app).post('/api/nodes').send({ name: 'Node A' });
    const n2 = await request(app).post('/api/nodes').send({ name: 'Node B' });
    expect(n1.status).toBe(201);
    expect(n2.status).toBe(201);

    const reorderRes = await request(app)
      .post('/api/nodes/reorder')
      .send({ orderedIds: [n2.body.id, n1.body.id] });
    expect(reorderRes.status).toBe(200);

    const listRes = await request(app).get('/api/nodes');
    expect(listRes.status).toBe(200);
    expect(listRes.body.map((n: { name: string }) => n.name)).toEqual(['Node B', 'Node A']);
  });

  it('supports custom options creation and custom field definitions', async () => {
    const optRes = await request(app)
      .post('/api/options')
      .send({ scope: 'wishlist_role', label: 'Zigbee Hub', color: '#FF9500' });
    expect(optRes.status).toBe(201);
    expect(optRes.body.label).toBe('Zigbee Hub');

    const defRes = await request(app)
      .post('/api/field-defs')
      .send({ entity_type: 'node', field_name: 'TDP', field_type: 'number', unit: 'W' });
    expect(defRes.status).toBe(201);
    expect(defRes.body.field_name).toBe('TDP');
  });

  it('creates a drive, imports SMART data, and auto-fills metadata', async () => {
    const driveRes = await request(app)
      .post('/api/drives')
      .send({ name: 'Boot NVMe', drive_type: 'NVMe SSD', interface: 'NVMe PCIe' });
    expect(driveRes.status).toBe(201);
    const driveId = driveRes.body.id;

    const smartPayload = JSON.stringify({
      model_name: 'Samsung SSD 980 1TB',
      serial_number: 'S649NX0T999999',
      user_capacity: { bytes: 1000000000000 },
      smart_status: { passed: true },
      temperature: { current: 37 },
      power_on_time: { hours: 1500 },
    });

    const smartRes = await request(app)
      .post(`/api/drives/${driveId}/smart`)
      .send({ rawPayload: smartPayload, autoFill: true });
    expect(smartRes.status).toBe(201);
    expect(smartRes.body.health_status).toBe('PASSED');
    expect(smartRes.body.temperature_c).toBe(37);

    const drivesList = await request(app).get('/api/drives');
    expect(drivesList.body[0].model).toBe('Samsung SSD 980 1TB');
    expect(drivesList.body[0].serial_number).toBe('S649NX0T999999');
    expect(drivesList.body[0].latest_smart.health_status).toBe('PASSED');
  });

  it('converts wishlist item to purchase history transaction', async () => {
    const wishRes = await request(app)
      .post('/api/wishlist')
      .send({
        name: 'Sonoff Zigbee 3.0 Dongle',
        role: 'Zigbee Hub',
        brand: 'Sonoff',
        model: 'ZBDongle-P',
        estimated_cost: 35,
        priority: 'High',
      });
    expect(wishRes.status).toBe(201);

    const buyRes = await request(app)
      .post(`/api/wishlist/${wishRes.body.id}/purchase`)
      .send({ actual_cost: 32, vendor: 'AliExpress' });
    expect(buyRes.status).toBe(201);
    expect(buyRes.body.wishlist_item.status).toBe('Purchased');
    expect(buyRes.body.transaction.cost).toBe(32);

    const txRes = await request(app).get('/api/transactions');
    expect(txRes.body).toHaveLength(1);
    expect(txRes.body[0].vendor).toBe('AliExpress');
  });

  it('exports and imports full backup JSON', async () => {
    await request(app).post('/api/seed');
    const expRes = await request(app).get('/api/export');
    expect(expRes.status).toBe(200);
    expect(expRes.body.nodes.length).toBeGreaterThan(0);

    await request(app).post('/api/reset');
    const afterReset = await request(app).get('/api/nodes');
    expect(afterReset.body).toHaveLength(0);

    const impRes = await request(app).post('/api/import').send(expRes.body);
    expect(impRes.status).toBe(200);

    const afterImport = await request(app).get('/api/nodes');
    expect(afterImport.body.length).toBe(expRes.body.nodes.length);
  });

  it('supports bi-directional linking between transactions and active hardware nodes/components', async () => {
    const nodeRes = await request(app)
      .post('/api/nodes')
      .send({ name: 'Windows 11 Workstation', node_type: 'Workstation' });
    const nodeId = nodeRes.body.id;

    const compRes = await request(app)
      .post(`/api/nodes/${nodeId}/components`)
      .send({ category: 'CPU', model_spec: 'AMD Ryzen 5 5600X', summary: '6C / 12T' });
    const compId = compRes.body.id;

    // 1. Link from Purchase History side
    const txRes = await request(app)
      .post('/api/transactions')
      .send({
        item_name: 'AMD Ryzen 5 5600X CPU',
        category: 'CPU',
        cost: 210,
        quantity: 1,
        linked_node_id: nodeId,
        linked_component_id: compId,
      });
    expect(txRes.status).toBe(201);
    expect(txRes.body.linked_node_name).toBe('Windows 11 Workstation');
    expect(txRes.body.linked_component_category).toBe('CPU');

    const nodesRes = await request(app).get('/api/nodes');
    expect(nodesRes.body[0].total_linked_cost).toBe(210);
    expect(nodesRes.body[0].components[0].linked_transactions).toHaveLength(1);

    // 2. Unlink from Active Hardware component side
    const unlinkRes = await request(app)
      .put(`/api/components/${compId}`)
      .send({ linked_transaction_id: null });
    expect(unlinkRes.status).toBe(200);
    expect(unlinkRes.body.linked_transactions).toHaveLength(0);

    // 3. Re-link from Active Hardware component side with multiple purchases (e.g. 2 RAM pairs)
    const tx2Res = await request(app)
      .post('/api/transactions')
      .send({
        item_name: 'Corsair Vengeance 16GB Pair #1',
        category: 'Memory',
        cost: 179,
        quantity: 2,
      });
    const tx3Res = await request(app)
      .post('/api/transactions')
      .send({
        item_name: 'Corsair Vengeance 16GB Pair #2',
        category: 'Memory',
        cost: 169,
        quantity: 2,
      });
    expect(tx2Res.status).toBe(201);
    expect(tx3Res.status).toBe(201);

    const ramComp = await request(app)
      .post(`/api/nodes/${nodeId}/components`)
      .send({
        category: 'RAM',
        model_spec: '4x8GB Corsair Vengeance DDR4',
        summary: '32GB',
        quantity: 4,
        linked_transaction_ids: [tx2Res.body.id, tx3Res.body.id],
      });
    expect(ramComp.status).toBe(201);
    expect(ramComp.body.linked_transactions).toHaveLength(2);

    const dashRes = await request(app).get('/api/dashboard');
    expect(dashRes.status).toBe(200);
    // 210 + 179 + 169 = 558 (cost is stored as Total Cost, not multiplied by quantity)
    expect(dashRes.body.financials.total_spent).toBe(558);

    const relinkRes = await request(app)
      .put(`/api/components/${compId}`)
      .send({ linked_transaction_ids: [txRes.body.id] });
    expect(relinkRes.status).toBe(200);
    expect(relinkRes.body.linked_transactions).toHaveLength(1);
    expect(relinkRes.body.linked_transactions[0].item_name).toBe('AMD Ryzen 5 5600X CPU');
  });

  it('assigns sequential sort_order to new transactions and persists reordering', async () => {
    const t1 = await request(app).post('/api/transactions').send({ item_name: 'First Item', cost: 10 });
    const t2 = await request(app).post('/api/transactions').send({ item_name: 'Second Item', cost: 20 });
    const t3 = await request(app).post('/api/transactions').send({ item_name: 'Third Item', cost: 30 });
    expect(t1.body.sort_order).toBe(0);
    expect(t2.body.sort_order).toBe(1);
    expect(t3.body.sort_order).toBe(2);

    const reorderRes = await request(app)
      .post('/api/transactions/reorder')
      .send({ orderedIds: [t3.body.id, t1.body.id, t2.body.id] });
    expect(reorderRes.status).toBe(200);

    const listRes = await request(app).get('/api/transactions');
    expect(listRes.body.map((t: { item_name: string }) => t.item_name)).toEqual([
      'Third Item',
      'First Item',
      'Second Item',
    ]);
  });

  it('links multiple drives to a single purchase record bi-directionally', async () => {
    const txRes = await request(app)
      .post('/api/transactions')
      .send({ item_name: 'Seagate IronWolf 8TB x2', category: 'Storage', cost: 420, quantity: 2 });
    expect(txRes.status).toBe(201);

    const d1 = await request(app).post('/api/drives').send({
      name: 'Vault Disk 1',
      drive_type: '3.5" HDD',
      capacity_gb: 8000,
      linked_transaction_id: txRes.body.id,
    });
    const d2 = await request(app).post('/api/drives').send({
      name: 'Vault Disk 2',
      drive_type: '3.5" HDD',
      capacity_gb: 8000,
      linked_transaction_id: txRes.body.id,
    });
    expect(d1.status).toBe(201);
    expect(d2.status).toBe(201);
    expect(d1.body.linked_transaction_name).toBe('Seagate IronWolf 8TB x2');
    expect(d1.body.linked_transaction_cost).toBe(420);

    const txList = await request(app).get('/api/transactions');
    expect(txList.body[0].linked_drives).toHaveLength(2);
  });

  it('inspects multi-drive CrystalDiskInfo paste and imports the selected drive index', async () => {
    const wdDrive = await request(app).post('/api/drives').send({
      name: 'WD 10TB HDD',
      drive_type: '3.5" HDD',
    });
    expect(wdDrive.status).toBe(201);

    const multiDump = `
----------------------------------------------------------------------------
 (01) Kingston SNV2S1000G
----------------------------------------------------------------------------
           Model : Kingston SNV2S1000G
   Serial Number : KING123
       Disk Size : 1000.2 GB
   Health Status : Good (99 %)
     Temperature : 33 C
  Power On Hours : 900 hours

----------------------------------------------------------------------------
 (02) WDC WD100EFAX-68LHPN0
----------------------------------------------------------------------------
           Model : WDC WD100EFAX-68LHPN0
   Serial Number : WD10TB99
       Disk Size : 10000.8 GB
   Health Status : Good
     Temperature : 40 C
  Power On Hours : 15200 hours
`;

    const inspectRes = await request(app)
      .post('/api/smart/inspect')
      .send({ rawPayload: multiDump, driveId: wdDrive.body.id });
    expect(inspectRes.status).toBe(200);
    expect(inspectRes.body.count).toBe(2);
    expect(inspectRes.body.candidates[1].model).toBe('WDC WD100EFAX-68LHPN0');

    const importRes = await request(app)
      .post(`/api/drives/${wdDrive.body.id}/smart`)
      .send({ rawPayload: multiDump, autoFill: true, driveIndex: 1 });
    expect(importRes.status).toBe(201);
    expect(importRes.body.temperature_c).toBe(40);
    expect(importRes.body.power_on_hours).toBe(15200);

    const drivesList = await request(app).get('/api/drives');
    const updatedWd = drivesList.body.find((d: { id: string }) => d.id === wdDrive.body.id);
    expect(updatedWd.model).toBe('WDC WD100EFAX-68LHPN0');
    expect(updatedWd.serial_number).toBe('WD10TB99');
  });

  it('supports bundle sub-items, moving parts between nodes, and partial sale roll-ups', async () => {
    const pc1 = await request(app).post('/api/nodes').send({ name: 'HP EliteDesk 800 G4' });
    const pc2 = await request(app).post('/api/nodes').send({ name: 'Other PC' });
    const pc2Storage = await request(app)
      .post(`/api/nodes/${pc2.body.id}/components`)
      .send({ category: 'Storage (Data)', model_spec: 'SanDisk 256GB NVMe', summary: '256GB' });

    const bundleTx = await request(app)
      .post('/api/transactions')
      .send({
        item_name: 'HP EliteDesk 800 G4 Bundle',
        category: 'Server / PC',
        cost: 200,
        vendor: 'Facebook Marketplace',
        subitems: [
          { name: 'Intel Core i5-8500', category: 'CPU', linked_node_id: pc1.body.id },
          { name: 'SK Hynix 16GB DDR4', category: 'RAM' },
          {
            name: 'SanDisk 256GB NVMe SSD',
            category: 'Storage (Data)',
            linked_node_id: pc2.body.id,
            linked_component_id: pc2Storage.body.id,
          },
        ],
      });
    expect(bundleTx.status).toBe(201);
    expect(bundleTx.body.subitems).toHaveLength(3);

    const ramSub = bundleTx.body.subitems.find((s: { name: string }) => s.name === 'SK Hynix 16GB DDR4');
    const soldSub = await request(app)
      .put(`/api/transactions/subitems/${ramSub.id}`)
      .send({ status: 'Sold', sold_price: 50, sold_date: '2026-12-19' });
    expect(soldSub.status).toBe(200);
    expect(soldSub.body.sold_price).toBe(50);

    const txList = await request(app).get('/api/transactions');
    expect(txList.body[0].effective_sold_price).toBe(50);

    const dash = await request(app).get('/api/dashboard');
    expect(dash.body.financials.total_spent).toBe(200);
    expect(dash.body.financials.total_sold).toBe(50);
    expect(dash.body.financials.net_cost).toBe(150);

    const nodes = await request(app).get('/api/nodes');
    const otherPc = nodes.body.find((n: { id: string }) => n.id === pc2.body.id);
    expect(otherPc.components[0].linked_subitems).toHaveLength(1);
    expect(otherPc.components[0].linked_subitems[0].bundle_name).toBe('HP EliteDesk 800 G4 Bundle');
  });
});
