export type UserRole = 'admin' | 'executive' | 'staff';

export type UserStatus = 'active' | 'inactive';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoUrl?: string;
  role: UserRole;
  healthUnitId: string;
  positionTitle?: string;
  status: UserStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HealthUnit {
  unitId: string;
  name: string;
  shortName: string;
  subdistrict: string;
  villageRef?: string;
  hcode: string;
  targetElderly: number;
  careGivers: number;
  careManagers: number;
  updatedAt?: unknown;
}

export type DataSourceType = 'seed' | 'manual' | 'hdc_api';

export interface MonthlyMetric {
  metricId: string;
  unitId: string;
  fiscalYear: number;
  month: number; // 1-12 calendar month
  periodKey: string; // YYYY-MM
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
  source: DataSourceType;
  updatedBy: string;
  updatedAt?: unknown;
}

export type AlertCategory =
  | 'adl_drop'
  | 'ncd_uncontrolled'
  | 'overdue_visit'
  | 'fall_risk'
  | 'depression'
  | 'coverage_low';

export type AlertSeverity = 'critical' | 'warning';

export type AlertStatus = 'open' | 'in_progress' | 'resolved';

export type AgeGroup = '60-69' | '70-79' | '80+';

export interface RiskAlert {
  alertId: string;
  caseCode: string;
  unitId: string;
  village: string;
  ageGroup: AgeGroup;
  category: AlertCategory;
  severity: AlertSeverity;
  title: string;
  summary: string;
  status: AlertStatus;
  assignedTo?: string;
  resolutionNote?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ReportStatus = 'draft' | 'approved';

export interface ExecutiveReport {
  reportId: string;
  periodKey: string;
  fiscalYear: number;
  month: number;
  unitScope: string; // 'ALL' or unitId
  title: string;
  executiveSummary: string;
  keyTrends: string;
  priorityAreas: string;
  recommendations: string;
  totalElderly: number;
  screenedRate: number;
  socialCount: number;
  homeCount: number;
  bedCount: number;
  dmControlRate: number;
  htControlRate: number;
  criticalAlertsCount: number;
  warningAlertsCount: number;
  status: ReportStatus;
  generatedBy: string;
  generatedByName?: string;
  approvedBy?: string;
  approvedByName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HdcConfig {
  configId: string;
  mode: 'simulation' | 'api_ready';
  baseUrl: string;
  endpointPath?: string;
  httpMethod?: 'GET' | 'POST';
  authHeaderName?: string;
  responseDataPath?: string;
  timeoutSec?: number;
  provinceCode: string;
  districtCode: string;
  syncSchedule: 'manual' | 'daily' | 'monthly';
  lastSyncStatus: 'idle' | 'ok' | 'error' | 'unconfigured';
  lastSyncMessage: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface HdcTestFetchResult {
  ok: boolean;
  status: 'ok' | 'error' | 'unconfigured';
  httpStatus?: number;
  latencyMs?: number;
  resolvedUrl?: string;
  contentType?: string;
  tokenConfigured: boolean;
  recordCount?: number;
  detectedDataPath?: string;
  sampleRecords?: Record<string, unknown>[];
  rawSnippet?: string;
  message: string;
}

export type ActiveTab =
  | 'overview'
  | 'units'
  | 'trends'
  | 'alerts'
  | 'reports'
  | 'hdc'
  | 'users';

export interface AggregatedMetrics {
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
  screenedRate: number;
  socialRate: number;
  homeRate: number;
  bedRate: number;
  dmControlRate: number;
  htControlRate: number;
  ltcCoverageRate: number;
}

export interface HdcSchemaField {
  hdcTable: string;
  hdcField: string;
  appField: string;
  description: string;
  standardRef: string;
}

export interface AnomalyFinding {
  unitName: string;
  field: string;
  severity: 'critical' | 'warning' | 'info';
  message: string;
  suggestedCheck: string;
}

export interface AnomalyCheckResult {
  overallStatus: 'clean' | 'caution' | 'critical';
  summary: string;
  findings: AnomalyFinding[];
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'ผู้ดูแลระบบ',
  executive: 'ผู้บริหาร',
  staff: 'เจ้าหน้าที่ รพ.สต.',
};

export const ALERT_CATEGORY_LABELS: Record<AlertCategory, string> = {
  adl_drop: 'คะแนน ADL ลดลง',
  ncd_uncontrolled: 'DM/HT ควบคุมไม่ได้',
  overdue_visit: 'เกินกำหนดเยี่ยมบ้าน',
  fall_risk: 'เสี่ยงพลัดตกหกล้ม',
  depression: 'เสี่ยงซึมเศร้า/สมองเสื่อม',
  coverage_low: 'คัดกรองต่ำกว่าเกณฑ์',
};

export const ALERT_SEVERITY_LABELS: Record<AlertSeverity, string> = {
  critical: 'เร่งด่วน/วิกฤต',
  warning: 'เฝ้าระวัง',
};

export const ALERT_STATUS_LABELS: Record<AlertStatus, string> = {
  open: 'รอดำเนินการ',
  in_progress: 'กำลังติดตาม',
  resolved: 'ปิดงานแล้ว',
};

export const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

export const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

export function formatPeriodThai(periodKey: string): string {
  const [yStr, mStr] = periodKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m || m < 1 || m > 12) return periodKey;
  return `${THAI_MONTHS[m - 1]} ${y + 543}`;
}

export function formatPeriodShort(periodKey: string): string {
  const [yStr, mStr] = periodKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m || m < 1 || m > 12) return periodKey;
  const beShort = String(y + 543).slice(-2);
  return `${THAI_MONTHS_SHORT[m - 1]} ${beShort}`;
}

export function getPreviousPeriod(periodKey: string, availablePeriods: string[]): string | null {
  const sorted = Array.from(new Set(availablePeriods)).sort();
  const idx = sorted.indexOf(periodKey);
  if (idx > 0) return sorted[idx - 1];
  return null;
}

export function formatSignedDelta(value: number, decimals = 1, unit = ''): string {
  const fixed = decimals > 0 ? value.toFixed(decimals) : String(Math.round(value));
  if (value > 0) return `+${fixed}${unit}`;
  if (value < 0) return `${fixed}${unit}`;
  return `0${decimals > 0 ? `.${'0'.repeat(decimals)}` : ''}${unit}`;
}

export function aggregateMetrics(list: MonthlyMetric[]): AggregatedMetrics {
  const sum = list.reduce(
    (acc, m) => {
      acc.totalElderly += m.totalElderly;
      acc.adlScreened += m.adlScreened;
      acc.adlSocial += m.adlSocial;
      acc.adlHome += m.adlHome;
      acc.adlBed += m.adlBed;
      acc.dmTotal += m.dmTotal;
      acc.dmControlled += m.dmControlled;
      acc.htTotal += m.htTotal;
      acc.htControlled += m.htControlled;
      acc.ltcTarget += m.ltcTarget;
      acc.ltcCarePlan += m.ltcCarePlan;
      acc.fallRiskCount += m.fallRiskCount;
      acc.depressionRiskCount += m.depressionRiskCount;
      return acc;
    },
    {
      totalElderly: 0,
      adlScreened: 0,
      adlSocial: 0,
      adlHome: 0,
      adlBed: 0,
      dmTotal: 0,
      dmControlled: 0,
      htTotal: 0,
      htControlled: 0,
      ltcTarget: 0,
      ltcCarePlan: 0,
      fallRiskCount: 0,
      depressionRiskCount: 0,
    },
  );

  const pct = (num: number, den: number) => (den > 0 ? Number(((num / den) * 100).toFixed(1)) : 0);

  return {
    ...sum,
    screenedRate: pct(sum.adlScreened, sum.totalElderly),
    socialRate: pct(sum.adlSocial, sum.adlScreened),
    homeRate: pct(sum.adlHome, sum.adlScreened),
    bedRate: pct(sum.adlBed, sum.adlScreened),
    dmControlRate: pct(sum.dmControlled, sum.dmTotal),
    htControlRate: pct(sum.htControlled, sum.htTotal),
    ltcCoverageRate: pct(sum.ltcCarePlan, sum.ltcTarget),
  };
}
