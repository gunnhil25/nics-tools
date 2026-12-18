import { describe, it, expect } from 'vitest';
import { parseSmartData } from '../server/src/utils/smartParser.js';

describe('parseSmartData', () => {
  it('parses smartctl -a -j NVMe JSON output', () => {
    const sampleJson = JSON.stringify({
      model_name: 'Samsung SSD 980 PRO 1TB',
      serial_number: 'S5GXNX0T123456',
      user_capacity: { bytes: 1000204886016 },
      smart_status: { passed: true },
      temperature: { current: 41 },
      power_on_time: { hours: 3250 },
      power_cycle_count: 42,
      nvme_smart_health_information_log: {
        critical_warning: 0,
        temperature: 41,
        available_spare: 100,
        percentage_used: 4,
        data_units_written: 19531250,
        power_on_hours: 3250,
        power_cycles: 42,
        media_errors: 0,
      },
    });

    const result = parseSmartData(sampleJson);
    expect(result.raw_format).toBe('smartctl-json');
    expect(result.health_status).toBe('PASSED');
    expect(result.model).toBe('Samsung SSD 980 PRO 1TB');
    expect(result.serial_number).toBe('S5GXNX0T123456');
    expect(result.capacity_gb).toBeCloseTo(1000.2, 1);
    expect(result.temperature_c).toBe(41);
    expect(result.power_on_hours).toBe(3250);
    expect(result.wear_level_pct).toBe(4);
    expect(result.data_units_written_tb).toBe(10);
  });

  it('detects WARNING when ATA reallocated or pending sectors > 0', () => {
    const sampleAtaJson = JSON.stringify({
      model_name: 'ST8000VN004-2M2101',
      serial_number: 'WKD12345',
      user_capacity: { bytes: 8001563222016 },
      smart_status: { passed: true },
      ata_smart_attributes: {
        table: [
          { id: 5, name: 'Reallocated_Sector_Ct', value: 99, worst: 99, thresh: 10, raw: { value: 8, string: '8' } },
          { id: 9, name: 'Power_On_Hours', value: 95, worst: 95, thresh: 0, raw: { value: 12400, string: '12400' } },
          { id: 194, name: 'Temperature_Celsius', value: 36, worst: 45, thresh: 0, raw: { value: 36, string: '36' } },
        ],
      },
    });

    const result = parseSmartData(sampleAtaJson);
    expect(result.raw_format).toBe('smartctl-json');
    expect(result.health_status).toBe('WARNING');
    expect(result.reallocated_sectors).toBe(8);
    expect(result.power_on_hours).toBe(12400);
    expect(result.temperature_c).toBe(36);
  });

  it('parses smartctl -a plain text output', () => {
    const text = `
smartctl 7.4 2023-08-01 r5530 [x86_64-linux-6.8.12]
Model Number:                       WD_BLACK SN850X 2000GB
Serial Number:                      23456A800112
Total NVM Capacity:                 2,000,398,934,016 [2.00 TB]
SMART overall-health self-assessment test result: PASSED

SMART/Health Information (NVMe Log 0x02)
Temperature:                        39 Celsius
Percentage Used:                    2%
Data Units Written:                 12,000,000 [6.14 TB]
Power Cycles:                       118
Power On Hours:                     2,150
`;
    const result = parseSmartData(text);
    expect(result.raw_format).toBe('smartctl-text');
    expect(result.health_status).toBe('PASSED');
    expect(result.model).toBe('WD_BLACK SN850X 2000GB');
    expect(result.serial_number).toBe('23456A800112');
    expect(result.capacity_gb).toBe(2000);
    expect(result.temperature_c).toBe(39);
    expect(result.wear_level_pct).toBe(2);
    expect(result.power_on_hours).toBe(2150);
    expect(result.data_units_written_tb).toBe(6.14);
  });

  it('parses CrystalDiskInfo text export', () => {
    const cdi = `
----------------------------------------------------------------------------
CrystalDiskInfo 9.2.2 (C) 2008-2024 hiyohiyo
----------------------------------------------------------------------------
           Model : Crucial MX500 1000GB
   Serial Number : 2134E5B12345
       Disk Size : 1000.2 GB
   Health Status : Good (98 %)
     Temperature : 34 C
  Power On Hours : 5420 hours
  Power On Count : 210 count
-- S.M.A.R.T. --------------------------------------------------------------
ID Cur Wor Thr RawValues(6) Attribute Name
05 100 100 _10 000000000000 Reallocated Sectors Count
C5 100 100 __0 000000000000 Current Pending Sector Count
`;
    const result = parseSmartData(cdi);
    expect(result.raw_format).toBe('crystaldiskinfo');
    expect(result.health_status).toBe('PASSED');
    expect(result.model).toBe('Crucial MX500 1000GB');
    expect(result.serial_number).toBe('2134E5B12345');
    expect(result.capacity_gb).toBe(1000.2);
    expect(result.temperature_c).toBe(34);
    expect(result.power_on_hours).toBe(5420);
    expect(result.power_cycle_count).toBe(210);
    expect(result.wear_level_pct).toBe(2);
    expect(result.reallocated_sectors).toBe(0);
    expect(result.pending_sectors).toBe(0);
  });
});
