import type { HealthUnit, MonthlyMetric, RiskAlert } from '../types';
import { ALERT_CATEGORY_LABELS, ALERT_SEVERITY_LABELS, ALERT_STATUS_LABELS } from '../types';

export interface ParsedHdcRow {
  rowIndex: number;
  rawCode: string;
  unit: HealthUnit | null;
  periodKey: string;
  fiscalYear: number;
  month: number;
  totalElderly: number;
  adlScreened: number;
  adlSocial: number;
  adlHome: number;
  adlBed: number;
  dmTotal: number;
  dmControlled: number;
  htTotal: number;
  htControlled: number;
  ltcTarget: number;
  ltcCarePlan: number;
  fallRiskCount: number;
  depressionRiskCount: number;
  errors: string[];
}

export const HDC_CSV_HEADERS = [
  'hcode',
  'period_key',
  'total_60plus',
  'adl_screened',
  'adl_social_12_20',
  'adl_home_5_11',
  'adl_bed_0_4',
  'dm_total',
  'dm_controlled',
  'ht_total',
  'ht_controlled',
  'ltc_target',
  'careplan_done',
  'fall_risk',
  'depression_risk',
];

export type HdcMappableFieldKey =
  | 'hcode'
  | 'periodKey'
  | 'totalElderly'
  | 'adlScreened'
  | 'adlSocial'
  | 'adlHome'
  | 'adlBed'
  | 'dmTotal'
  | 'dmControlled'
  | 'htTotal'
  | 'htControlled'
  | 'ltcTarget'
  | 'ltcCarePlan'
  | 'fallRiskCount'
  | 'depressionRiskCount';

export type HdcFieldMapping = Partial<Record<HdcMappableFieldKey, string>>;

export interface HdcMappableFieldMeta {
  key: HdcMappableFieldKey;
  label: string;
  required?: boolean;
  aliases: string[];
}

export const HDC_MAPPABLE_FIELDS: HdcMappableFieldMeta[] = [
  {
    key: 'hcode',
    label: 'รหัสหน่วยบริการ (hcode / unit_id)',
    required: true,
    aliases: [
      'hcode',
      'hospcode',
      'hosp_code',
      'h_code',
      'off_id',
      'office_id',
      'site_id',
      'sitecode',
      'station_code',
      'service_unit',
      'service_code',
      'chosp',
      'hosp',
      'unit_id',
      'unitid',
      'unit_code',
      'hos_code',
      'h_id',
      'code',
      'รหัสหน่วยบริการ',
      'หน่วยบริการ',
    ],
  },
  {
    key: 'periodKey',
    label: 'เดือน/ปี รายงาน (YYYY-MM)',
    aliases: [
      'period_key',
      'periodkey',
      'period',
      'ym',
      'year_month',
      'yearmonth',
      'month_key',
      'rpt_month',
      'report_month',
      'date_com',
      'เดือนปี',
    ],
  },
  {
    key: 'totalElderly',
    label: 'ผู้สูงอายุ 60+ ปีทั้งหมด',
    aliases: [
      'total_60plus',
      'total_elderly',
      'totalelderly',
      'elderly_total',
      'n_elderly',
      'elderly',
      'target',
      'pop_60',
      'ผู้สูงอายุทั้งหมด',
    ],
  },
  {
    key: 'adlScreened',
    label: 'คัดกรอง ADL แล้ว',
    aliases: [
      'adl_screened',
      'adlscreened',
      'screened',
      'adl_total',
      'result',
      'คัดกรอง_adl',
    ],
  },
  {
    key: 'adlSocial',
    label: 'กลุ่มติดสังคม (ADL 12–20)',
    aliases: ['adl_social_12_20', 'adl_social', 'adlsocial', 'social_count', 'social', 'ติดสังคม'],
  },
  {
    key: 'adlHome',
    label: 'กลุ่มติดบ้าน (ADL 5–11)',
    aliases: ['adl_home_5_11', 'adl_home', 'adlhome', 'home_count', 'home', 'ติดบ้าน'],
  },
  {
    key: 'adlBed',
    label: 'กลุ่มติดเตียง (ADL 0–4)',
    aliases: ['adl_bed_0_4', 'adl_bed', 'adlbed', 'bed_count', 'bed', 'ติดเตียง'],
  },
  {
    key: 'dmTotal',
    label: 'ผู้ป่วย DM ทั้งหมด',
    aliases: ['dm_total', 'dmtotal', 'dm_all', 'เบาหวานทั้งหมด'],
  },
  {
    key: 'dmControlled',
    label: 'DM ควบคุมได้',
    aliases: ['dm_controlled', 'dmcontrolled', 'dm_ctrl', 'เบาหวานคุมได้'],
  },
  {
    key: 'htTotal',
    label: 'ผู้ป่วย HT ทั้งหมด',
    aliases: ['ht_total', 'httotal', 'ht_all', 'ความดันทั้งหมด'],
  },
  {
    key: 'htControlled',
    label: 'HT ควบคุมได้',
    aliases: ['ht_controlled', 'htcontrolled', 'ht_ctrl', 'ความดันคุมได้'],
  },
  {
    key: 'ltcTarget',
    label: 'เป้าหมาย LTC',
    aliases: ['ltc_target', 'ltctarget', 'เป้าหมาย_ltc'],
  },
  {
    key: 'ltcCarePlan',
    label: 'มี Care Plan (LTC)',
    aliases: ['careplan_done', 'ltc_careplan', 'ltccareplan', 'care_plan', 'มี_careplan'],
  },
  {
    key: 'fallRiskCount',
    label: 'เสี่ยงพลัดตกหกล้ม',
    aliases: ['fall_risk', 'fall_risk_count', 'fallriskcount', 'เสี่ยงหกล้ม'],
  },
  {
    key: 'depressionRiskCount',
    label: 'เสี่ยงซึมเศร้า/สมองเสื่อม',
    aliases: ['depression_risk', 'depression_risk_count', 'depressionriskcount', 'เสี่ยงซึมเศร้า'],
  },
];

