import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';

export function seedSampleHomelabData(db: DatabaseSync): { inserted: boolean } {
  const existingNodes = db.prepare('SELECT COUNT(*) as cnt FROM nodes').get() as { cnt: number };
  if (existingNodes.cnt > 0) {
    return { inserted: false };
  }

  const now = new Date().toISOString();

  // 1. Nodes
  const node1Id = crypto.randomUUID();
  const node2Id = crypto.randomUUID();

  const insertNode = db.prepare(`
    INSERT INTO nodes (id, name, node_role, node_type, status, ip_address, location, os, notes, custom_fields, sort_order, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertNode.run(
    node1Id,
    'HP EliteDesk 800 G4 SFF',
    'Proxmox Virtualization Host',
    'Server',
    'Active',
    '10.0.10.20',
    'Desk Rack Shelf 1',
    'Proxmox VE 8.3',
    'Primary virtualization host running Docker VMs, Home Assistant, and Pi-hole.',
    JSON.stringify([{ key: 'Idle Power', value: '18W' }, { key: 'Rack Unit', value: 'Shelf 1' }]),
    0,
    now,
    now
  );

  insertNode.run(
    node2Id,
    'TrueNAS Vault',
    'Primary NAS & Backup Target',
    'NAS',
    'Active',
    '10.0.10.30',
    'Closet 12U Rack',
    'TrueNAS SCALE 24.10',
    'Bulk media, Time Machine, and Proxmox PBS replication target.',
    JSON.stringify([{ key: 'Pool Layout', value: 'RAIDZ1 (3x 8TB)' }]),
    1,
    now,
    now
  );

  // 2. Components
  const insertComp = db.prepare(`
    INSERT INTO node_components (id, node_id, category, model_spec, summary, quantity, custom_fields, sort_order, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const node1Components = [
    { category: 'CPU', model_spec: 'Intel Core i5-8500 (Coffee Lake, 3.0–4.1 GHz)', summary: '6 cores / 6 threads', quantity: 1 },
    { category: 'RAM', model_spec: '2x16GB Crucial DDR4-2666 UDIMM', summary: '32GB', quantity: 2 },
    { category: 'Storage (OS)', model_spec: 'Samsung 980 NVMe M.2 2280', summary: '1TB', quantity: 1 },
    { category: 'Storage (Data)', model_spec: 'WD Blue 3D NAND SATA SSD', summary: '2TB', quantity: 1 },
    { category: 'NIC', model_spec: 'Intel I219-LM GbE + Intel X550-T2 Dual 10GbE', summary: '1G + 2x 10GbE', quantity: 1 },
    { category: 'MOBO', model_spec: 'HP Q370 Proprietary SFF Board', summary: 'Q370', quantity: 1 },
    { category: 'Fans', model_spec: 'Noctua NF-A8 PWM intake + stock blower', summary: '80mm Noctua', quantity: 1 },
  ];

  node1Components.forEach((c, idx) => {
    insertComp.run(crypto.randomUUID(), node1Id, c.category, c.model_spec, c.summary, c.quantity, '[]', idx, now, now);
  });

  const node2Components = [
    { category: 'CPU', model_spec: 'AMD Ryzen 5 PRO 4650G', summary: '6 cores / 12 threads', quantity: 1 },
    { category: 'RAM', model_spec: '2x32GB Kingston ECC DDR4-3200', summary: '64GB ECC', quantity: 2 },
    { category: 'Storage (OS)', model_spec: 'Kingston A400 240GB SATA SSD', summary: '240GB', quantity: 1 },
    { category: 'HBA / RAID', model_spec: 'LSI 9300-8i IT Mode PCIe 3.0', summary: '8-port SAS/SATA', quantity: 1 },
    { category: 'NIC', model_spec: 'Mellanox ConnectX-4 Lx Dual 25GbE SFP28', summary: '2x 25GbE', quantity: 1 },
  ];

  node2Components.forEach((c, idx) => {
    insertComp.run(crypto.randomUUID(), node2Id, c.category, c.model_spec, c.summary, c.quantity, '[]', idx, now, now);
  });

  // 3. Purchase & Sold History
  const insertTx = db.prepare(`
    INSERT INTO transactions (id, item_name, category, quantity, cost, sold_price, purchase_date, sold_date, vendor, status, description, custom_fields, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertTx.run(
    crypto.randomUUID(),
    'HP EliteDesk 800 G4 SFF (Barebone)',
    'Server / PC',
    1,
    240,
    null,
    '2025-03-14',
    '',
    'eBay',
    'Owned',
    'Came with i5-8500 and 8GB RAM; upgraded RAM and NVMe separately.',
    '[]',
    now,
    now
  );
  insertTx.run(
    crypto.randomUUID(),
    'Crucial 32GB Kit (2x16GB) DDR4-2666',
    'Memory',
    1,
    78,
    null,
    '2025-03-18',
    '',
    'Amazon',
    'Owned',
    'RAM upgrade for HP EliteDesk 800 G4 SFF.',
    '[]',
    now,
    now
  );
  insertTx.run(
    crypto.randomUUID(),
    'Dell OptiPlex 3060 Micro',
    'Server / PC',
    1,
    190,
    210,
    '2024-08-05',
    '2025-04-02',
    'Facebook Marketplace',
    'Sold',
    'Replaced by HP EliteDesk 800 G4 SFF for extra PCIe expansion.',
    '[]',
    now,
    now
  );

  // 4. Mass Storage Drives + sample SMART snapshot
  const drive1Id = crypto.randomUUID();
  const drive2Id = crypto.randomUUID();
  const drive3Id = crypto.randomUUID();

  const insertDrive = db.prepare(`
    INSERT INTO drives (id, name, model, drive_type, interface, capacity_gb, capacity_label, serial_number, assigned_node_id, status, description, custom_fields, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertDrive.run(
    drive1Id,
    'Proxmox Boot NVMe',
    'Samsung SSD 980 1TB',
    'NVMe SSD',
    'NVMe PCIe',
    1000,
    '1 TB',
    'S649NX0T123456',
    node1Id,
    'In Use',
    'OS & VM boot drive inside HP EliteDesk 800 G4 SFF.',
    '[]',
    now,
    now
  );
  insertDrive.run(
    drive2Id,
    'Vault Parity 1',
    'Seagate IronWolf 8TB (ST8000VN004)',
    '3.5" HDD',
    'SATA III',
    8000,
    '8 TB',
    'WWZ1A2B3',
    node2Id,
    'In Use',
    'Primary NAS array member #1.',
    '[]',
    now,
    now
  );
  insertDrive.run(
    drive3Id,
    'Ventoy Rescue USB',
    'SanDisk Extreme PRO 256GB',
    'USB Flash Drive',
    'USB-A',
    256,
    '256 GB',
    '4C5300012345',
    null,
    'Spare',
    'Bootable ISOs (Proxmox, TrueNAS, Ubuntu, Memtest86+).',
    '[]',
    now,
    now
  );

  const insertSmart = db.prepare(`
    INSERT INTO smart_snapshots (
      id, drive_id, recorded_at, health_status, temperature_c, power_on_hours, power_cycle_count,
      wear_level_pct, reallocated_sectors, pending_sectors, data_units_written_tb,
      raw_format, raw_payload, parsed_attributes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertSmart.run(
    crypto.randomUUID(),
    drive1Id,
    now,
    'PASSED',
    38,
    4120,
    94,
    3,
    0,
    0,
    14.6,
    'smartctl-json',
    JSON.stringify({
      model_name: 'Samsung SSD 980 1TB',
      serial_number: 'S649NX0T123456',
      smart_status: { passed: true },
      temperature: { current: 38 },
      power_on_time: { hours: 4120 },
      power_cycle_count: 94,
      nvme_smart_health_information_log: {
        percentage_used: 3,
        temperature: 38,
        power_on_hours: 4120,
        power_cycles: 94,
        data_units_written: 28500000,
      },
    }),
    JSON.stringify([
      { id: '0x01', name: 'Critical Warning', value: '0' },
      { id: '0x02', name: 'Temperature', value: '38 °C' },
      { id: '0x05', name: 'Percentage Used', value: '3%' },
      { id: '0x0C', name: 'Power On Hours', value: '4,120 hrs' },
      { id: '0x0E', name: 'Data Units Written', value: '14.6 TB' },
    ])
  );

  // 5. Wishlist
  const insertWish = db.prepare(`
    INSERT INTO wishlist_items (id, name, role, brand, model, estimated_cost, priority, status, url, description, custom_fields, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertWish.run(
    crypto.randomUUID(),
    'UniFi Pro Max 16 PoE',
    'Core Switch',
    'Ubiquiti',
    'USW-Pro-Max-16-PoE',
    649,
    'High',
    'Ready to Buy',
    'https://store.ui.com',
    '2.5GbE PoE++ core switch with 10G SFP+ uplinks for homelab rack.',
    JSON.stringify([{ key: 'Ports', value: '12x 1G + 4x 2.5G + 2x 10G SFP+' }]),
    now,
    now
  );
  insertWish.run(
    crypto.randomUUID(),
    'Bambu Lab A1 Mini',
    '3D Printer',
    'Bambu Lab',
    'A1 Mini',
    329,
    'Medium',
    'Watching Price',
    'https://bambulab.com',
    'For printing 10-inch rack mounts, Pi brackets, and cable combs.',
    '[]',
    now,
    now
  );

  return { inserted: true };
}
