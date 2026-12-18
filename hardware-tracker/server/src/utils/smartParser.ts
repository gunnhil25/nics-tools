export interface ParsedSmartAttribute {
  id: string;
  name: string;
  value: string;
  raw?: string;
}

export interface ParsedSmartResult {
  raw_format: 'smartctl-json' | 'smartctl-text' | 'crystaldiskinfo' | 'unknown';
  health_status: 'PASSED' | 'WARNING' | 'FAILED' | 'UNKNOWN';
  model: string | null;
  serial_number: string | null;
  capacity_gb: number | null;
  temperature_c: number | null;
  power_on_hours: number | null;
  power_cycle_count: number | null;
  wear_level_pct: number | null;
  reallocated_sectors: number | null;
  pending_sectors: number | null;
  data_units_written_tb: number | null;
  parsed_attributes: ParsedSmartAttribute[];
}

function computeHealthStatus(params: {
  explicitPassed: boolean | null;
  explicitWarning?: boolean;
  reallocated: number | null;
  pending: number | null;
  wearPct: number | null;
  tempC: number | null;
  mediaErrors?: number | null;
}): 'PASSED' | 'WARNING' | 'FAILED' | 'UNKNOWN' {
  if (params.explicitPassed === false || (params.mediaErrors !== undefined && params.mediaErrors !== null && params.mediaErrors > 0)) {
    return 'FAILED';
  }
  if (
    params.explicitWarning ||
    (params.reallocated !== null && params.reallocated > 0) ||
    (params.pending !== null && params.pending > 0) ||
    (params.wearPct !== null && params.wearPct >= 80) ||
    (params.tempC !== null && params.tempC >= 60)
  ) {
    return 'WARNING';
  }
  if (params.explicitPassed === true) {
    return 'PASSED';
  }
  return 'UNKNOWN';
}

