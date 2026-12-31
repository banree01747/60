import type {
  AlertCategory,
  AlertSeverity,
  HealthUnit,
  HdcConfig,
  MonthlyMetric,
  RiskAlert,
} from '../types';

export const SEED_HEALTH_UNITS: Omit<HealthUnit, 'updatedAt'>[] = [
  {
    unitId: 'DP-01',
    name: 'โรงพยาบาลดอนพุด (หน่วยบริการปฐมภูมิ)',
    shortName: 'รพ.ดอนพุด',
    subdistrict: 'ต.ดอนพุด',
    villageRef: 'หมู่ 2 บ้านดอนพุด',
    hcode: '10815',
    targetElderly: 642,
    careGivers: 9,
    careManagers: 2,
  },
  {
    unitId: 'DP-02',
    name: 'รพ.สต.ไผ่หลิ่ว (บ้านไผ่หลิ่ว)',
    shortName: 'รพ.สต.ไผ่หลิ่ว',
    subdistrict: 'ต.ไผ่หลิ่ว',
    villageRef: 'หมู่ 1 บ้านไผ่หลิ่ว',
    hcode: '01901',
    targetElderly: 418,
    careGivers: 6,
    careManagers: 1,
  },
  {
    unitId: 'DP-03',
    name: 'รพ.สต.ไผ่หลิ่ว สาขาบ้านรี',
    shortName: 'รพ.สต.บ้านรี',
    subdistrict: 'ต.ไผ่หลิ่ว',
    villageRef: 'หมู่ 3 บ้านรี',
    hcode: '01902',
    targetElderly: 312,
    careGivers: 4,
    careManagers: 1,
  },
  {
    unitId: 'DP-04',
    name: 'รพ.สต.บ้านหลวง',
    shortName: 'รพ.สต.บ้านหลวง',
    subdistrict: 'ต.บ้านหลวง',
    villageRef: 'หมู่ 4 บ้านหลวง',
    hcode: '01903',
    targetElderly: 386,
    careGivers: 5,
    careManagers: 1,
  },
  {
    unitId: 'DP-05',
    name: 'รพ.สต.บ้านหลวง สาขาบ้านหนองมน',
    shortName: 'รพ.สต.บ้านหนองมน',
    subdistrict: 'ต.บ้านหลวง',
    villageRef: 'หมู่ 6 บ้านหนองมน',
    hcode: '01904',
    targetElderly: 274,
    careGivers: 4,
    careManagers: 1,
  },
  {
    unitId: 'DP-06',
    name: 'รพ.สต.ดงตะงาว',
    shortName: 'รพ.สต.ดงตะงาว',
    subdistrict: 'ต.ดงตะงาว',
    villageRef: 'หมู่ 4 บ้านท่ากระทุ่ม',
    hcode: '01905',
    targetElderly: 368,
    careGivers: 5,
    careManagers: 1,
  },
];

export const DEFAULT_PERIODS: { periodKey: string; year: number; month: number; fiscalYear: number }[] = [
  { periodKey: '2026-07', year: 2026, month: 7, fiscalYear: 2569 },
  { periodKey: '2026-08', year: 2026, month: 8, fiscalYear: 2569 },
  { periodKey: '2026-09', year: 2026, month: 9, fiscalYear: 2569 },
  { periodKey: '2026-10', year: 2026, month: 10, fiscalYear: 2570 },
  { periodKey: '2026-11', year: 2026, month: 11, fiscalYear: 2570 },
  { periodKey: '2026-12', year: 2026, month: 12, fiscalYear: 2570 },
];

