import { useState } from 'react';
import {
  FileText,
  Printer,
  CheckCircle2,
  Loader2,
  Sparkles,
  Save,
  ShieldAlert,
  AlertTriangle,
} from 'lucide-react';
import type {
  AnomalyCheckResult,
  ExecutiveReport,
  HealthUnit,
  MonthlyMetric,
  RiskAlert,
  UserProfile,
} from '../types';
import {
  ALERT_CATEGORY_LABELS,
  aggregateMetrics,
  formatPeriodThai,
  getPreviousPeriod,
} from '../types';
import {
  approveExecutiveReport,
  saveExecutiveReport,
  updateDraftReportContent,
} from '../lib/dataService';

interface ReportsViewProps {
  units: HealthUnit[];
  metrics: MonthlyMetric[];
  alerts: RiskAlert[];
  reports: ExecutiveReport[];
  selectedPeriod: string;
  selectedUnitId: string;
  currentUser: UserProfile;
  onDataChanged: () => Promise<void>;
  onToast: (message: string, kind?: 'success' | 'error') => void;
}

export function ReportsView({
  units,
  metrics,
  alerts,
  reports,
  selectedPeriod,
  selectedUnitId,
  currentUser,
  onDataChanged,
  onToast,
}: ReportsViewProps) {
  const [generating, setGenerating] = useState(false);
  const [checkingAnomaly, setCheckingAnomaly] = useState(false);
  const [anomalyResult, setAnomalyResult] = useState<AnomalyCheckResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState(false);
  const [activeReportId, setActiveReportId] = useState<string | null>(reports[0]?.reportId || null);
  const [editMode, setEditMode] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSummary, setDraftSummary] = useState('');
  const [draftTrends, setDraftTrends] = useState('');
  const [draftPriority, setDraftPriority] = useState('');
  const [draftRecs, setDraftRecs] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canApprove = currentUser.role === 'executive' || currentUser.role === 'admin';
  const activeReport =
    reports.find((r) => r.reportId === activeReportId) || reports[0] || null;

  async function handleRunAnomalyCheck() {
    setCheckingAnomaly(true);
    setErrorMsg(null);
    const periods = Array.from(new Set(metrics.map((m) => m.periodKey))).sort();
    const prevPeriod = getPreviousPeriod(selectedPeriod, periods);
    const scopeUnits =
      selectedUnitId === 'ALL' ? units : units.filter((u) => u.unitId === selectedUnitId);

    const mapUnitStats = (pk: string) =>
      scopeUnits
        .map((u) => {
          const m = metrics.find((x) => x.unitId === u.unitId && x.periodKey === pk);
          if (!m) return null;
          return {
            name: u.shortName,
            hcode: u.hcode,
            totalElderly: m.totalElderly,
            adlScreened: m.adlScreened,
            adlSocial: m.adlSocial,
            adlHome: m.adlHome,
            adlBed: m.adlBed,
            dmTotal: m.dmTotal,
            dmControlled: m.dmControlled,
            htTotal: m.htTotal,
            htControlled: m.htControlled,
            ltcTarget: m.ltcTarget,
            ltcCarePlan: m.ltcCarePlan,
            fallRiskCount: m.fallRiskCount,
            depressionRiskCount: m.depressionRiskCount,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

    try {
      const currentUnits = mapUnitStats(selectedPeriod);
      const previousUnits = prevPeriod ? mapUnitStats(prevPeriod) : [];
      if (currentUnits.length === 0) {
        throw new Error('ไม่มีข้อมูลหน่วยบริการในรอบเดือนที่เลือก');
      }

      const res = await fetch('/api/ai/anomaly-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contextLabel: 'ตรวจสอบความถูกต้องของข้อมูลก่อนออก/บันทึกรายงานผู้บริหารประจำเดือน',
          periodLabel: formatPeriodThai(selectedPeriod),
          previousPeriodLabel: prevPeriod ? formatPeriodThai(prevPeriod) : null,
          currentUnits,
          previousUnits,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'ตรวจสอบข้อมูลไม่สำเร็จ');
      }
      setAnomalyResult(data as AnomalyCheckResult);
      onToast(
        data.overallStatus === 'clean'
          ? 'AI ตรวจสอบแล้ว: ตัวเลขปกติพร้อมบันทึกรายงาน'
          : 'AI พบข้อสังเกตในตัวเลข กรุณาทบทวนก่อนบันทึก',
        data.overallStatus === 'critical' ? 'error' : 'success',
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถตรวจสอบความผิดปกติได้';
      setErrorMsg(msg);
      onToast(msg, 'error');
    } finally {
      setCheckingAnomaly(false);
    }
  }

  async function handleGenerateAiReport() {
    setGenerating(true);
    setErrorMsg(null);

    const scopeMetrics = metrics.filter(
      (m) => m.periodKey === selectedPeriod && (selectedUnitId === 'ALL' || m.unitId === selectedUnitId),
    );
    const agg = aggregateMetrics(scopeMetrics);
    const scopeUnits = selectedUnitId === 'ALL' ? units : units.filter((u) => u.unitId === selectedUnitId);
    const unitPayload = scopeUnits.map((u) => {
      const um = metrics.find((m) => m.unitId === u.unitId && m.periodKey === selectedPeriod);
      const ua = aggregateMetrics(um ? [um] : []);
      return {
        name: u.shortName,
        subdistrict: u.subdistrict,
        totalElderly: ua.totalElderly,
        screenedRate: ua.screenedRate,
        social: ua.adlSocial,
        home: ua.adlHome,
        bed: ua.adlBed,
        dmControlRate: ua.dmControlRate,
        htControlRate: ua.htControlRate,
        ltcCoverageRate: ua.ltcCoverageRate,
      };
    });

    const scopeAlerts = alerts.filter(
      (a) => selectedUnitId === 'ALL' || a.unitId === selectedUnitId,
    );
    const catMap = new Map<string, number>();
    scopeAlerts.forEach((a) => {
      if (a.status !== 'resolved') {
        const label = ALERT_CATEGORY_LABELS[a.category];
        catMap.set(label, (catMap.get(label) || 0) + 1);
      }
    });
    const topCategories = Array.from(catMap.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const criticalOpen = scopeAlerts.filter(
      (a) => a.status !== 'resolved' && a.severity === 'critical',
    ).length;
    const warningOpen = scopeAlerts.filter(
      (a) => a.status !== 'resolved' && a.severity === 'warning',
    ).length;
    const inProgress = scopeAlerts.filter((a) => a.status === 'in_progress').length;
    const resolved = scopeAlerts.filter((a) => a.status === 'resolved').length;

    const scopeLabel =
      selectedUnitId === 'ALL'
        ? 'ทั้งอำเภอดอนพุด (โรงพยาบาลดอนพุด และ รพ.สต. 5 แห่ง)'
        : units.find((u) => u.unitId === selectedUnitId)?.name || selectedUnitId;

    try {
      const res = await fetch('/api/ai/executive-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          periodLabel: formatPeriodThai(selectedPeriod),
          scopeLabel,
          stats: {
            totalElderly: agg.totalElderly,
            adlScreened: agg.adlScreened,
            screenedRate: agg.screenedRate,
            adlSocial: agg.adlSocial,
            adlHome: agg.adlHome,
            adlBed: agg.adlBed,
            dmTotal: agg.dmTotal,
            dmControlled: agg.dmControlled,
            dmControlRate: agg.dmControlRate,
            htTotal: agg.htTotal,
            htControlled: agg.htControlled,
            htControlRate: agg.htControlRate,
            ltcTarget: agg.ltcTarget,
            ltcCarePlan: agg.ltcCarePlan,
            ltcCoverageRate: agg.ltcCoverageRate,
            fallRiskCount: agg.fallRiskCount,
            depressionRiskCount: agg.depressionRiskCount,
          },
          units: unitPayload,
          alertsSummary: {
            criticalOpen,
            warningOpen,
            inProgress,
            resolved,
            topCategories,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'สร้างรายงานไม่สำเร็จ');
      }

      const [yStr, mStr] = selectedPeriod.split('-');
      const year = Number(yStr);
      const month = Number(mStr);
      const fiscalYear = month >= 10 ? year + 544 : year + 543;
      const reportId = `RPT-${selectedPeriod.replace('-', '')}-${Date.now().toString().slice(-5)}`;

      await saveExecutiveReport({
        reportId,
        periodKey: selectedPeriod,
        fiscalYear,
        month,
        unitScope: selectedUnitId,
        title: data.title,
        executiveSummary: data.executiveSummary,
        keyTrends: data.keyTrends,
        priorityAreas: data.priorityAreas,
        recommendations: data.recommendations,
        totalElderly: agg.totalElderly,
        screenedRate: agg.screenedRate,
        socialCount: agg.adlSocial,
        homeCount: agg.adlHome,
        bedCount: agg.adlBed,
        dmControlRate: agg.dmControlRate,
        htControlRate: agg.htControlRate,
        criticalAlertsCount: criticalOpen,
        warningAlertsCount: warningOpen,
        status: 'draft',
        generatedBy: currentUser.uid,
        generatedByName: currentUser.displayName,
      });

      await onDataChanged();
      setActiveReportId(reportId);
      setEditMode(false);
      onToast('AI สร้างบทสรุปรายงานผู้บริหารประจำเดือนเรียบร้อยแล้ว', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถสร้างรายงานได้';
      setErrorMsg(msg);
      onToast(msg, 'error');
    } finally {
      setGenerating(false);
    }
  }

  function startEdit(report: ExecutiveReport) {
    setDraftTitle(report.title);
    setDraftSummary(report.executiveSummary);
    setDraftTrends(report.keyTrends);
    setDraftPriority(report.priorityAreas);
    setDraftRecs(report.recommendations);
    setEditMode(true);
  }

  async function handleSaveDraft() {
    if (!activeReport) return;
    setSaving(true);
    try {
      await updateDraftReportContent(activeReport.reportId, {
        title: draftTitle,
        executiveSummary: draftSummary,
        keyTrends: draftTrends,
        priorityAreas: draftPriority,
        recommendations: draftRecs,
      });
      await onDataChanged();
      setEditMode(false);
      onToast('บันทึกการแก้ไขร่างรายงานแล้ว', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleApprove() {
    if (!activeReport) return;
    setApproving(true);
    try {
      await approveExecutiveReport(
        activeReport.reportId,
        currentUser.uid,
        currentUser.displayName,
      );
      await onDataChanged();
      setEditMode(false);
      onToast('อนุมัติรายงานสรุปประจำเดือนเรียบร้อยแล้ว', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'อนุมัติไม่สำเร็จ', 'error');
    } finally {
      setApproving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Control Banner */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            รายงานสรุปผลประจำเดือนสำหรับผู้บริหาร
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            รอบข้อมูลที่เลือก: {formatPeriodThai(selectedPeriod)} ·{' '}
            {selectedUnitId === 'ALL'
              ? 'ภาพรวมทั้งอำเภอดอนพุด'
              : units.find((u) => u.unitId === selectedUnitId)?.shortName || selectedUnitId}{' '}
            · ตรวจสอบตัวเลขผิดปกติได้ก่อนบันทึกและอนุมัติ
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRunAnomalyCheck}
            disabled={checkingAnomaly}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-200 bg-white rounded-lg hover:bg-slate-50 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {checkingAnomaly ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#0F766E]" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-[#B45309]" />
            )}
            {checkingAnomaly ? 'กำลังตรวจความผิดปกติ...' : 'AI ตรวจความผิดปกติตัวเลข'}
          </button>
          <button
            type="button"
            onClick={handleGenerateAiReport}
            disabled={generating}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {generating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            {generating ? 'AI กำลังสังเคราะห์รายงาน...' : 'สร้างบทสรุปประจำเดือนด้วย AI'}
          </button>
        </div>
      </div>

      {/* AI Anomaly Audit Card */}
      {anomalyResult && (
        <div
          className={`no-print rounded-xl border p-5 ${
            anomalyResult.overallStatus === 'clean'
              ? 'bg-green-50/60 border-green-200'
              : anomalyResult.overallStatus === 'critical'
                ? 'bg-red-50/60 border-red-200'
                : 'bg-amber-50/60 border-amber-200'
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-2.5">
              {anomalyResult.overallStatus === 'clean' ? (
                <CheckCircle2 className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    anomalyResult.overallStatus === 'critical' ? 'text-[#B91C1C]' : 'text-[#B45309]'
                  }`}
                />
              )}
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  ผลการตรวจสอบคุณภาพข้อมูลก่อนบันทึกรายงาน (
                  {anomalyResult.overallStatus === 'clean'
                    ? 'ปกติพร้อมบันทึก'
                    : anomalyResult.overallStatus === 'critical'
                      ? 'พบความผิดปกติควรทบทวน'
                      : 'มีข้อสังเกตควรตรวจสอบ'}
                  )
                </h3>
                <p className="text-sm text-slate-700 mt-1">{anomalyResult.summary}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAnomalyResult(null)}
              className="text-xs text-slate-500 hover:text-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              ซ่อนผลตรวจ
            </button>
          </div>
          {anomalyResult.findings.length > 0 && (
            <div className="mt-4 border-t border-slate-200/70 pt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
              {anomalyResult.findings.map((f, idx) => (
                <div key={`${f.unitName}-${f.field}-${idx}`} className="bg-white border border-slate-200 rounded-lg p-3 text-xs">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-semibold text-slate-900">{f.unitName}</span>
                    <span
                      className={`font-medium ${
                        f.severity === 'critical'
                          ? 'text-[#B91C1C]'
                          : f.severity === 'warning'
                            ? 'text-[#B45309]'
                            : 'text-slate-500'
                      }`}
                    >
                      {f.severity === 'critical' ? 'วิกฤต' : f.severity === 'warning' ? 'เฝ้าระวัง' : 'ข้อสังเกต'}
                    </span>
                  </div>
                  <p className="text-slate-700 leading-relaxed">{f.message}</p>
                  <p className="text-slate-500 mt-1">แนะนำ: {f.suggestedCheck}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="no-print rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C]">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Archive list */}
        <div className="no-print xl:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden self-start">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">คลังรายงานประจำเดือน</h3>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              ทั้งหมด {reports.length} ฉบับ
            </p>
          </div>
          {reports.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              ยังไม่มีรายงานในระบบ กดปุ่มสร้างบทสรุปด้วย AI เพื่อออกรายงานฉบับแรก
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
              {reports.map((r) => {
                const selected = activeReport?.reportId === r.reportId;
                return (
                  <button
                    key={r.reportId}
                    type="button"
                    onClick={() => {
                      setActiveReportId(r.reportId);
                      setEditMode(false);
                    }}
                    className={`w-full text-left px-5 py-3.5 transition-colors cursor-pointer ${
                      selected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs mb-1">
                      <span className="font-mono text-slate-500">
                        {formatPeriodThai(r.periodKey)}
                      </span>
                      <span
                        className={`font-medium ${
                          r.status === 'approved' ? 'text-[#15803D]' : 'text-[#B45309]'
                        }`}
                      >
                        {r.status === 'approved' ? 'อนุมัติแล้ว' : 'ฉบับร่าง'}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-900 line-clamp-2 leading-snug">
                      {r.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      ผู้สูงอายุ {r.totalElderly.toLocaleString('th-TH')} · คัดกรอง{' '}
                      {r.screenedRate.toFixed(1)}%
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Report Document View */}
        <div className="xl:col-span-8">
          {!activeReport ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
              <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-base font-medium text-slate-800">ยังไม่ได้เลือกรายงานประจำเดือน</p>
              <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                กดปุ่ม &quot;AI ตรวจความผิดปกติตัวเลข&quot; เพื่อตรวจคุณภาพข้อมูลก่อน แล้วกดสร้างบทสรุปประจำเดือนสำหรับผู้บริหาร
              </p>
            </div>
          ) : (
            <div className="print-clean bg-white border border-slate-200 rounded-xl p-8 sm:p-10">
              {/* Action bar */}
              <div className="no-print flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-slate-200">
                <div className="text-xs text-slate-500 flex items-center gap-2">
                  <span
                    className={`font-medium ${
                      activeReport.status === 'approved' ? 'text-[#15803D]' : 'text-[#B45309]'
                    }`}
                  >
                    {activeReport.status === 'approved' ? 'อนุมัติแล้ว' : 'ฉบับร่าง'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>รอบ {formatPeriodThai(activeReport.periodKey)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{activeReport.reportId}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {activeReport.status === 'draft' && !editMode && (
                    <button
                      type="button"
                      onClick={() => startEdit(activeReport)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                    >
                      แก้ไขข้อความ
                    </button>
                  )}
                  {editMode && (
                    <>
                      <button
                        type="button"
                        onClick={() => setEditMode(false)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveDraft}
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] disabled:opacity-60 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        บันทึกฉบับร่าง
                      </button>
                    </>
                  )}
                  {canApprove && activeReport.status === 'draft' && !editMode && (
                    <button
                      type="button"
                      onClick={handleApprove}
                      disabled={approving}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#15803D] rounded-lg hover:bg-green-800 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {approving ? 'กำลังอนุมัติ...' : 'อนุมัติรายงาน'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    พิมพ์ / PDF
                  </button>
                </div>
              </div>

              {/* Formal Header */}
              <div className="mb-6">
                <p className="text-xs font-medium text-[#0F766E] mb-1">
                  คณะกรรมการพัฒนาระบบบริการสุขภาพระดับอำเภอ (คปสอ.ดอนพุด) · จังหวัดสระบุรี
                </p>
                {editMode ? (
                  <input
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    className="w-full text-xl font-semibold text-slate-900 border border-slate-200 rounded-lg px-3 py-2 mt-1"
                  />
                ) : (
                  <h2 className="text-2xl font-semibold text-slate-900 leading-snug">
                    {activeReport.title}
                  </h2>
                )}
                <p className="text-xs text-slate-500 mt-2">
                  รอบรายงาน {formatPeriodThai(activeReport.periodKey)} · ปีงบประมาณ{' '}
                  {activeReport.fiscalYear} · จัดทำโดย {activeReport.generatedByName || 'เจ้าหน้าที่'}
                  {activeReport.status === 'approved' && activeReport.approvedByName
                    ? ` · อนุมัติโดย ${activeReport.approvedByName}`
                    : ''}
                </p>
              </div>

              {/* Snapshot Stats Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 px-5 bg-slate-50 border border-slate-200 rounded-lg mb-8">
                <div>
                  <p className="text-xs text-slate-500">ผู้สูงอายุ 60+ ปี</p>
                  <p className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                    {activeReport.totalElderly.toLocaleString('th-TH')}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">คัดกรอง ADL</p>
                  <p className="text-xl font-semibold font-mono tabular-nums text-[#0F766E] mt-0.5">
                    {activeReport.screenedRate.toFixed(1)}%
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">สังคม / บ้าน / เตียง</p>
                  <p className="text-base font-semibold font-mono tabular-nums text-slate-900 mt-1">
                    {activeReport.socialCount} / {activeReport.homeCount} / {activeReport.bedCount}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">แจ้งเตือนค้าง (วิกฤต/เฝ้าระวัง)</p>
                  <p className="text-xl font-semibold font-mono tabular-nums text-[#B91C1C] mt-0.5">
                    {activeReport.criticalAlertsCount} / {activeReport.warningAlertsCount}
                  </p>
                </div>
              </div>

              {/* Report Body Sections */}
              <div className="space-y-6 text-[15px] leading-relaxed text-slate-800">
                <section>
                  <h3 className="text-sm font-semibold text-slate-900 mb-2">1. บทสรุปผู้บริหาร</h3>
                  {editMode ? (
                    <textarea
                      rows={5}
                      value={draftSummary}
                      onChange={(e) => setDraftSummary(e.target.value)}
                      className="w-full text-sm border border-slate-200 rounded-lg p-3"
                    />
                  ) : (
                    <p className="whitespace-pre-line">{activeReport.executiveSummary}</p>
                  )}
                </section>

                <section className="pt-5 border-t border-slate-100">
                  <h3 className="text-sm font-semibold text-slate-900 mb-2">
                    2. แนวโน้มสุขภาพและการเปรียบเทียบราย รพ.สต.
                  </h3>
                  {editMode ? (
                    <textarea
                      rows={5}
                      value={draftTrends}
                      onChange={(e) => setDraftTrends(e.target.value)}
                      className="w-full text-sm border border-slate-200 rounded-lg p-3"
                    />
                  ) : (
                    <p className="whitespace-pre-line">{activeReport.keyTrends}</p>
                  )}
                </section>

                <section className="pt-5 border-t border-slate-100">
                  <h3 className="text-sm font-semibold text-slate-900 mb-2">
                    3. พื้นที่และกลุ่มเสี่ยงที่ต้องเร่งติดตาม
                  </h3>
                  {editMode ? (
                    <textarea
                      rows={4}
                      value={draftPriority}
                      onChange={(e) => setDraftPriority(e.target.value)}
                      className="w-full text-sm border border-slate-200 rounded-lg p-3"
                    />
                  ) : (
                    <p className="whitespace-pre-line">{activeReport.priorityAreas}</p>
                  )}
                </section>

                <section className="pt-5 border-t border-slate-100">
                  <h3 className="text-sm font-semibold text-slate-900 mb-2">
                    4. ข้อเสนอแนะเชิงนโยบายและแผนการดำเนินงาน
                  </h3>
                  {editMode ? (
                    <textarea
                      rows={5}
                      value={draftRecs}
                      onChange={(e) => setDraftRecs(e.target.value)}
                      className="w-full text-sm border border-slate-200 rounded-lg p-3"
                    />
                  ) : (
                    <p className="whitespace-pre-line">{activeReport.recommendations}</p>
                  )}
                </section>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
