import { useState, type FormEvent } from 'react';
import { Pencil, X, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { HealthUnit, MonthlyMetric, UserProfile } from '../types';
import { aggregateMetrics, formatPeriodThai } from '../types';
import { evaluateMetricRisks } from '../data/donphutSeed';
import { createRiskAlert, saveMonthlyMetric } from '../lib/dataService';

interface UnitsViewProps {
  units: HealthUnit[];
  metrics: MonthlyMetric[];
  selectedPeriod: string;
  currentUser: UserProfile;
  onDataChanged: () => Promise<void>;
  onToast: (message: string, kind?: 'success' | 'error') => void;
}

interface MetricFormState {
  unitId: string;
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
}

export function UnitsView({
  units,
  metrics,
  selectedPeriod,
  currentUser,
  onDataChanged,
  onToast,
}: UnitsViewProps) {
  const [editingUnit, setEditingUnit] = useState<HealthUnit | null>(null);
  const [form, setForm] = useState<MetricFormState | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [autoAlertOptIn, setAutoAlertOptIn] = useState(true);

  const canEdit = currentUser.role === 'admin' || currentUser.role === 'staff';

  function openEditModal(unit: HealthUnit) {
    const existing = metrics.find(
      (m) => m.unitId === unit.unitId && m.periodKey === selectedPeriod,
    );
    setEditingUnit(unit);
    setFormError(null);
    setForm({
      unitId: unit.unitId,
      totalElderly: existing?.totalElderly ?? unit.targetElderly,
      adlScreened: existing?.adlScreened ?? 0,
      adlSocial: existing?.adlSocial ?? 0,
      adlHome: existing?.adlHome ?? 0,
      adlBed: existing?.adlBed ?? 0,
      dmTotal: existing?.dmTotal ?? 0,
      dmControlled: existing?.dmControlled ?? 0,
      htTotal: existing?.htTotal ?? 0,
      htControlled: existing?.htControlled ?? 0,
      ltcTarget: existing?.ltcTarget ?? 0,
      ltcCarePlan: existing?.ltcCarePlan ?? 0,
      fallRiskCount: existing?.fallRiskCount ?? 0,
      depressionRiskCount: existing?.depressionRiskCount ?? 0,
    });
  }

  function updateField(key: keyof MetricFormState, value: string) {
    const num = Math.max(0, Math.floor(Number(value) || 0));
    setForm((prev) => (prev ? { ...prev, [key]: num } : prev));
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!form || !editingUnit) return;
    setFormError(null);

    if (form.adlScreened > form.totalElderly) {
      setFormError('ยอดคัดกรอง ADL ต้องไม่เกินจำนวนผู้สูงอายุทั้งหมด');
      return;
    }
    if (form.adlSocial + form.adlHome + form.adlBed > form.adlScreened) {
      setFormError('ผลรวม ติดสังคม + ติดบ้าน + ติดเตียง ต้องไม่เกินยอดคัดกรอง ADL');
      return;
    }
    if (form.dmControlled > form.dmTotal || form.htControlled > form.htTotal) {
      setFormError('ยอดควบคุม DM/HT ได้ ต้องไม่เกินยอดผู้ป่วย DM/HT ทั้งหมด');
      return;
    }
    if (form.ltcCarePlan > form.ltcTarget) {
      setFormError('ยอดจัดทำ Care Plan (LTC) ต้องไม่เกินกลุ่มเป้าหมาย LTC');
      return;
    }

    const [yStr, mStr] = selectedPeriod.split('-');
    const year = Number(yStr);
    const month = Number(mStr);
    const fiscalYear = month >= 10 ? year + 544 : year + 543;
    const metricId = `${editingUnit.unitId}_${selectedPeriod}`;
    const existing = metrics.some((m) => m.metricId === metricId);

    setSubmitting(true);
    try {
      await saveMonthlyMetric(
        {
          metricId,
          unitId: editingUnit.unitId,
          fiscalYear,
          month,
          periodKey: selectedPeriod,
          totalElderly: form.totalElderly,
          adlScreened: form.adlScreened,
          adlSocial: form.adlSocial,
          adlHome: form.adlHome,
          adlBed: form.adlBed,
          dmTotal: form.dmTotal,
          dmControlled: form.dmControlled,
          htTotal: form.htTotal,
          htControlled: form.htControlled,
          ltcTarget: form.ltcTarget,
          ltcCarePlan: form.ltcCarePlan,
          fallRiskCount: form.fallRiskCount,
          depressionRiskCount: form.depressionRiskCount,
          source: 'manual',
          updatedBy: currentUser.uid,
        },
        existing,
      );

      let generatedCount = 0;
      if (autoAlertOptIn) {
        const triggered = evaluateMetricRisks(form);
        for (const t of triggered) {
          const code = `${editingUnit.unitId.replace('-', '')}-AUTO-${Date.now().toString().slice(-5)}`;
          const alertId = `ALT-${Date.now()}-${Math.floor(Math.random() * 999)}`;
          await createRiskAlert({
            alertId,
            caseCode: code,
            unitId: editingUnit.unitId,
            village: editingUnit.villageRef || editingUnit.subdistrict,
            ageGroup: '70-79',
            category: t.category,
            severity: t.severity,
            title: `${editingUnit.shortName}: ${t.title}`,
            summary: `${t.summary} (ตรวจจับอัตโนมัติรอบ ${formatPeriodThai(selectedPeriod)})`,
            status: 'open',
            assignedTo: `หัวหน้า ${editingUnit.shortName}`,
            createdBy: currentUser.uid,
          });
          generatedCount += 1;
        }
      }

      await onDataChanged();
      setEditingUnit(null);
      setForm(null);
      onToast(
        generatedCount > 0
          ? `บันทึกข้อมูล ${editingUnit.shortName} เรียบร้อย และสร้างแจ้งเตือนอัตโนมัติ ${generatedCount} รายการ`
          : `บันทึกข้อมูล ${editingUnit.shortName} เรียบร้อยแล้ว`,
        'success',
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ';
      setFormError(msg.includes('insufficient permissions') ? 'คุณไม่มีสิทธิ์บันทึกข้อมูลนี้' : msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              ข้อมูลสุขภาพผู้สูงอายุแยกตามหน่วยบริการ (รพ.สต.)
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              รอบข้อมูล {formatPeriodThai(selectedPeriod)} · เมื่อบันทึกข้อมูล ระบบจะตรวจสอบเกณฑ์เสี่ยงอัตโนมัติทันที
            </p>
          </div>
          {!canEdit && (
            <p className="text-xs text-slate-500">
              สิทธิ์ผู้บริหาร: อ่านและวิเคราะห์ข้อมูล (การแก้ไขตัวเลขดำเนินการโดยเจ้าหน้าที่ รพ.สต. หรือผู้ดูแลระบบ)
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {units.map((unit) => {
          const m = metrics.find(
            (item) => item.unitId === unit.unitId && item.periodKey === selectedPeriod,
          );
          const agg = aggregateMetrics(m ? [m] : []);
          const meetsTarget = agg.screenedRate >= 85;

          return (
            <div
              key={unit.unitId}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <p className="text-xs text-slate-500">
                      {unit.subdistrict} · HCode <span className="font-mono">{unit.hcode}</span>
                    </p>
                    <h3 className="text-base font-semibold text-slate-900 mt-0.5 leading-snug">
                      {unit.name}
                    </h3>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => openEditModal(unit)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F766E] border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      อัปเดต
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs mb-4">
                  {meetsTarget ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" />
                      <span className="text-[#15803D] font-medium">คัดกรองผ่านเกณฑ์ (&gt;= 85%)</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5 text-[#B91C1C]" />
                      <span className="text-[#B91C1C] font-medium">คัดกรองต่ำกว่าเกณฑ์เป้าหมาย</span>
                    </>
                  )}
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="text-slate-500">
                    แหล่ง: {m?.source === 'hdc_api' ? 'HDC API' : m?.source === 'manual' ? 'บันทึกเอง' : 'ฐานเริ่มต้น'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 py-3 border-y border-slate-100">
                  <div>
                    <p className="text-xs text-slate-500">60+ ปี</p>
                    <p className="text-lg font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                      {agg.totalElderly.toLocaleString('th-TH')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">คัดกรอง ADL</p>
                    <p
                      className={`text-lg font-semibold font-mono tabular-nums mt-0.5 ${
                        meetsTarget ? 'text-[#15803D]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {agg.screenedRate.toFixed(1)}%
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">LTC Plan</p>
                    <p className="text-lg font-semibold font-mono tabular-nums text-[#0F766E] mt-0.5">
                      {agg.ltcCoverageRate.toFixed(0)}%
                    </p>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <div className="flex justify-between">
                    <span>ติดสังคม / ติดบ้าน / ติดเตียง</span>
                    <span className="font-mono tabular-nums font-medium text-slate-800">
                      {agg.adlSocial} / {agg.adlHome} / {agg.adlBed}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>เบาหวานคุมได้ (DM)</span>
                    <span className="font-mono tabular-nums">
                      {agg.dmControlled}/{agg.dmTotal} ({agg.dmControlRate.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>ความดันคุมได้ (HT)</span>
                    <span className="font-mono tabular-nums">
                      {agg.htControlled}/{agg.htTotal} ({agg.htControlRate.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>เสี่ยงหกล้ม / ซึมเศร้า</span>
                    <span className="font-mono tabular-nums">
                      {agg.fallRiskCount} / {agg.depressionRiskCount} คน
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>CM {unit.careManagers} คน · CG {unit.careGivers} คน</span>
                <span>{unit.villageRef || unit.subdistrict}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Edit Metric Modal */}
      {editingUnit && form && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 bg-white">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  บันทึกสถิติผู้สูงอายุ · {editingUnit.shortName}
                </h3>
                <p className="text-xs text-slate-500">
                  รอบเดือน {formatPeriodThai(selectedPeriod)} · {editingUnit.subdistrict}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUnit(null)}
                className="p-2 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-5">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C]">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <NumberInput label="ผู้สูงอายุ 60+ ทั้งหมด" value={form.totalElderly} onChange={(v) => updateField('totalElderly', v)} />
                <NumberInput label="คัดกรอง ADL แล้ว" value={form.adlScreened} onChange={(v) => updateField('adlScreened', v)} />
                <NumberInput label="ติดสังคม (12–20)" value={form.adlSocial} onChange={(v) => updateField('adlSocial', v)} />
                <NumberInput label="ติดบ้าน (5–11)" value={form.adlHome} onChange={(v) => updateField('adlHome', v)} />
                <NumberInput label="ติดเตียง (0–4)" value={form.adlBed} onChange={(v) => updateField('adlBed', v)} />
                <NumberInput label="เสี่ยงพลัดตกหกล้ม" value={form.fallRiskCount} onChange={(v) => updateField('fallRiskCount', v)} />
                <NumberInput label="ผู้ป่วยเบาหวาน (DM)" value={form.dmTotal} onChange={(v) => updateField('dmTotal', v)} />
                <NumberInput label="DM ควบคุมได้" value={form.dmControlled} onChange={(v) => updateField('dmControlled', v)} />
                <NumberInput label="เสี่ยงซึมเศร้า (2Q/9Q)" value={form.depressionRiskCount} onChange={(v) => updateField('depressionRiskCount', v)} />
                <NumberInput label="ผู้ป่วยความดัน (HT)" value={form.htTotal} onChange={(v) => updateField('htTotal', v)} />
                <NumberInput label="HT ควบคุมได้" value={form.htControlled} onChange={(v) => updateField('htControlled', v)} />
                <NumberInput label="เป้าหมาย LTC" value={form.ltcTarget} onChange={(v) => updateField('ltcTarget', v)} />
                <NumberInput label="มี Care Plan (LTC)" value={form.ltcCarePlan} onChange={(v) => updateField('ltcCarePlan', v)} />
              </div>

              <label className="flex items-start gap-2.5 text-sm text-slate-700 pt-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoAlertOptIn}
                  onChange={(e) => setAutoAlertOptIn(e.target.checked)}
                  className="mt-1 accent-[#0F766E]"
                />
                <span>
                  ตรวจสอบเกณฑ์ความเสี่ยงอัตโนมัติ (สร้างรายการแจ้งเตือนหากคัดกรอง ADL &lt; 85%, DM &lt; 40%, HT &lt; 50% หรือ LTC &lt; 85%)
                </span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingUnit(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  {submitting ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function NumberInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-slate-600 mb-1.5">{label}</span>
      <input
        type="number"
        min={0}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
      />
    </label>
  );
}