export function buildSeedMetrics(updatedByUid: string): Omit<MonthlyMetric, 'updatedAt'>[] {
  const unitProfiles: Record<
    string,
    {
      baseElderly: number;
      baseScreenRate: number;
      homeShare: number;
      bedShare: number;
      dmShare: number;
      dmCtrl: number;
      htShare: number;
      htCtrl: number;
      ltcRate: number;
      fallRate: number;
      depRate: number;
    }
  > = {
    'DP-01': {
      baseElderly: 642,
      baseScreenRate: 0.89,
      homeShare: 0.11,
      bedShare: 0.032,
      dmShare: 0.24,
      dmCtrl: 0.44,
      htShare: 0.42,
      htCtrl: 0.57,
      ltcRate: 0.94,
      fallRate: 0.09,
      depRate: 0.04,
    },
    'DP-02': {
      baseElderly: 418,
      baseScreenRate: 0.86,
      homeShare: 0.12,
      bedShare: 0.036,
      dmShare: 0.22,
      dmCtrl: 0.41,
      htShare: 0.40,
      htCtrl: 0.53,
      ltcRate: 0.88,
      fallRate: 0.11,
      depRate: 0.045,
    },
    'DP-03': {
      baseElderly: 312,
      baseScreenRate: 0.78, // Intentionally below 85% target to demonstrate automated alert
      homeShare: 0.14,
      bedShare: 0.045,
      dmShare: 0.25,
      dmCtrl: 0.35, // Intentionally low control rate
      htShare: 0.44,
      htCtrl: 0.46,
      ltcRate: 0.81,
      fallRate: 0.13,
      depRate: 0.055,
    },
    'DP-04': {
      baseElderly: 386,
      baseScreenRate: 0.91,
      homeShare: 0.10,
      bedShare: 0.028,
      dmShare: 0.21,
      dmCtrl: 0.47,
      htShare: 0.39,
      htCtrl: 0.60,
      ltcRate: 0.95,
      fallRate: 0.08,
      depRate: 0.035,
    },
    'DP-05': {
      baseElderly: 274,
      baseScreenRate: 0.82,
      homeShare: 0.135,
      bedShare: 0.042,
      dmShare: 0.23,
      dmCtrl: 0.38,
      htShare: 0.41,
      htCtrl: 0.49,
      ltcRate: 0.84,
      fallRate: 0.12,
      depRate: 0.05,
    },
    'DP-06': {
      baseElderly: 368,
      baseScreenRate: 0.87,
      homeShare: 0.118,
      bedShare: 0.035,
      dmShare: 0.22,
      dmCtrl: 0.43,
      htShare: 0.41,
      htCtrl: 0.55,
      ltcRate: 0.91,
      fallRate: 0.095,
      depRate: 0.04,
    },
  };

  const results: Omit<MonthlyMetric, 'updatedAt'>[] = [];

  DEFAULT_PERIODS.forEach((p, idx) => {
    const progress = idx * 0.012; // Steady gradual screening improvement across months
    SEED_HEALTH_UNITS.forEach((unit, uIdx) => {
      const prof = unitProfiles[unit.unitId];
      const totalElderly = prof.baseElderly + Math.floor(idx / 2) * (uIdx % 2 === 0 ? 1 : 0);
      const screenRate = Math.min(0.96, prof.baseScreenRate + progress - (idx === 5 && unit.unitId === 'DP-03' ? 0.04 : 0));
      const adlScreened = Math.min(totalElderly, Math.round(totalElderly * screenRate));
      const adlBed = Math.max(
        4,
        Math.round(adlScreened * (prof.bedShare + (idx >= 4 && unit.unitId === 'DP-03' ? 0.008 : 0))),
      );
      const adlHome = Math.max(10, Math.round(adlScreened * prof.homeShare));
      const adlSocial = Math.max(0, adlScreened - adlHome - adlBed);

      const dmTotal = Math.round(totalElderly * prof.dmShare);
      const dmControlled = Math.min(
        dmTotal,
        Math.round(dmTotal * (prof.dmCtrl + (idx % 3 === 2 ? 0.02 : idx * 0.005))),
      );
      const htTotal = Math.round(totalElderly * prof.htShare);
      const htControlled = Math.min(
        htTotal,
        Math.round(htTotal * (prof.htCtrl + idx * 0.006)),
      );

      const ltcTarget = adlHome + adlBed;
      const ltcCarePlan = Math.min(
        ltcTarget,
        Math.round(ltcTarget * Math.min(0.99, prof.ltcRate + idx * 0.008)),
      );
      const fallRiskCount = Math.min(totalElderly, Math.round(adlScreened * prof.fallRate));
      const depressionRiskCount = Math.min(totalElderly, Math.round(adlScreened * prof.depRate));

      results.push({
        metricId: `${unit.unitId}_${p.periodKey}`,
        unitId: unit.unitId,
        fiscalYear: p.fiscalYear,
        month: p.month,
        periodKey: p.periodKey,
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
        source: 'seed',
        updatedBy: updatedByUid,
      });
    });
  });

  return results;
}