function parseSmartctlJson(obj: Record<string, unknown>): ParsedSmartResult {
  const model = typeof obj.model_name === 'string' ? obj.model_name : null;
  const serial = typeof obj.serial_number === 'string' ? obj.serial_number : null;

  let capacityGb: number | null = null;
  const userCap = obj.user_capacity as { bytes?: number } | undefined;
  if (userCap && typeof userCap.bytes === 'number') {
    capacityGb = Math.round((userCap.bytes / 1e9) * 100) / 100;
  }

  const smartStatus = obj.smart_status as { passed?: boolean } | undefined;
  const explicitPassed = typeof smartStatus?.passed === 'boolean' ? smartStatus.passed : null;

  const tempObj = obj.temperature as { current?: number } | undefined;
  let tempC = typeof tempObj?.current === 'number' ? tempObj.current : null;

  const potObj = obj.power_on_time as { hours?: number } | undefined;
  let powerOnHours = typeof potObj?.hours === 'number' ? potObj.hours : null;

  let powerCycleCount = typeof obj.power_cycle_count === 'number' ? obj.power_cycle_count : null;
  let wearPct: number | null = null;
  let reallocated: number | null = null;
  let pending: number | null = null;
  let dataUnitsWrittenTb: number | null = null;
  let mediaErrors: number | null = null;
  const attrs: ParsedSmartAttribute[] = [];

  // NVMe SMART log
  const nvme = obj.nvme_smart_health_information_log as Record<string, unknown> | undefined;
  if (nvme) {
    if (typeof nvme.temperature === 'number' && tempC === null) tempC = nvme.temperature;
    if (typeof nvme.power_on_hours === 'number' && powerOnHours === null) powerOnHours = nvme.power_on_hours;
    if (typeof nvme.power_cycles === 'number' && powerCycleCount === null) powerCycleCount = nvme.power_cycles;
    if (typeof nvme.percentage_used === 'number') wearPct = nvme.percentage_used;
    if (typeof nvme.media_errors === 'number') mediaErrors = nvme.media_errors;
    if (typeof nvme.data_units_written === 'number') {
      // 1 data unit = 1000 * 512 bytes = 512,000 bytes
      dataUnitsWrittenTb = Math.round(((nvme.data_units_written * 512000) / 1e12) * 100) / 100;
    }

    const nvmeKeys: Array<[string, string]> = [
      ['critical_warning', 'Critical Warning'],
      ['temperature', 'Temperature (°C)'],
      ['available_spare', 'Available Spare (%)'],
      ['percentage_used', 'Percentage Used (%)'],
      ['power_on_hours', 'Power On Hours'],
      ['power_cycles', 'Power Cycles'],
      ['unsafe_shutdowns', 'Unsafe Shutdowns'],
      ['media_errors', 'Media and Data Integrity Errors'],
    ];
    for (const [k, label] of nvmeKeys) {
      if (nvme[k] !== undefined) {
        attrs.push({ id: k, name: label, value: String(nvme[k]) });
      }
    }
    if (dataUnitsWrittenTb !== null) {
      attrs.push({ id: 'data_units_written_tb', name: 'Data Written (TB)', value: `${dataUnitsWrittenTb} TB` });
    }
  }

  // ATA SMART table
  const ataTable = (obj.ata_smart_attributes as { table?: Array<Record<string, unknown>> } | undefined)?.table;
  if (Array.isArray(ataTable)) {
    for (const row of ataTable) {
      const id = Number(row.id);
      const name = String(row.name ?? `Attr ${id}`);
      const rawObj = row.raw as { value?: number; string?: string } | undefined;
      const rawVal = typeof rawObj?.value === 'number' ? rawObj.value : null;
      const rawStr = rawObj?.string ?? (rawVal !== null ? String(rawVal) : String(row.value ?? ''));

      attrs.push({
        id: String(id),
        name,
        value: rawStr,
        raw: `norm=${row.value ?? '-'} worst=${row.worst ?? '-'} thresh=${row.thresh ?? '-'}`,
      });

      if (id === 5 && rawVal !== null) reallocated = rawVal;
      if (id === 197 && rawVal !== null) pending = rawVal;
      if ((id === 177 || id === 231 || id === 233) && wearPct === null) {
        // For SSD wearout indicators, normalized value often represents remaining life (100 -> 0)
        const norm = typeof row.value === 'number' ? row.value : null;
        if (norm !== null && norm >= 0 && norm <= 100) {
          wearPct = id === 231 ? 100 - norm : 100 - norm;
        }
      }
      if (id === 9 && powerOnHours === null && rawVal !== null) {
        powerOnHours = rawVal & 0xffffff;
      }
      if ((id === 194 || id === 190) && tempC === null && rawVal !== null) {
        tempC = rawVal & 0xff;
      }
    }
  }

  return {
    raw_format: 'smartctl-json',
    health_status: computeHealthStatus({
      explicitPassed,
      reallocated,
      pending,
      wearPct,
      tempC,
      mediaErrors,
    }),
    model,
    serial_number: serial,
    capacity_gb: capacityGb,
    temperature_c: tempC,
    power_on_hours: powerOnHours,
    power_cycle_count: powerCycleCount,
    wear_level_pct: wearPct,
    reallocated_sectors: reallocated,
    pending_sectors: pending,
    data_units_written_tb: dataUnitsWrittenTb,
    parsed_attributes: attrs,
  };
}