export interface InspectedHdcFile {
  format: 'json' | 'csv';
  detectedPath: string;
  rawRecords: Record<string, unknown>[];
  availableKeys: string[];
  sampleValues: Record<string, string>;
  suggestedMapping: HdcFieldMapping;
  totalRawCount: number;
  hasMissingHcodeKey: boolean;
}

export interface BuildRowsResult {
  rows: ParsedHdcRow[];
  skippedUnknownCount: number;
  aggregatedFromCount: number;
  unknownCodesSample: string[];
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeHeader(key: string): string {
  return key
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
}

function pick(
  record: Record<string, unknown>,
  aliases: string[],
  explicitKey?: string,
): unknown {
  if (explicitKey) {
    const normExplicit = normalizeHeader(explicitKey);
    const val = record[normExplicit];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return val;
    }
    return undefined;
  }
  for (const key of aliases) {
    const val = record[normalizeHeader(key)];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return val;
    }
  }
  return undefined;
}

function toInt(val: unknown): number {
  if (val === undefined || val === null || val === '') return 0;
  const cleaned = String(val).replace(/,/g, '').trim();
  const num = Number(cleaned);
  return Number.isFinite(num) ? Math.max(0, Math.floor(num)) : NaN;
}

function normalizePeriod(val: unknown, fallbackPeriod: string): string {
  if (val === undefined || val === null) return fallbackPeriod;
  const s = String(val).trim();
  if (!s) return fallbackPeriod;
  if (/^\d{4}-\d{2}$/.test(s)) {
    const y = Number(s.slice(0, 4));
    if (y >= 2500) {
      return `${y - 543}-${s.slice(5, 7)}`;
    }
    return s;
  }
  if (/^\d{6}$/.test(s)) {
    const y = Number(s.slice(0, 4));
    const m = s.slice(4, 6);
    return `${y >= 2500 ? y - 543 : y}-${m}`;
  }
  if (/^\d{8}$/.test(s)) {
    const y = Number(s.slice(0, 4));
    const m = s.slice(4, 6);
    return `${y >= 2500 ? y - 543 : y}-${m}`;
  }
  return s;
}

