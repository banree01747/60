import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  LayoutDashboard,
  Building2,
  TrendingUp,
  BellRing,
  FileText,
  PlugZap,
  Users,
  LogOut,
  Menu,
  X,
  Database,
  HeartHandshake,
  Loader2,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  auth,
  googleProvider,
  testFirestoreConnection,
} from './lib/firebase';
import {
  ensureUserProfile,
  fetchAllUsers,
  fetchExecutiveReports,
  fetchHdcConfig,
  fetchHealthUnits,
  fetchMonthlyMetrics,
  fetchRiskAlerts,
  seedInitialDonPhutData,
} from './lib/dataService';
import type {
  ActiveTab,
  ExecutiveReport,
  HdcConfig,
  HealthUnit,
  MonthlyMetric,
  RiskAlert,
  UserProfile,
} from './types';
import { formatPeriodThai, ROLE_LABELS } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { OverviewView } from './components/OverviewView';
import { UnitsView } from './components/UnitsView';
import { TrendsView } from './components/TrendsView';
import { AlertsView } from './components/AlertsView';
import { ReportsView } from './components/ReportsView';
import { HdcIntegrationView } from './components/HdcIntegrationView';
import { UsersAdminView } from './components/UsersAdminView';

const NAV_ITEMS: { id: ActiveTab; label: string; icon: typeof LayoutDashboard; adminOnly?: boolean }[] = [
  { id: 'overview', label: 'ภาพรวมอำเภอ', icon: LayoutDashboard },
  { id: 'units', label: 'แยกตาม รพ.สต.', icon: Building2 },
  { id: 'trends', label: 'แนวโน้มสุขภาพ', icon: TrendingUp },
  { id: 'alerts', label: 'แจ้งเตือนเสี่ยง', icon: BellRing },
  { id: 'reports', label: 'รายงานผู้บริหาร', icon: FileText },
  { id: 'hdc', label: 'เชื่อมต่อ HDC', icon: PlugZap },
  { id: 'users', label: 'จัดการผู้ใช้', icon: Users, adminOnly: true },
];

export default function App() {
  return (
    <ErrorBoundary>
      <DashboardApp />
    </ErrorBoundary>
  );
}