function parseSmartctlText(raw: string): ParsedSmartResult {
  const modelMatch = raw.match(/(?:Device Model|Model Number|Product):\s*(.+)/i);
  const serialMatch = raw.match(/Serial Number:\s*(.+)/i);
  const capMatch = raw.match(/(?:User Capacity|Total NVM Capacity):\s*[\d,]+\s*(?:bytes\s*)?\[([^\]]+)\]/i);
  const healthMatch = raw.match(/SMART overall-health self-assessment test result:\s*(PASSED|FAILED)/i);

  let capacityGb: number | null = null;
  if (capMatch) {
    const capStr = capMatch[1].trim();
    const numMatch = capStr.match(/([\d.]+)\s*(TB|GB|GiB|TiB)/i);
    if (numMatch) {
      const val = parseFloat(numMatch[1]);
      const unit = numMatch[2].toUpperCase();
      capacityGb = unit.startsWith('T') ? Math.round(val * 1000 * 100) / 100 : Math.round(val * 100) / 100;
    }
  }

  let explicitPassed: boolean | null = null;
  if (healthMatch) {
    explicitPassed = healthMatch[1].toUpperCase() === 'PASSED';
  }

  let tempC: number | null = null;
  const tempMatch = raw.match(/^Temperature:\s*(\d+)\s*Celsius/im);
  if (tempMatch) tempC = parseInt(tempMatch[1], 10);

  let powerOnHours: number | null = null;
  const pohMatch = raw.match(/^Power On Hours:\s*([\d,]+)/im);
  if (pohMatch) powerOnHours = parseInt(pohMatch[1].replace(/,/g, ''), 10);

  let powerCycleCount: number | null = null;
  const pccMatch = raw.match(/^Power Cycles:\s*([\d,]+)/im);
  if (pccMatch) powerCycleCount = parseInt(pccMatch[1].replace(/,/g, ''), 10);

  let wearPct: number | null = null;
  const wearMatch = raw.match(/^Percentage Used:\s*(\d+)%/im);
  if (wearMatch) wearPct = parseInt(wearMatch[1], 10);

  let dataUnitsWrittenTb: number | null = null;
  const duwMatch = raw.match(/^Data Units Written:\s*[\d,]+\s*\[([\d.]+)\s*(TB|GB)\]/im);
  if (duwMatch) {
    const val = parseFloat(duwMatch[1]);
    dataUnitsWrittenTb = duwMatch[2].toUpperCase() === 'TB' ? val : Math.round((val / 1000) * 100) / 100;
  }

  let reallocated: number | null = null;
  let pending: number | null = null;
  const attrs: ParsedSmartAttribute[] = [];

  // Parse ATA attribute rows: ID# ATTRIBUTE_NAME FLAG VALUE WORST THRESH TYPE UPDATED WHEN_FAILED RAW_VALUE
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/^\s*(\d{1,3})\s+([A-Za-z0-9_-]+)\s+0x[0-9a-fA-F]+\s+\d+\s+\d+\s+\d+\s+\S+\s+\S+\s+\S+\s+(.+)$/);
    if (m) {
      const id = parseInt(m[1], 10);
      const name = m[2];
      const rawValStr = m[3].trim();
      const firstInt = parseInt(rawValStr.split(/\s+/)[0], 10);
      attrs.push({ id: String(id), name, value: rawValStr });

      if (id === 5 && !Number.isNaN(firstInt)) reallocated = firstInt;
      if (id === 197 && !Number.isNaN(firstInt)) pending = firstInt;
      if (id === 9 && powerOnHours === null && !Number.isNaN(firstInt)) powerOnHours = firstInt;
      if (id === 12 && powerCycleCount === null && !Number.isNaN(firstInt)) powerCycleCount = firstInt;
      if ((id === 194 || id === 190) && tempC === null && !Number.isNaN(firstInt)) tempC = firstInt;
    }
  }

  return {
    raw_format: 'smartctl-text',
    health_status: computeHealthStatus({
      explicitPassed,
      reallocated,
      pending,
      wearPct,
      tempC,
    }),
    model: modelMatch ? modelMatch[1].trim() : null,
    serial_number: serialMatch ? serialMatch[1].trim() : null,
    capacity_gb: capacityGb,
    temperature_c: tempC,
    power_on_hours: powerOnHours,
    power_cycle_count: powerCycleCount,
    wear_level_pct: wearPct,
    reallocated_sectors: reallocated,
    pending_sectors: pending,
    data_units_written_tb: dataUnitsWrittenTb,
    parsed_attributes: attrs,
  };
}