function matchUnit(rawCode: string, units: HealthUnit[]): HealthUnit | null {
  const code = rawCode.trim().toLowerCase();
  if (!code) return null;
  const padded5 = /^\d{1,4}$/.test(code) ? code.padStart(5, '0') : code;
  return (
    units.find((u) => u.hcode.toLowerCase() === code) ||
    units.find((u) => u.hcode.toLowerCase() === padded5) ||
    units.find((u) => u.unitId.toLowerCase() === code) ||
    units.find((u) => u.shortName.toLowerCase() === code) ||
    units.find((u) => u.name.toLowerCase().includes(code)) ||
    null
  );
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function unwrapJsonRecords(parsed: unknown): {
  records: Record<string, unknown>[];
  detectedPath: string;
} {
  if (Array.isArray(parsed)) {
    return {
      records: parsed.filter(isPlainObject),
      detectedPath: '(root array)',
    };
  }
  if (!isPlainObject(parsed)) {
    return { records: [], detectedPath: '(empty)' };
  }

  const preferredPaths = ['data', 'rows', 'records', 'result', 'items', 'body'];
  for (const key of preferredPaths) {
    const v = parsed[key];
    if (Array.isArray(v) && v.some(isPlainObject)) {
      return { records: v.filter(isPlainObject), detectedPath: key };
    }
    if (isPlainObject(v)) {
      for (const sub of preferredPaths) {
        const sv = v[sub];
        if (Array.isArray(sv) && sv.some(isPlainObject)) {
          return { records: sv.filter(isPlainObject), detectedPath: `${key}.${sub}` };
        }
      }
    }
  }

  // Fallback: find the largest array of plain objects at depth 1 or 2.
  let best: { records: Record<string, unknown>[]; detectedPath: string } | null = null;
  for (const [k, v] of Object.entries(parsed)) {
    if (Array.isArray(v)) {
      const objs = v.filter(isPlainObject);
      if (objs.length > 0 && (!best || objs.length > best.records.length)) {
        best = { records: objs, detectedPath: k };
      }
    } else if (isPlainObject(v)) {
      for (const [sk, sv] of Object.entries(v)) {
        if (Array.isArray(sv)) {
          const objs = sv.filter(isPlainObject);
          if (objs.length > 0 && (!best || objs.length > best.records.length)) {
            best = { records: objs, detectedPath: `${k}.${sk}` };
          }
        }
      }
    }
  }
  if (best) return best;

  return { records: [parsed], detectedPath: '(single object)' };
}

function getAliases(key: HdcMappableFieldKey): string[] {
  return HDC_MAPPABLE_FIELDS.find((f) => f.key === key)?.aliases || [];
}

function normalizeRecordKeys(rawRecord: Record<string, unknown>): Record<string, unknown> {
  const record: Record<string, unknown> = {};
  Object.entries(rawRecord).forEach(([k, v]) => {
    record[normalizeHeader(k)] = v;
  });
  return record;
}

function buildParsedRow(
  rowIndex: number,
  rawRecord: Record<string, unknown>,
  units: HealthUnit[],
  defaultPeriod: string,
  mapping?: HdcFieldMapping,
): ParsedHdcRow {
  const record = normalizeRecordKeys(rawRecord);

  const rawCode = String(
    pick(record, getAliases('hcode'), mapping?.hcode) ?? '',
  ).trim();
  const unit = matchUnit(rawCode, units);
  const periodKey = normalizePeriod(
    pick(record, getAliases('periodKey'), mapping?.periodKey),
    defaultPeriod,
  );

  const errors: string[] = [];
  if (!unit) {
    errors.push(`ไม่พบรหัสหน่วยบริการ "${rawCode || '-'}" ในเครือข่าย คปสอ.ดอนพุด`);
  }
  if (!/^\d{4}-\d{2}$/.test(periodKey)) {
    errors.push(`รูปแบบเดือนไม่ถูกต้อง (${periodKey}) ต้องเป็น YYYY-MM`);
  }

  const [yStr, mStr] = periodKey.split('-');
  const year = Number(yStr) || 2026;
  const month = Number(mStr) || 12;
  if (month < 1 || month > 12) {
    errors.push(`เดือนไม่อยู่ในช่วง 01–12 (${periodKey})`);
  }
  const fiscalYear = month >= 10 ? year + 544 : year + 543;

  const totalElderly = toInt(pick(record, getAliases('totalElderly'), mapping?.totalElderly));
  const adlScreened = toInt(pick(record, getAliases('adlScreened'), mapping?.adlScreened));
  const adlSocial = toInt(pick(record, getAliases('adlSocial'), mapping?.adlSocial));
  const adlHome = toInt(pick(record, getAliases('adlHome'), mapping?.adlHome));
  const adlBed = toInt(pick(record, getAliases('adlBed'), mapping?.adlBed));
  const dmTotal = toInt(pick(record, getAliases('dmTotal'), mapping?.dmTotal));
  const dmControlled = toInt(pick(record, getAliases('dmControlled'), mapping?.dmControlled));
  const htTotal = toInt(pick(record, getAliases('htTotal'), mapping?.htTotal));
  const htControlled = toInt(pick(record, getAliases('htControlled'), mapping?.htControlled));
  const ltcTarget = toInt(pick(record, getAliases('ltcTarget'), mapping?.ltcTarget));
  const ltcCarePlan = toInt(pick(record, getAliases('ltcCarePlan'), mapping?.ltcCarePlan));
  const fallRiskCount = toInt(pick(record, getAliases('fallRiskCount'), mapping?.fallRiskCount));
  const depressionRiskCount = toInt(
    pick(record, getAliases('depressionRiskCount'), mapping?.depressionRiskCount),
  );

  const row: ParsedHdcRow = {
    rowIndex,
    rawCode,
    unit,
    periodKey,
    fiscalYear,
    month,
    totalElderly: Number.isNaN(totalElderly) ? 0 : totalElderly,
    adlScreened: Number.isNaN(adlScreened) ? 0 : adlScreened,
    adlSocial: Number.isNaN(adlSocial) ? 0 : adlSocial,
    adlHome: Number.isNaN(adlHome) ? 0 : adlHome,
    adlBed: Number.isNaN(adlBed) ? 0 : adlBed,
    dmTotal: Number.isNaN(dmTotal) ? 0 : dmTotal,
    dmControlled: Number.isNaN(dmControlled) ? 0 : dmControlled,
    htTotal: Number.isNaN(htTotal) ? 0 : htTotal,
    htControlled: Number.isNaN(htControlled) ? 0 : htControlled,
    ltcTarget: Number.isNaN(ltcTarget) ? 0 : ltcTarget,
    ltcCarePlan: Number.isNaN(ltcCarePlan) ? 0 : ltcCarePlan,
    fallRiskCount: Number.isNaN(fallRiskCount) ? 0 : fallRiskCount,
    depressionRiskCount: Number.isNaN(depressionRiskCount) ? 0 : depressionRiskCount,
    errors,
  };

  if (
    [
      totalElderly,
      adlScreened,
      adlSocial,
      adlHome,
      adlBed,
      dmTotal,
      dmControlled,
      htTotal,
      htControlled,
      ltcTarget,
      ltcCarePlan,
      fallRiskCount,
      depressionRiskCount,
    ].some((n) => Number.isNaN(n))
  ) {
    row.errors.push('พบค่าที่ไม่ใช่ตัวเลขจำนวนเต็มบวก');
  } else {
    appendMetricConsistencyErrors(row);
  }

  return row;
}

function appendMetricConsistencyErrors(row: ParsedHdcRow) {
  if (row.adlScreened > row.totalElderly) {
    row.errors.push('ยอดคัดกรอง ADL มากกว่าผู้สูงอายุทั้งหมด');
  }
  if (row.adlSocial + row.adlHome + row.adlBed > row.adlScreened) {
    row.errors.push('ติดสังคม+ติดบ้าน+ติดเตียง มากกว่ายอดคัดกรอง ADL');
  }
  if (row.dmControlled > row.dmTotal) {
    row.errors.push('DM คุมได้มากกว่าผู้ป่วย DM ทั้งหมด');
  }
  if (row.htControlled > row.htTotal) {
    row.errors.push('HT คุมได้มากกว่าผู้ป่วย HT ทั้งหมด');
  }
  if (row.ltcCarePlan > row.ltcTarget) {
    row.errors.push('LTC Care Plan มากกว่าเป้าหมาย LTC');
  }
  if (row.dmTotal > row.totalElderly || row.htTotal > row.totalElderly) {
    row.errors.push('ยอดผู้ป่วย DM/HT เกินจำนวนผู้สูงอายุทั้งหมด');
  }
}

export function inspectHdcFileContent(
  text: string,
  fileName: string,
): InspectedHdcFile {
  const cleaned = text.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    return {
      format: 'csv',
      detectedPath: '(empty)',
      rawRecords: [],
      availableKeys: [],
      sampleValues: {},
      suggestedMapping: {},
      totalRawCount: 0,
      hasMissingHcodeKey: true,
    };
  }

  const isJson =
    fileName.toLowerCase().endsWith('.json') ||
    cleaned.startsWith('[') ||
    cleaned.startsWith('{');

  let format: 'json' | 'csv' = 'csv';
  let detectedPath = '(csv table)';
  let rawRecords: Record<string, unknown>[] = [];

  if (isJson) {
    format = 'json';
    const parsed = JSON.parse(cleaned);
    const unwrapped = unwrapJsonRecords(parsed);
    rawRecords = unwrapped.records;
    detectedPath = unwrapped.detectedPath;
  } else {
    const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length >= 2) {
      const headers = parseCsvLine(lines[0]);
      rawRecords = lines.slice(1).map((line) => {
        const cols = parseCsvLine(line);
        const rec: Record<string, unknown> = {};
        headers.forEach((h, colIdx) => {
          rec[h] = cols[colIdx] ?? '';
        });
        return rec;
      });
    }
  }

  const keySet = new Set<string>();
  const sampleValues: Record<string, string> = {};
  rawRecords.slice(0, 30).forEach((rec) => {
    Object.entries(rec).forEach(([k, v]) => {
      if (keySet.size < 50) keySet.add(k);
      if (
        sampleValues[k] === undefined &&
        v !== null &&
        v !== undefined &&
        String(v).trim() !== ''
      ) {
        sampleValues[k] =
          typeof v === 'object' ? JSON.stringify(v).slice(0, 48) : String(v).slice(0, 48);
      }
    });
  });

  const availableKeys = Array.from(keySet);
  const normToOriginal = new Map<string, string>();
  availableKeys.forEach((k) => normToOriginal.set(normalizeHeader(k), k));

  const suggestedMapping: HdcFieldMapping = {};
  HDC_MAPPABLE_FIELDS.forEach((meta) => {
    for (const alias of meta.aliases) {
      const matchedKey = normToOriginal.get(normalizeHeader(alias));
      if (matchedKey) {
        suggestedMapping[meta.key] = matchedKey;
        break;
      }
    }
  });

  return {
    format,
    detectedPath,
    rawRecords,
    availableKeys,
    sampleValues,
    suggestedMapping,
    totalRawCount: rawRecords.length,
    hasMissingHcodeKey: !suggestedMapping.hcode,
  };
}