function DashboardApp() {
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [offlineWarning, setOfflineWarning] = useState(false);

  const [dataLoading, setDataLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [units, setUnits] = useState<HealthUnit[]>([]);
  const [metrics, setMetrics] = useState<MonthlyMetric[]>([]);
  const [alerts, setAlerts] = useState<RiskAlert[]>([]);
  const [reports, setReports] = useState<ExecutiveReport[]>([]);
  const [hdcConfig, setHdcConfig] = useState<HdcConfig | null>(null);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [selectedPeriod, setSelectedPeriod] = useState<string>('2026-12');
  const [selectedUnitId, setSelectedUnitId] = useState<string>('ALL');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; kind: 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, kind: 'success' | 'error' = 'success') => {
    setToast({ message, kind });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    testFirestoreConnection().then((status) => {
      if (status === 'offline') {
        setOfflineWarning(true);
      }
    });
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUserProfile(null);
        setAuthReady(true);
        return;
      }
      try {
        const profile = await ensureUserProfile(fbUser);
        setUserProfile(profile);
        setAuthError(null);
      } catch (err) {
        console.error('Failed to load user profile:', err);
        setAuthError('ไม่สามารถตรวจสอบโปรไฟล์ผู้ใช้งานได้ กรุณาลองเข้าสู่ระบบใหม่อีกครั้ง');
        setUserProfile(null);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsubscribe();
  }, []);

  const loadDashboardData = useCallback(async (profile: UserProfile) => {
    if (profile.status !== 'active') return;
    setDataLoading(true);
    setDataError(null);
    try {
      const [u, m, a, r, h] = await Promise.all([
        fetchHealthUnits(),
        fetchMonthlyMetrics(),
        fetchRiskAlerts(),
        fetchExecutiveReports(),
        fetchHdcConfig(),
      ]);
      setUnits(u);
      setMetrics(m);
      setAlerts(a);
      setReports(r);
      setHdcConfig(h);

      if (m.length > 0) {
        const avail = Array.from(new Set(m.map((item) => item.periodKey))).sort();
        const latest = avail[avail.length - 1];
        setSelectedPeriod((prev) => (avail.includes(prev) ? prev : latest));
      }

      if (profile.role === 'admin') {
        const usersList = await fetchAllUsers();
        setAllUsers(usersList);
      } else {
        setAllUsers([]);
      }
    } catch (err) {
      console.error('Load dashboard error:', err);
      setDataError('ไม่สามารถโหลดข้อมูลจากฐานข้อมูลได้ กรุณาลองรีเฟรชใหม่อีกครั้ง');
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && userProfile && userProfile.status === 'active') {
      loadDashboardData(userProfile);
    }
  }, [authReady, userProfile, loadDashboardData]);

  async function handleSignIn() {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      // Profile loading is handled once by the onAuthStateChanged listener.
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('คุณปิดหน้าต่างเข้าสู่ระบบก่อนเสร็จสิ้น');
      } else {
        setAuthError('ไม่สามารถเข้าสู่ระบบด้วย Google ได้ กรุณาลองใหม่อีกครั้ง');
      }
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOut() {
    await signOut(auth);
    setUserProfile(null);
    setUnits([]);
    setMetrics([]);
    setAlerts([]);
    setReports([]);
    setHdcConfig(null);
    setAllUsers([]);
    setActiveTab('overview');
  }

  async function handleInitializeBaseline() {
    if (!userProfile || userProfile.role !== 'admin') return;
    setSeeding(true);
    try {
      await seedInitialDonPhutData(userProfile.uid);
      await loadDashboardData(userProfile);
      showToast('นำเข้าข้อมูลฐานเริ่มต้น คปสอ.ดอนพุด (6 หน่วยบริการ) เรียบร้อยแล้ว', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'เริ่มต้นข้อมูลไม่สำเร็จ', 'error');
    } finally {
      setSeeding(false);
    }
  }

  const availablePeriods = useMemo(() => {
    const list = Array.from(new Set(metrics.map((m) => m.periodKey))).sort().reverse();
    return list.length > 0 ? list : [selectedPeriod];
  }, [metrics, selectedPeriod]);

  const openAlertsBadge = useMemo(
    () => alerts.filter((a) => a.status !== 'resolved').length,
    [alerts],
  );

  const visibleNavItems = useMemo(
    () => NAV_ITEMS.filter((item) => !item.adminOnly || userProfile?.role === 'admin'),
    [userProfile?.role],
  );

  const activeNavLabel =
    NAV_ITEMS.find((i) => i.id === activeTab)?.label || 'ภาพรวมอำเภอ';

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F8FA] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <Loader2 className="w-5 h-5 animate-spin text-[#0F766E]" />
          <span>กำลังเตรียมระบบแดชบอร์ด คปสอ.ดอนพุด...</span>
        </div>
      </div>
    );
  }

  if (!userProfile) {
    return (
      <LoginScreen
        onSignIn={handleSignIn}
        loading={authLoading}
        error={authError}
      />
    );
  }

  if (userProfile.status !== 'active') {
    return (
      <div className="min-h-screen bg-[#F6F8FA] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 text-center">
          <AlertTriangle className="w-10 h-10 text-[#B45309] mx-auto mb-3" />
          <h1 className="text-lg font-semibold text-slate-900 mb-2">บัญชีถูกระงับชั่วคราว</h1>
          <p className="text-sm text-slate-600 mb-6">
            กรุณาติดต่อผู้ดูแลระบบ คปสอ.ดอนพุด เพื่อตรวจสอบสิทธิ์การเข้าถึงข้อมูล
          </p>
          <button
            type="button"
            onClick={handleSignOut}
            className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            ออกจากระบบ
          </button>
        </div>
      </div>
    );
  }

  const refreshData = async () => {
    await loadDashboardData(userProfile);
  };

  return (
    <div className="min-h-screen bg-[#F6F8FA] flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center gap-3 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-[#0F766E] text-white flex items-center justify-center shrink-0">
            <HeartHandshake className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">คปสอ.ดอนพุด</p>
            <p className="text-[11px] text-slate-500 truncate">งานผู้สูงอายุ · สระบุรี</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-[#0F766E] font-medium'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'alerts' && openAlertsBadge > 0 && (
                  <span className="font-mono text-xs tabular-nums text-[#B91C1C] font-medium">
                    {openAlertsBadge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3 shrink-0">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900 truncate">{userProfile.displayName}</p>
            <p className="text-xs text-slate-500 truncate">
              {ROLE_LABELS[userProfile.role]} · {userProfile.healthUnitId}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            ออกจากระบบ
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200">
            <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">คปสอ.ดอนพุด</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
                aria-label="ปิดเมนู"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm rounded-lg cursor-pointer ${
                      active
                        ? 'bg-teal-50 text-[#0F766E] font-medium'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'alerts' && openAlertsBadge > 0 && (
                      <span className="font-mono text-xs tabular-nums text-[#B91C1C] font-medium">
                        {openAlertsBadge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <p className="text-sm font-medium text-slate-900 truncate">{userProfile.displayName}</p>
              <p className="text-xs text-slate-500 mb-3">{ROLE_LABELS[userProfile.role]}</p>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                ออกจากระบบ
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="no-print h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
              aria-label="เปิดเมนู"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 whitespace-nowrap shrink-0">
                คปสอ.ดอนพุด
              </span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 truncate">{activeNavLabel}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {units.length > 0 && (
              <>
                <select
                  aria-label="เลือกหน่วยบริการ"
                  value={selectedUnitId}
                  onChange={(e) => setSelectedUnitId(e.target.value)}
                  className="hidden md:block px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                >
                  <option value="ALL">ทุก รพ.สต. (6 แห่ง)</option>
                  {units.map((u) => (
                    <option key={u.unitId} value={u.unitId}>
                      {u.shortName}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="เลือกรอบเดือน"
                  value={selectedPeriod}
                  onChange={(e) => setSelectedPeriod(e.target.value)}
                  className="px-3 py-1.5 text-xs font-medium font-mono tabular-nums text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                >
                  {availablePeriods.map((pk) => (
                    <option key={pk} value={pk}>
                      {formatPeriodThai(pk)}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {offlineWarning && (
            <div className="no-print mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-[#B45309]">
              ไม่สามารถติดต่อฐานข้อมูล Firebase ได้ในขณะนี้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตหรือการตั้งค่าโครงการ
            </div>
          )}

          {dataError && (
            <div className="no-print mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C] flex items-center justify-between gap-4">
              <span>{dataError}</span>
              <button
                type="button"
                onClick={refreshData}
                className="text-xs font-medium underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                ลองใหม่
              </button>
            </div>
          )}

          {dataLoading && units.length === 0 ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
                ))}
              </div>
              <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : units.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 max-w-2xl mx-auto text-center mt-8">
              <div className="w-12 h-12 rounded-xl bg-teal-50 text-[#0F766E] flex items-center justify-center mx-auto mb-4">
                <Database className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-semibold text-slate-900 mb-2">
                ยังไม่มีชุดข้อมูลผู้สูงอายุในฐานข้อมูล
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                ระบบพร้อมรองรับข้อมูลจาก 6 หน่วยบริการในเครือข่าย คปสอ.ดอนพุด (รพ.ดอนพุด และ รพ.สต. 5 แห่ง)
                พร้อมชุดข้อมูลสถิติตั้งต้นย้อนหลัง 6 เดือนและรายการแจ้งเตือนกลุ่มเสี่ยงสำหรับการทดสอบก่อนเชื่อม API HDC สระบุรี
              </p>
              {userProfile.role === 'admin' ? (
                <button
                  type="button"
                  onClick={handleInitializeBaseline}
                  disabled={seeding}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
                  {seeding
                    ? 'กำลังนำเข้าข้อมูลเริ่มต้น...'
                    : 'เริ่มต้นชุดข้อมูลตั้งต้น คปสอ.ดอนพุด (6 หน่วยบริการ)'}
                </button>
              ) : (
                <p className="text-xs text-slate-500">
                  กรุณาให้ผู้ดูแลระบบ ({ROLE_LABELS.admin}) เข้าสู่ระบบเพื่อกดเริ่มต้นชุดข้อมูลตั้งต้น
                </p>
              )}
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  units={units}
                  metrics={metrics}
                  alerts={alerts}
                  selectedPeriod={selectedPeriod}
                  selectedUnitId={selectedUnitId}
                  onSelectUnit={setSelectedUnitId}
                  onNavigate={setActiveTab}
                />
              )}
              {activeTab === 'units' && (
                <UnitsView
                  units={units}
                  metrics={metrics}
                  selectedPeriod={selectedPeriod}
                  currentUser={userProfile}
                  onDataChanged={refreshData}
                  onToast={showToast}
                />
              )}
              {activeTab === 'trends' && (
                <TrendsView
                  units={units}
                  metrics={metrics}
                  selectedPeriod={selectedPeriod}
                  selectedUnitId={selectedUnitId}
                />
              )}
              {activeTab === 'alerts' && (
                <AlertsView
                  units={units}
                  alerts={alerts}
                  selectedUnitId={selectedUnitId}
                  currentUser={userProfile}
                  onDataChanged={refreshData}
                  onToast={showToast}
                />
              )}
              {activeTab === 'reports' && (
                <ReportsView
                  units={units}
                  metrics={metrics}
                  alerts={alerts}
                  reports={reports}
                  selectedPeriod={selectedPeriod}
                  selectedUnitId={selectedUnitId}
                  currentUser={userProfile}
                  onDataChanged={refreshData}
                  onToast={showToast}
                />
              )}
              {activeTab === 'hdc' && (
                <HdcIntegrationView
                  config={hdcConfig}
                  units={units}
                  metrics={metrics}
                  selectedPeriod={selectedPeriod}
                  currentUser={userProfile}
                  onDataChanged={refreshData}
                  onToast={showToast}
                />
              )}
              {activeTab === 'users' && (
                <UsersAdminView
                  users={allUsers}
                  units={units}
                  currentUser={userProfile}
                  onDataChanged={refreshData}
                  onToast={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Transient Toast */}
      {toast && (
        <div
          role="status"
          className={`no-print fixed bottom-5 right-5 z-50 max-w-sm rounded-lg border px-4 py-3 text-sm shadow-sm flex items-start gap-2.5 ${
            toast.kind === 'success'
              ? 'bg-white border-green-200 text-[#15803D]'
              : 'bg-white border-red-200 text-[#B91C1C]'
          }`}
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="text-slate-800">{toast.message}</span>
        </div>
      )}
    </div>
  );
}