function parseCrystalDiskInfo(raw: string): ParsedSmartResult {
  const modelMatch = raw.match(/^\s*Model\s*:\s*(.+)$/im);
  const serialMatch = raw.match(/^\s*Serial Number\s*:\s*(.+)$/im);
  const sizeMatch = raw.match(/^\s*Disk Size\s*:\s*([\d.]+)\s*(TB|GB)/im);
  const healthMatch = raw.match(/^\s*Health Status\s*:\s*(.+)$/im);
  const tempMatch = raw.match(/^\s*Temperature\s*:\s*(\d+)\s*C/im);
  const pohMatch = raw.match(/^\s*Power On Hours\s*:\s*([\d,]+)\s*hours/im);
  const pocMatch = raw.match(/^\s*Power On Count\s*:\s*([\d,]+)\s*count/im);

  let capacityGb: number | null = null;
  if (sizeMatch) {
    const val = parseFloat(sizeMatch[1]);
    capacityGb = sizeMatch[2].toUpperCase() === 'TB' ? Math.round(val * 1000 * 100) / 100 : Math.round(val * 100) / 100;
  }

  let explicitPassed: boolean | null = null;
  let explicitWarning = false;
  let wearPct: number | null = null;

  if (healthMatch) {
    const h = healthMatch[1].trim();
    if (/good/i.test(h)) {
      explicitPassed = true;
      const pctMatch = h.match(/(\d+)\s*%/);
      if (pctMatch) {
        wearPct = 100 - parseInt(pctMatch[1], 10);
      }
    } else if (/caution/i.test(h)) {
      explicitPassed = true;
      explicitWarning = true;
    } else if (/bad/i.test(h)) {
      explicitPassed = false;
    }
  }

  const tempC = tempMatch ? parseInt(tempMatch[1], 10) : null;
  const powerOnHours = pohMatch ? parseInt(pohMatch[1].replace(/,/g, ''), 10) : null;
  const powerCycleCount = pocMatch ? parseInt(pocMatch[1].replace(/,/g, ''), 10) : null;

  let reallocated: number | null = null;
  let pending: number | null = null;
  const attrs: ParsedSmartAttribute[] = [];

  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    // CrystalDiskInfo attribute line: 05 100 100 __0 000000000000 Reallocated Sectors Count
    const m = line.match(/^\s*([0-9A-Fa-f]{2})\s+\d+\s+\d+\s+[\d_]+\s+([0-9A-Fa-f]{12})\s+(.+)$/);
    if (m) {
      const hexId = m[1].toUpperCase();
      const rawVal = parseInt(m[2], 16);
      const name = m[3].trim();
      attrs.push({ id: hexId, name, value: String(rawVal), raw: m[2] });
      if (hexId === '05') reallocated = rawVal;
      if (hexId === 'C5') pending = rawVal;
    }
  }

  return {
    raw_format: 'crystaldiskinfo',
    health_status: computeHealthStatus({
      explicitPassed,
      explicitWarning,
      reallocated,
      pending,
      wearPct,
      tempC,
    }),
    model: modelMatch ? modelMatch[1].trim() : null,
    serial_number: serialMatch ? serialMatch[1].trim() : null,
    capacity_gb: capacityGb,
    temperature_c: tempC,
    power_on_hours: powerOnHours,
    power_cycle_count: powerCycleCount,
    wear_level_pct: wearPct,
    reallocated_sectors: reallocated,
    pending_sectors: pending,
    data_units_written_tb: null,
    parsed_attributes: attrs,
  };
}

export interface ParsedSmartCandidate extends ParsedSmartResult {
  raw_block: string;
}

export function extractCrystalDiskInfoBlocks(raw: string): string[] {
  // Match numbered drive headers:
  // ----------------------------------------------------------------------------
  //  (01) Drive Name
  // ----------------------------------------------------------------------------
  const headerRegex = /^-{10,}\r?\n\s*\(\d+\)\s+.+\r?\n-{10,}/gm;
  const matches = [...raw.matchAll(headerRegex)];

  if (matches.length >= 2) {
    const blocks: string[] = [];
    for (let i = 0; i < matches.length; i++) {
      const start = matches[i].index ?? 0;
      const end = i + 1 < matches.length ? (matches[i + 1].index ?? raw.length) : raw.length;
      const block = raw.slice(start, end).trim();
      if (/^\s*Model\s*:/im.test(block)) {
        blocks.push(block);
      }
    }
    if (blocks.length > 0) return blocks;
  }

  // Fallback: split before each `Model :` line if multiple exist without dashed headers
  const modelLineRegex = /^\s*Model\s*:/gim;
  const modelMatches = [...raw.matchAll(modelLineRegex)];
  if (modelMatches.length >= 2) {
    const blocks: string[] = [];
    for (let i = 0; i < modelMatches.length; i++) {
      const start = modelMatches[i].index ?? 0;
      const end = i + 1 < modelMatches.length ? (modelMatches[i + 1].index ?? raw.length) : raw.length;
      blocks.push(raw.slice(start, end).trim());
    }
    return blocks;
  }

  return [raw];
}