export function buildSeedRiskAlerts(createdByUid: string): Omit<RiskAlert, 'createdAt' | 'updatedAt'>[] {
  return [
    {
      alertId: 'ALT-2570-001',
      caseCode: 'DP03-EL-014',
      unitId: 'DP-03',
      village: 'หมู่ 3 บ้านรี',
      ageGroup: '80+',
      category: 'adl_drop',
      severity: 'critical',
      title: 'คะแนน ADL ลดลงจาก 10 เหลือ 4 คะแนน',
      summary:
        'เปลี่ยนสถานะจากกลุ่มติดบ้านเข้าสู่กลุ่มติดเตียง หลังเข้ารับการรักษาในโรงพยาบาล แนะนำทีม CM/CG เยี่ยมบ้านประเมินแผลกดทับและปรับ Care Plan ภายใน 7 วัน',
      status: 'open',
      assignedTo: 'พยาบาล CM ประจำ รพ.สต.บ้านรี',
      createdBy: createdByUid,
    },
    {
      alertId: 'ALT-2570-002',
      caseCode: 'DP03-EL-029',
      unitId: 'DP-03',
      village: 'หมู่ 3 บ้านรี',
      ageGroup: '70-79',
      category: 'coverage_low',
      severity: 'critical',
      title: 'อัตราคัดกรอง ADL ต่ำกว่าเกณฑ์เป้าหมาย 85%',
      summary:
        'รพ.สต.ไผ่หลิ่ว สาขาบ้านรี มีความครอบคลุมการคัดกรอง ADL ประจำเดือน ธ.ค. 2569 อยู่ที่ระดับต่ำกว่าเกณฑ์ แนะนำเร่งออกเชิงรุกร่วมกับ อสม. ประจำหมู่บ้าน',
      status: 'open',
      assignedTo: 'หัวหน้า รพ.สต.ไผ่หลิ่ว สาขาบ้านรี',
      createdBy: createdByUid,
    },
    {
      alertId: 'ALT-2570-003',
      caseCode: 'DP05-EL-011',
      unitId: 'DP-05',
      village: 'หมู่ 6 บ้านหนองมน',
      ageGroup: '70-79',
      category: 'ncd_uncontrolled',
      severity: 'critical',
      title: 'ผู้สูงอายุ DM/HT ค่าน้ำตาล HbA1c สูงต่อเนื่อง 2 ครั้ง',
      summary:
        'พบแนวโน้มควบคุมระดับน้ำตาลและค่าความดันโลหิตไม่ได้ตามเกณฑ์ในกลุ่มติดบ้าน ขอให้เภสัชกรและทีมหมอครอบครัวทบทวนการใช้ยาและนัดติดตามซ้ำ',
      status: 'open',
      assignedTo: 'ทีม NCD รพ.ดอนพุด / รพ.สต.บ้านหนองมน',
      createdBy: createdByUid,
    },
    {
      alertId: 'ALT-2570-004',
      caseCode: 'DP02-EL-042',
      unitId: 'DP-02',
      village: 'หมู่ 1 บ้านไผ่หลิ่ว',
      ageGroup: '80+',
      category: 'overdue_visit',
      severity: 'warning',
      title: 'ขาดการเยี่ยมบ้านกลุ่มติดเตียงเกินรอบ 30 วัน',
      summary:
        'เคส LTC ภายใต้การดูแลของ CG ยังไม่มีบันทึกผลการเยี่ยมบ้านในรอบเดือนล่าสุด แนะนำติดตามสถานะและลงบันทึกเยี่ยมบ้านให้เป็นปัจจุบัน',
      status: 'open',
      assignedTo: 'Care Giver หมู่ 1 ต.ไผ่หลิ่ว',
      createdBy: createdByUid,
    },
    {
      alertId: 'ALT-2570-005',
      caseCode: 'DP01-EL-088',
      unitId: 'DP-01',
      village: 'หมู่ 2 บ้านดอนพุด',
      ageGroup: '80+',
      category: 'fall_risk',
      severity: 'warning',
      title: 'คัดกรองความเสี่ยงพลัดตกหกล้ม (TUGT >= 12 วินาที)',
      summary:
        'พบการเดินทรงตัวไม่มั่นคงและอาศัยอยู่ลำพังช่วงกลางวัน ควรประเมินสภาพแวดล้อมในบ้านและติดตั้งราวจับห้องน้ำร่วมกับ อปท.',
      status: 'open',
      assignedTo: 'งานฟื้นฟูสมรรถภาพ รพ.ดอนพุด',
      createdBy: createdByUid,
    },
    {
      alertId: 'ALT-2570-006',
      caseCode: 'DP06-EL-019',
      unitId: 'DP-06',
      village: 'หมู่ 4 บ้านท่ากระทุ่ม',
      ageGroup: '70-79',
      category: 'depression',
      severity: 'warning',
      title: 'ผลการประเมิน 2Q/9Q เข้าเกณฑ์เฝ้าระวังภาวะซึมเศร้า',
      summary:
        'ผู้สูงอายุมีภาวะสูญเสียคู่สมรสและลดการเข้าร่วมกิจกรรมชมรมผู้สูงอายุ แนะนำเยี่ยมติดตามด้านจิตสังคมและส่งพบนักจิตวิทยาหากอาการไม่ดีขึ้น',
      status: 'open',
      assignedTo: 'พยาบาลจิตเวช/ชุมชน รพ.สต.ดงตะงาว',
      createdBy: createdByUid,
    },
    {
      alertId: 'ALT-2570-007',
      caseCode: 'DP04-EL-033',
      unitId: 'DP-04',
      village: 'หมู่ 4 บ้านหลวง',
      ageGroup: '60-69',
      category: 'ncd_uncontrolled',
      severity: 'warning',
      title: 'อัตราควบคุมความดันโลหิตกลุ่มติดสังคมต่ำลงเล็กน้อย',
      summary:
        'พบค่าความดันโลหิตเฉลี่ย >= 140/90 mmHg เพิ่มขึ้น 4 รายในรอบเดือน แนะนำกิจกรรมปรับพฤติกรรมลดเค็มในชมรมผู้สูงอายุ',
      status: 'open',
      assignedTo: 'เจ้าหน้าที่สาธารณสุข รพ.สต.บ้านหลวง',
      createdBy: createdByUid,
    },
  ];
}

