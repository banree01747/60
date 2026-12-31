import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  buildDefaultHdcConfig,
  buildSeedMetrics,
  buildSeedRiskAlerts,
  SEED_HEALTH_UNITS,
} from '../data/donphutSeed';
import type {
  AlertStatus,
  ExecutiveReport,
  HdcConfig,
  HealthUnit,
  MonthlyMetric,
  RiskAlert,
  UserProfile,
  UserRole,
  UserStatus,
} from '../types';

const inFlightProfiles = new Map<string, Promise<UserProfile>>();

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const existingPromise = inFlightProfiles.get(user.uid);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    const path = `users/${user.uid}`;
    const ref = doc(db, 'users', user.uid);

    // First try a normal read.
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        return snap.data() as UserProfile;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }

    // Create atomically so concurrent sign-in events never collide into an update.
    try {
      return await runTransaction(db, async (tx) => {
        const txSnap = await tx.get(ref);
        if (txSnap.exists()) {
          return txSnap.data() as UserProfile;
        }

        const isBootstrap =
          user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
          user.emailVerified;

        const profile: UserProfile = {
          uid: user.uid,
          displayName: (user.displayName || user.email?.split('@')[0] || 'ผู้ใช้งาน').slice(0, 120),
          email: (user.email || '').slice(0, 180),
          photoUrl: (user.photoURL || '').slice(0, 500),
          role: isBootstrap ? 'admin' : 'staff',
          healthUnitId: 'DP-01',
          positionTitle: isBootstrap ? 'ผู้ดูแลระบบ คปสอ.ดอนพุด' : 'เจ้าหน้าที่สาธารณสุข',
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        tx.set(ref, profile);
        return profile;
      });
    } catch (err) {
      // If another tab created the doc simultaneously, return it cleanly.
      try {
        const fallbackSnap = await getDoc(ref);
        if (fallbackSnap.exists()) {
          return fallbackSnap.data() as UserProfile;
        }
      } catch {
        // Fall through to structured error reporting below.
      }
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  })();

  inFlightProfiles.set(user.uid, task);
  try {
    return await task;
  } finally {
    inFlightProfiles.delete(user.uid);
  }
}

export async function fetchHealthUnits(): Promise<HealthUnit[]> {
  try {
    const q = query(collection(db, 'healthUnits'), orderBy('unitId'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as HealthUnit);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'healthUnits');
  }
}

export async function fetchMonthlyMetrics(): Promise<MonthlyMetric[]> {
  try {
    const q = query(collection(db, 'monthlyMetrics'), orderBy('periodKey', 'asc'), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as MonthlyMetric);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'monthlyMetrics');
  }
}