export function buildRowsFromInspected(
  rawRecords: Record<string, unknown>[],
  units: HealthUnit[],
  defaultPeriod: string,
  mapping?: HdcFieldMapping,
  options?: { skipUnknownUnits?: boolean; aggregateByUnitPeriod?: boolean },
): BuildRowsResult {
  const skipUnknownUnits = Boolean(options?.skipUnknownUnits);
  const aggregateByUnitPeriod = Boolean(options?.aggregateByUnitPeriod);

  const initialRows = rawRecords.map((rec, i) =>
    buildParsedRow(i + 1, rec, units, defaultPeriod, mapping),
  );

  const unknownCodesSet = new Set<string>();
  let skippedUnknownCount = 0;
  const filteredRows: ParsedHdcRow[] = [];

  for (const row of initialRows) {
    if (!row.unit) {
      if (row.rawCode) unknownCodesSet.add(row.rawCode);
      if (skipUnknownUnits) {
        skippedUnknownCount += 1;
        continue;
      }
    }
    filteredRows.push(row);
  }

  if (!aggregateByUnitPeriod) {
    return {
      rows: filteredRows,
      skippedUnknownCount,
      aggregatedFromCount: 0,
      unknownCodesSample: Array.from(unknownCodesSet).slice(0, 12),
    };
  }

  const grouped = new Map<string, ParsedHdcRow>();
  const passthrough: ParsedHdcRow[] = [];
  let aggregatedFromCount = 0;

  for (const row of filteredRows) {
    if (!row.unit || !/^\d{4}-\d{2}$/.test(row.periodKey)) {
      passthrough.push(row);
      continue;
    }
    const key = `${row.unit.unitId}__${row.periodKey}`;
    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, {
        ...row,
        errors: row.errors.filter((e) => e.includes('รหัสหน่วยบริการ') || e.includes('รูปแบบเดือน') || e.includes('จำนวนเต็มบวก')),
      });
    } else {
      aggregatedFromCount += 1;
      existing.totalElderly += row.totalElderly;
      existing.adlScreened += row.adlScreened;
      existing.adlSocial += row.adlSocial;
      existing.adlHome += row.adlHome;
      existing.adlBed += row.adlBed;
      existing.dmTotal += row.dmTotal;
      existing.dmControlled += row.dmControlled;
      existing.htTotal += row.htTotal;
      existing.htControlled += row.htControlled;
      existing.ltcTarget += row.ltcTarget;
      existing.ltcCarePlan += row.ltcCarePlan;
      existing.fallRiskCount += row.fallRiskCount;
      existing.depressionRiskCount += row.depressionRiskCount;
    }
  }

  const aggregatedRows = Array.from(grouped.values()).map((row, idx) => {
    const next = { ...row, rowIndex: idx + 1, errors: [...row.errors] };
    if (!next.errors.some((e) => e.includes('จำนวนเต็มบวก'))) {
      appendMetricConsistencyErrors(next);
    }
    return next;
  });

  return {
    rows: [...aggregatedRows, ...passthrough],
    skippedUnknownCount,
    aggregatedFromCount,
    unknownCodesSample: Array.from(unknownCodesSet).slice(0, 12),
  };
}