export function parseSmartDataCandidates(rawInput: string): ParsedSmartCandidate[] {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return [{ ...parseSmartData(rawInput), raw_block: rawInput }];
  }

  if (
    !trimmed.startsWith('{') &&
    (/CrystalDiskInfo/i.test(trimmed) || (/^\s*Health Status\s*:/im.test(trimmed) && /^\s*Model\s*:/im.test(trimmed)))
  ) {
    const blocks = extractCrystalDiskInfoBlocks(trimmed);
    if (blocks.length > 1) {
      const parsed = blocks
        .map((block) => ({ ...parseCrystalDiskInfo(block), raw_block: block }))
        .filter((r) => r.model || r.serial_number || r.parsed_attributes.length > 0);
      if (parsed.length > 0) {
        return parsed;
      }
    }
  }

  return [{ ...parseSmartData(rawInput), raw_block: rawInput }];
}

export function selectBestSmartCandidate(
  candidates: ParsedSmartCandidate[],
  hint?: { name?: string; model?: string; serial_number?: string; driveIndex?: number }
): { selected: ParsedSmartCandidate; selectedIndex: number } {
  if (
    hint?.driveIndex !== undefined &&
    Number.isInteger(hint.driveIndex) &&
    hint.driveIndex >= 0 &&
    hint.driveIndex < candidates.length
  ) {
    return { selected: candidates[hint.driveIndex], selectedIndex: hint.driveIndex };
  }

  if (candidates.length <= 1 || !hint) {
    return { selected: candidates[0], selectedIndex: 0 };
  }

  const targetSerial = (hint.serial_number ?? '').trim().toLowerCase();
  const targetTokens = `${hint.model ?? ''} ${hint.name ?? ''}`
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);

  let bestIdx = 0;
  let bestScore = -1;

  candidates.forEach((cand, idx) => {
    let score = 0;
    const candSerial = (cand.serial_number ?? '').trim().toLowerCase();
    const candModel = (cand.model ?? '').toLowerCase();

    if (targetSerial && candSerial && targetSerial === candSerial) {
      score += 1000;
    }

    if (candModel && targetTokens.length > 0) {
      for (const tok of targetTokens) {
        if (candModel.includes(tok)) {
          score += tok.length >= 4 ? 10 : 3;
        }
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  });

  return { selected: candidates[bestIdx], selectedIndex: bestIdx };
}

export function parseSmartData(rawInput: string): ParsedSmartResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      raw_format: 'unknown',
      health_status: 'UNKNOWN',
      model: null,
      serial_number: null,
      capacity_gb: null,
      temperature_c: null,
      power_on_hours: null,
      power_cycle_count: null,
      wear_level_pct: null,
      reallocated_sectors: null,
      pending_sectors: null,
      data_units_written_tb: null,
      parsed_attributes: [],
    };
  }

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      return parseSmartctlJson(parsed);
    } catch {
      // Fall through to text parsers
    }
  }

  if (/CrystalDiskInfo/i.test(trimmed) || (/^\s*Health Status\s*:/im.test(trimmed) && /^\s*Model\s*:/im.test(trimmed))) {
    return parseCrystalDiskInfo(trimmed);
  }

  if (/smartctl/i.test(trimmed) || /SMART overall-health/i.test(trimmed) || /SMART\/Health Information/i.test(trimmed)) {
    return parseSmartctlText(trimmed);
  }

  // Fallback attempt as smartctl-text if it contains recognizable fields
  const fallback = parseSmartctlText(trimmed);
  if (fallback.model || fallback.serial_number || fallback.parsed_attributes.length > 0) {
    return fallback;
  }

  return {
    raw_format: 'unknown',
    health_status: 'UNKNOWN',
    model: null,
    serial_number: null,
    capacity_gb: null,
    temperature_c: null,
    power_on_hours: null,
    power_cycle_count: null,
    wear_level_pct: null,
    reallocated_sectors: null,
    pending_sectors: null,
    data_units_written_tb: null,
    parsed_attributes: [],
  };
}