export function buildDefaultHdcConfig(updatedByUid: string): Omit<HdcConfig, 'updatedAt'> {
  return {
    configId: 'default',
    mode: 'simulation',
    baseUrl: '',
    provinceCode: '19',
    districtCode: '1907',
    syncSchedule: 'monthly',
    lastSyncStatus: 'unconfigured',
    lastSyncMessage:
      'พร้อมรองรับการเชื่อมต่อ API HDC จังหวัดสระบุรี (19) อำเภอดอนพุด (1907) — ปัจจุบันใช้ชุดข้อมูลฐานเริ่มต้น',
    updatedBy: updatedByUid,
  };
}

export interface AutoGeneratedRuleAlert {
  category: AlertCategory;
  severity: AlertSeverity;
  title: string;
  summary: string;
}

export function evaluateMetricRisks(metric: {
  totalElderly: number;
  adlScreened: number;
  adlBed: number;
  dmTotal: number;
  dmControlled: number;
  htTotal: number;
  htControlled: number;
  ltcTarget: number;
  ltcCarePlan: number;
}): AutoGeneratedRuleAlert[] {
  const alerts: AutoGeneratedRuleAlert[] = [];
  const screenRate = metric.totalElderly > 0 ? (metric.adlScreened / metric.totalElderly) * 100 : 100;
  const dmRate = metric.dmTotal > 0 ? (metric.dmControlled / metric.dmTotal) * 100 : 100;
  const htRate = metric.htTotal > 0 ? (metric.htControlled / metric.htTotal) * 100 : 100;
  const ltcRate = metric.ltcTarget > 0 ? (metric.ltcCarePlan / metric.ltcTarget) * 100 : 100;

  if (screenRate < 85) {
    alerts.push({
      category: 'coverage_low',
      severity: screenRate < 80 ? 'critical' : 'warning',
      title: `ความครอบคลุมคัดกรอง ADL ${screenRate.toFixed(1)}% (ต่ำกว่าเกณฑ์ 85%)`,
      summary: `คัดกรองแล้ว ${metric.adlScreened} จาก ${metric.totalElderly} คน แนะนำวางแผนออกคัดกรองเชิงรุกร่วมกับ อสม. ในพื้นที่`,
    });
  }

  if (metric.dmTotal >= 10 && dmRate < 40) {
    alerts.push({
      category: 'ncd_uncontrolled',
      severity: dmRate < 35 ? 'critical' : 'warning',
      title: `ผู้สูงอายุเบาหวานควบคุมได้เพียง ${dmRate.toFixed(1)}%`,
      summary: `ควบคุมได้ ${metric.dmControlled} จาก ${metric.dmTotal} ราย (เกณฑ์มาตรฐาน >= 40%) แนะนำทบทวนคลินิก NCD และเยี่ยมบ้าน`,
    });
  }

  if (metric.htTotal >= 10 && htRate < 50) {
    alerts.push({
      category: 'ncd_uncontrolled',
      severity: htRate < 45 ? 'critical' : 'warning',
      title: `ผู้สูงอายุความดันควบคุมได้ ${htRate.toFixed(1)}% (ต่ำกว่าเกณฑ์ 50%)`,
      summary: `ควบคุมได้ ${metric.htControlled} จาก ${metric.htTotal} ราย แนะนำติดตามการรับประทานยาและลดพฤติกรรมเสี่ยง`,
    });
  }

  if (metric.ltcTarget >= 5 && ltcRate < 85) {
    alerts.push({
      category: 'overdue_visit',
      severity: ltcRate < 75 ? 'critical' : 'warning',
      title: `ความครอบคลุม Care Plan (LTC) ${ltcRate.toFixed(1)}%`,
      summary: `จัดทำแผนดูแลแล้ว ${metric.ltcCarePlan} จาก ${metric.ltcTarget} ราย ควรเร่งประสานทีม CM/CG จัดทำแผนดูแลให้ครบถ้วน`,
    });
  }

  return alerts;
}