export function parseHdcFileContent(
  text: string,
  fileName: string,
  units: HealthUnit[],
  defaultPeriod: string,
): ParsedHdcRow[] {
  const inspected = inspectHdcFileContent(text, fileName);
  return buildRowsFromInspected(
    inspected.rawRecords,
    units,
    defaultPeriod,
    inspected.suggestedMapping,
  ).rows;
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerCsvDownload(csvBody: string, fileName: string) {
  const blob = new Blob([`\uFEFF${csvBody}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadHdcTemplateCsv(
  units: HealthUnit[],
  metrics: MonthlyMetric[],
  periodKey: string,
) {
  const rows = units.map((u) => {
    const m = metrics.find((x) => x.unitId === u.unitId && x.periodKey === periodKey);
    return [
      u.hcode,
      periodKey,
      m?.totalElderly ?? u.targetElderly,
      m?.adlScreened ?? 0,
      m?.adlSocial ?? 0,
      m?.adlHome ?? 0,
      m?.adlBed ?? 0,
      m?.dmTotal ?? 0,
      m?.dmControlled ?? 0,
      m?.htTotal ?? 0,
      m?.htControlled ?? 0,
      m?.ltcTarget ?? 0,
      m?.ltcCarePlan ?? 0,
      m?.fallRiskCount ?? 0,
      m?.depressionRiskCount ?? 0,
    ].map(escapeCsvCell).join(',');
  });
  const body = [HDC_CSV_HEADERS.join(','), ...rows].join('\n');
  triggerCsvDownload(body, `hdc_donphut_${periodKey}.csv`);
}

export function downloadAlertsCsv(alerts: RiskAlert[], units: HealthUnit[]) {
  const header = [
    'รหัสเคสอ้างอิง',
    'หน่วยบริการ',
    'หมู่บ้าน',
    'ช่วงอายุ',
    'หมวดความเสี่ยง',
    'ระดับ',
    'สถานะ',
    'หัวข้อ',
    'ผู้รับผิดชอบ',
    'บันทึกการติดตาม',
  ].join(',');
  const rows = alerts.map((a) => {
    const unitName = units.find((u) => u.unitId === a.unitId)?.shortName || a.unitId;
    return [
      a.caseCode,
      unitName,
      a.village,
      a.ageGroup,
      ALERT_CATEGORY_LABELS[a.category],
      ALERT_SEVERITY_LABELS[a.severity],
      ALERT_STATUS_LABELS[a.status],
      a.title,
      a.assignedTo || '',
      a.resolutionNote || '',
    ].map(escapeCsvCell).join(',');
  });
  triggerCsvDownload([header, ...rows].join('\n'), `donphut_risk_alerts_${new Date().toISOString().slice(0, 10)}.csv`);
}