export async function fetchRiskAlerts(): Promise<RiskAlert[]> {
  try {
    const q = query(collection(db, 'riskAlerts'), orderBy('updatedAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as RiskAlert);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'riskAlerts');
  }
}

export async function fetchExecutiveReports(): Promise<ExecutiveReport[]> {
  try {
    const q = query(collection(db, 'executiveReports'), orderBy('periodKey', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ExecutiveReport);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'executiveReports');
  }
}

export async function fetchHdcConfig(): Promise<HdcConfig | null> {
  try {
    const ref = doc(db, 'hdcConfigs', 'default');
    const snap = await getDoc(ref);
    return snap.exists() ? (snap.data() as HdcConfig) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'hdcConfigs/default');
  }
}

export async function fetchAllUsers(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), orderBy('displayName', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

/**
 * Two-phase admin seed: commits healthUnits first so unitExists() checks
 * in firestore.rules succeed for monthlyMetrics and riskAlerts.
 */
export async function seedInitialDonPhutData(adminUid: string): Promise<void> {
  try {
    // Batch 1: healthUnits + hdcConfigs/default
    const batch1 = writeBatch(db);
    for (const unit of SEED_HEALTH_UNITS) {
      batch1.set(doc(db, 'healthUnits', unit.unitId), {
        ...unit,
        updatedAt: serverTimestamp(),
      });
    }
    const defaultCfg = buildDefaultHdcConfig(adminUid);
    batch1.set(doc(db, 'hdcConfigs', 'default'), {
      ...defaultCfg,
      updatedAt: serverTimestamp(),
    });
    await batch1.commit();

    // Batch 2: monthlyMetrics (36 docs) + riskAlerts (7 docs)
    const batch2 = writeBatch(db);
    for (const metric of buildSeedMetrics(adminUid)) {
      batch2.set(doc(db, 'monthlyMetrics', metric.metricId), {
        ...metric,
        updatedAt: serverTimestamp(),
      });
    }
    for (const alert of buildSeedRiskAlerts(adminUid)) {
      batch2.set(doc(db, 'riskAlerts', alert.alertId), {
        ...alert,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch2.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seedInitialDonPhutData');
  }
}

export async function saveMonthlyMetric(
  metric: Omit<MonthlyMetric, 'updatedAt'>,
  isUpdate: boolean,
): Promise<void> {
  const path = `monthlyMetrics/${metric.metricId}`;
  const ref = doc(db, 'monthlyMetrics', metric.metricId);
  try {
    if (isUpdate) {
      await updateDoc(ref, {
        totalElderly: metric.totalElderly,
        adlScreened: metric.adlScreened,
        adlSocial: metric.adlSocial,
        adlHome: metric.adlHome,
        adlBed: metric.adlBed,
        dmTotal: metric.dmTotal,
        dmControlled: metric.dmControlled,
        htTotal: metric.htTotal,
        htControlled: metric.htControlled,
        ltcTarget: metric.ltcTarget,
        ltcCarePlan: metric.ltcCarePlan,
        fallRiskCount: metric.fallRiskCount,
        depressionRiskCount: metric.depressionRiskCount,
        source: metric.source,
        updatedBy: metric.updatedBy,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...metric,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveBatchMonthlyMetrics(
  items: Omit<MonthlyMetric, 'updatedAt'>[],
): Promise<void> {
  if (items.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const metric of items) {
      const ref = doc(db, 'monthlyMetrics', metric.metricId);
      batch.set(ref, {
        ...metric,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'monthlyMetrics/batch');
  }
}

export async function createRiskAlert(
  alert: Omit<RiskAlert, 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const path = `riskAlerts/${alert.alertId}`;
  try {
    await setDoc(doc(db, 'riskAlerts', alert.alertId), {
      ...alert,
      title: alert.title.slice(0, 160),
      summary: alert.summary.slice(0, 800),
      village: alert.village.slice(0, 100),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateRiskAlertStatus(
  alertId: string,
  payload: {
    status: AlertStatus;
    assignedTo?: string;
    resolutionNote?: string;
  },
): Promise<void> {
  const path = `riskAlerts/${alertId}`;
  try {
    await updateDoc(doc(db, 'riskAlerts', alertId), {
      status: payload.status,
      assignedTo: (payload.assignedTo || '').slice(0, 120),
      resolutionNote: (payload.resolutionNote || '').slice(0, 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveExecutiveReport(
  report: Omit<ExecutiveReport, 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const path = `executiveReports/${report.reportId}`;
  try {
    await setDoc(doc(db, 'executiveReports', report.reportId), {
      ...report,
      title: report.title.slice(0, 180),
      executiveSummary: report.executiveSummary.slice(0, 4000),
      keyTrends: report.keyTrends.slice(0, 3000),
      priorityAreas: report.priorityAreas.slice(0, 3000),
      recommendations: report.recommendations.slice(0, 3500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateDraftReportContent(
  reportId: string,
  content: {
    title: string;
    executiveSummary: string;
    keyTrends: string;
    priorityAreas: string;
    recommendations: string;
  },
): Promise<void> {
  const path = `executiveReports/${reportId}`;
  try {
    await updateDoc(doc(db, 'executiveReports', reportId), {
      title: content.title.slice(0, 180),
      executiveSummary: content.executiveSummary.slice(0, 4000),
      keyTrends: content.keyTrends.slice(0, 3000),
      priorityAreas: content.priorityAreas.slice(0, 3000),
      recommendations: content.recommendations.slice(0, 3500),
      status: 'draft',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function approveExecutiveReport(
  reportId: string,
  approverUid: string,
  approverName: string,
): Promise<void> {
  const path = `executiveReports/${reportId}`;
  try {
    await updateDoc(doc(db, 'executiveReports', reportId), {
      status: 'approved',
      approvedBy: approverUid,
      approvedByName: approverName.slice(0, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveHdcConfig(
  cfg: Omit<HdcConfig, 'updatedAt'>,
  exists: boolean,
): Promise<void> {
  const path = `hdcConfigs/${cfg.configId}`;
  const ref = doc(db, 'hdcConfigs', cfg.configId);
  const clampedTimeout =
    typeof cfg.timeoutSec === 'number' && Number.isFinite(cfg.timeoutSec)
      ? Math.min(15, Math.max(2, Math.round(cfg.timeoutSec)))
      : 6;
  const httpMethod: 'GET' | 'POST' = cfg.httpMethod === 'POST' ? 'POST' : 'GET';
  const payload = {
    mode: cfg.mode,
    baseUrl: cfg.baseUrl.slice(0, 300),
    endpointPath: (cfg.endpointPath || '').slice(0, 240),
    httpMethod,
    authHeaderName: (cfg.authHeaderName || 'Authorization').slice(0, 80),
    responseDataPath: (cfg.responseDataPath || '').slice(0, 80),
    timeoutSec: clampedTimeout,
    provinceCode: cfg.provinceCode,
    districtCode: cfg.districtCode,
    syncSchedule: cfg.syncSchedule,
    lastSyncStatus: cfg.lastSyncStatus,
    lastSyncMessage: cfg.lastSyncMessage.slice(0, 500),
    updatedBy: cfg.updatedBy,
    updatedAt: serverTimestamp(),
  };

  try {
    if (exists) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        configId: cfg.configId,
        ...payload,
      });
    }
  } catch (err) {
    handleFirestoreError(err, exists ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updateUserAccess(
  uid: string,
  updates: {
    role: UserRole;
    status: UserStatus;
    healthUnitId: string;
    positionTitle?: string;
  },
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      role: updates.role,
      status: updates.status,
      healthUnitId: updates.healthUnitId,
      positionTitle: (updates.positionTitle || '').slice(0, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
