import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Server,
  Upload,
  Download,
  ShieldAlert,
  Loader2,
  AlertTriangle,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  AnomalyCheckResult,
  HdcConfig,
  HdcSchemaField,
  HealthUnit,
  MonthlyMetric,
  UserProfile,
} from '../types';
import { formatPeriodThai, getPreviousPeriod } from '../types';
import {
  createRiskAlert,
  saveBatchMonthlyMetrics,
} from '../lib/dataService';
import {
  buildRowsFromInspected,
  downloadHdcTemplateCsv,
  HDC_MAPPABLE_FIELDS,
  inspectHdcFileContent,
  type HdcFieldMapping,
  type HdcMappableFieldKey,
  type InspectedHdcFile,
} from '../lib/hdcImport';
import { evaluateMetricRisks } from '../data/donphutSeed';
import { HdcCustomEndpointModule } from './HdcCustomEndpointModule';

interface HdcIntegrationViewProps {
  config: HdcConfig | null;
  units: HealthUnit[];
  metrics: MonthlyMetric[];
  selectedPeriod: string;
  currentUser: UserProfile;
  onDataChanged: () => Promise<void>;
  onToast: (message: string, kind?: 'success' | 'error') => void;
}

export function HdcIntegrationView({
  config,
  units,
  metrics,
  selectedPeriod,
  currentUser,
  onDataChanged,
  onToast,
}: HdcIntegrationViewProps) {
  const [schemaFields, setSchemaFields] = useState<HdcSchemaField[]>([]);
  const [tokenConfigured, setTokenConfigured] = useState(false);

  // HDC CSV / JSON Import State
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const importSectionRef = useRef<HTMLDivElement | null>(null);
  const [importFileName, setImportFileName] = useState<string>('');
  const [importPeriodFallback, setImportPeriodFallback] = useState<string>(selectedPeriod);
  const [inspectedFile, setInspectedFile] = useState<InspectedHdcFile | null>(null);
  const [fieldMapping, setFieldMapping] = useState<HdcFieldMapping>({});
  const [showMapper, setShowMapper] = useState(false);
  const [skipUnknownUnits, setSkipUnknownUnits] = useState(false);
  const [aggregateByUnitPeriod, setAggregateByUnitPeriod] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [autoAlertOnImport, setAutoAlertOnImport] = useState(true);
  const [importing, setImporting] = useState(false);
  const [checkingAnomaly, setCheckingAnomaly] = useState(false);
  const [anomalyResult, setAnomalyResult] = useState<AnomalyCheckResult | null>(null);

  const canImport = currentUser.role === 'admin' || currentUser.role === 'staff';

  useEffect(() => {
    if (!inspectedFile) {
      setImportPeriodFallback(selectedPeriod);
    }
  }, [selectedPeriod, inspectedFile]);

  const buildResult = useMemo(() => {
    if (!inspectedFile) {
      return {
        rows: [],
        skippedUnknownCount: 0,
        aggregatedFromCount: 0,
        unknownCodesSample: [] as string[],
      };
    }
    return buildRowsFromInspected(
      inspectedFile.rawRecords,
      units,
      importPeriodFallback,
      fieldMapping,
      { skipUnknownUnits, aggregateByUnitPeriod },
    );
  }, [inspectedFile, units, importPeriodFallback, fieldMapping, skipUnknownUnits, aggregateByUnitPeriod]);

  const parsedRows = buildResult.rows;
  const validRows = parsedRows.filter((r) => r.errors.length === 0 && r.unit);
  const invalidRows = parsedRows.filter((r) => r.errors.length > 0 || !r.unit);
  const visibleRows = parsedRows.slice(0, 50);

  useEffect(() => {
    fetch('/api/hdc/schema-mapping')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.fields)) {
          setSchemaFields(data.fields);
        }
        setTokenConfigured(Boolean(data.tokenConfigured));
      })
      .catch((err) => {
        console.error('Failed to load HDC schema mapping:', err);
      });
  }, []);

  function clearImportedFile() {
    setInspectedFile(null);
    setFieldMapping({});
    setShowMapper(false);
    setSkipUnknownUnits(false);
    setAggregateByUnitPeriod(false);
    setImportFileName('');
    setAnomalyResult(null);
    setImportError(null);
  }

  function handleMappingChange(field: HdcMappableFieldKey, keyName: string) {
    setAnomalyResult(null);
    setFieldMapping((prev) => ({
      ...prev,
      [field]: keyName || undefined,
    }));
  }

  function applyInspected(inspected: InspectedHdcFile, labelName: string, fallbackPeriod: string) {
    setImportFileName(labelName);
    setImportPeriodFallback(fallbackPeriod);
    setInspectedFile(inspected);
    setFieldMapping(inspected.suggestedMapping);
    setSkipUnknownUnits(false);
    setAggregateByUnitPeriod(false);
    if (inspected.totalRawCount === 0) {
      setImportError('ไม่พบแถวข้อมูลในไฟล์ กรุณาตรวจสอบหัวตารางตามแม่แบบ HDC');
      setShowMapper(false);
      return;
    }
    if (inspected.hasMissingHcodeKey) {
      setShowMapper(true);
    } else {
      setShowMapper(false);
    }
  }

  async function handleFileSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setAnomalyResult(null);
    try {
      const text = await file.text();
      const inspected = inspectHdcFileContent(text, file.name);
      applyInspected(inspected, file.name, selectedPeriod);
    } catch {
      setImportError('ไม่สามารถอ่านไฟล์ได้ กรุณาใช้ไฟล์ .csv หรือ .json ตามโครงสร้าง HDC');
      setInspectedFile(null);
      setFieldMapping({});
    }
    e.target.value = '';
  }

  function handleSendFetchedToImport(records: Record<string, unknown>[], periodKey: string) {
    setImportError(null);
    setAnomalyResult(null);
    try {
      const inspected = inspectHdcFileContent(JSON.stringify(records), 'hdc_api_fetch.json');
      if (inspected.totalRawCount === 0) {
        setImportError('ไม่พบแถวข้อมูลที่แปลงเข้าสู่โครงสร้างแดชบอร์ดได้ กรุณาตรวจสอบชื่อฟิลด์จาก API');
        setInspectedFile(null);
        return;
      }
      applyInspected(inspected, `API HDC (${periodKey})`, periodKey);
      const preview = buildRowsFromInspected(
        inspected.rawRecords,
        units,
        periodKey,
        inspected.suggestedMapping,
      ).rows;
      const okCount = preview.filter((r) => r.errors.length === 0 && r.unit).length;
      onToast(
        `ส่งข้อมูลจาก API เข้าตารางตรวจสอบแล้ว ${preview.length} แถว (ผ่านเกณฑ์ ${okCount} แถว)`,
        'success',
      );
      importSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch {
      setImportError('ไม่สามารถแปลงผลลัพธ์ JSON จาก API ให้ตรงกับโครงสร้าง HDC ของระบบได้');
      setInspectedFile(null);
    }
  }

  async function handleAnomalyCheckImport() {
    if (validRows.length === 0) return;
    setCheckingAnomaly(true);
    setImportError(null);
    const periods = Array.from(new Set(metrics.map((m) => m.periodKey))).sort();
    const targetPeriod = validRows[0].periodKey;
    const prevPeriod = getPreviousPeriod(targetPeriod, [...periods, targetPeriod]);

    try {
      const currentUnits = validRows.map((r) => ({
        name: r.unit!.shortName,
        hcode: r.unit!.hcode,
        totalElderly: r.totalElderly,
        adlScreened: r.adlScreened,
        adlSocial: r.adlSocial,
        adlHome: r.adlHome,
        adlBed: r.adlBed,
        dmTotal: r.dmTotal,
        dmControlled: r.dmControlled,
        htTotal: r.htTotal,
        htControlled: r.htControlled,
        ltcTarget: r.ltcTarget,
        ltcCarePlan: r.ltcCarePlan,
        fallRiskCount: r.fallRiskCount,
        depressionRiskCount: r.depressionRiskCount,
      }));
      const previousUnits = prevPeriod
        ? validRows
            .map((r) => {
              const pm = metrics.find(
                (m) => m.unitId === r.unit!.unitId && m.periodKey === prevPeriod,
              );
              if (!pm) return null;
              return {
                name: r.unit!.shortName,
                hcode: r.unit!.hcode,
                totalElderly: pm.totalElderly,
                adlScreened: pm.adlScreened,
                adlSocial: pm.adlSocial,
                adlHome: pm.adlHome,
                adlBed: pm.adlBed,
                dmTotal: pm.dmTotal,
                dmControlled: pm.dmControlled,
                htTotal: pm.htTotal,
                htControlled: pm.htControlled,
                ltcTarget: pm.ltcTarget,
                ltcCarePlan: pm.ltcCarePlan,
              };
            })
            .filter((x): x is NonNullable<typeof x> => x !== null)
        : [];

      const res = await fetch('/api/ai/anomaly-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contextLabel: 'ตรวจสอบความถูกต้องของชุดข้อมูล HDC ก่อนนำเข้าฐานข้อมูล',
          periodLabel: formatPeriodThai(targetPeriod),
          previousPeriodLabel: prevPeriod ? formatPeriodThai(prevPeriod) : null,
          currentUnits,
          previousUnits,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ตรวจสอบไม่สำเร็จ');
      setAnomalyResult(data as AnomalyCheckResult);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'ไม่สามารถตรวจสอบด้วย AI ได้');
    } finally {
      setCheckingAnomaly(false);
    }
  }

  async function handleConfirmImport() {
    if (validRows.length === 0 || !canImport) return;
    setImporting(true);
    setImportError(null);
    try {
      const batchItems = validRows.map((r) => ({
        metricId: `${r.unit!.unitId}_${r.periodKey}`,
        unitId: r.unit!.unitId,
        fiscalYear: r.fiscalYear,
        month: r.month,
        periodKey: r.periodKey,
        totalElderly: r.totalElderly,
        adlScreened: r.adlScreened,
        adlSocial: r.adlSocial,
        adlHome: r.adlHome,
        adlBed: r.adlBed,
        dmTotal: r.dmTotal,
        dmControlled: r.dmControlled,
        htTotal: r.htTotal,
        htControlled: r.htControlled,
        ltcTarget: r.ltcTarget,
        ltcCarePlan: r.ltcCarePlan,
        fallRiskCount: r.fallRiskCount,
        depressionRiskCount: r.depressionRiskCount,
        source: 'hdc_api' as const,
        updatedBy: currentUser.uid,
      }));
      await saveBatchMonthlyMetrics(batchItems);

      let autoAlertCount = 0;
      if (autoAlertOnImport) {
        for (const r of validRows) {
          const triggered = evaluateMetricRisks(r);
          for (const t of triggered) {
            await createRiskAlert({
              alertId: `ALT-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
              caseCode: `${r.unit!.unitId.replace('-', '')}-HDC-${Date.now().toString().slice(-4)}`,
              unitId: r.unit!.unitId,
              village: r.unit!.villageRef || r.unit!.subdistrict,
              ageGroup: '70-79',
              category: t.category,
              severity: t.severity,
              title: `${r.unit!.shortName}: ${t.title}`,
              summary: `${t.summary} (จากไฟล์นำเข้าโครงสร้าง HDC รอบ ${formatPeriodThai(r.periodKey)})`,
              status: 'open',
              assignedTo: `หัวหน้า ${r.unit!.shortName}`,
              createdBy: currentUser.uid,
            });
            autoAlertCount += 1;
          }
        }
      }

      await onDataChanged();
      clearImportedFile();
      onToast(
        autoAlertCount > 0
          ? `นำเข้าข้อมูลโครงสร้าง HDC สำเร็จ ${batchItems.length} หน่วย และสร้างแจ้งเตือน ${autoAlertCount} รายการ`
          : `นำเข้าข้อมูลโครงสร้าง HDC สำเร็จ ${batchItems.length} หน่วย`,
        'success',
      );
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'นำเข้าข้อมูลไม่สำเร็จ');
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              นำเข้าและเชื่อมต่อข้อมูลตามโครงสร้าง HDC สระบุรี
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              จังหวัดสระบุรี (รหัส <span className="font-mono">19</span>) · อำเภอดอนพุด (รหัส{' '}
              <span className="font-mono">1907</span>) · นำเข้าไฟล์ CSV/JSON ตามฟิลด์ HDC ได้ทันที และพร้อมต่อ API จริงในอนาคต
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Server className="w-4 h-4 text-slate-400" />
            <span className={tokenConfigured ? 'text-[#15803D] font-medium' : 'text-slate-600'}>
              {tokenConfigured
                ? 'พบโทเค็นฝั่งเซิร์ฟเวอร์แล้ว'
                : 'ยังไม่ได้ตั้งค่า HDC_API_TOKEN ฝั่งเซิร์ฟเวอร์'}
            </span>
          </div>
        </div>
      </div>

      {/* Custom Endpoint Module & Monthly Fetch Test */}
      <HdcCustomEndpointModule
        config={config}
        selectedPeriod={selectedPeriod}
        currentUser={currentUser}
        tokenConfigured={tokenConfigured}
        onTokenConfiguredChange={setTokenConfigured}
        onSaved={onDataChanged}
        onToast={onToast}
        onSendFetchedToImport={handleSendFetchedToImport}
      />

      {/* HDC CSV / JSON Import Section */}
      <div
        ref={importSectionRef}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 scroll-mt-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              นำเข้าชุดข้อมูล HDC (CSV / JSON)
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              จับคู่อัตโนมัติด้วยรหัสหน่วยบริการ (<span className="font-mono">hcode</span> / <span className="font-mono">unit_id</span>) และรอบเดือน (<span className="font-mono">YYYY-MM</span> รองรับทั้ง พ.ศ. และ ค.ศ.)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadHdcTemplateCsv(units, metrics, selectedPeriod)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              ดาวน์โหลดแม่แบบ CSV ({formatPeriodThai(selectedPeriod)})
            </button>
            {canImport && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.json,text/csv,application/json"
                  onChange={handleFileSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  เลือกไฟล์ HDC (.csv / .json)
                </button>
              </>
            )}
          </div>
        </div>

        {importError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-[#B91C1C]">
            {importError}
          </div>
        )}

        {inspectedFile && inspectedFile.totalRawCount > 0 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="text-slate-600">
                ไฟล์: <span className="font-mono font-medium text-slate-900">{importFileName}</span>
                {' · '}
                <span className="font-mono text-slate-500">
                  {inspectedFile.format.toUpperCase()} ({inspectedFile.detectedPath})
                </span>
                {' · '}
                <span className="text-[#15803D] font-medium">ผ่าน {validRows.length} แถว</span>
                {invalidRows.length > 0 && (
                  <>
                    {' · '}
                    <span className="text-[#B91C1C] font-medium">ไม่ผ่าน {invalidRows.length} แถว</span>
                  </>
                )}
                {buildResult.skippedUnknownCount > 0 && (
                  <>
                    {' · '}
                    <span className="text-slate-500">ข้ามต่างพื้นที่ {buildResult.skippedUnknownCount} แถว</span>
                  </>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowMapper((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-lg cursor-pointer whitespace-nowrap ${
                    showMapper
                      ? 'border-[#0F766E] text-[#0F766E] bg-teal-50'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  จับคู่ฟิลด์เอง ({inspectedFile.availableKeys.length} คอลัมน์)
                </button>
                <button
                  type="button"
                  onClick={handleAnomalyCheckImport}
                  disabled={checkingAnomaly || validRows.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {checkingAnomaly ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ShieldAlert className="w-3.5 h-3.5 text-[#B45309]" />
                  )}
                  AI ตรวจความผิดปกติก่อนนำเข้า
                </button>
                <button
                  type="button"
                  onClick={clearImportedFile}
                  className="px-3 py-1.5 text-xs text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  ล้างตัวอย่าง
                </button>
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  disabled={importing || validRows.length === 0}
                  className="px-4 py-1.5 text-xs font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {importing ? 'กำลังนำเข้า...' : `ยืนยันนำเข้า ${validRows.length} แถว`}
                </button>
              </div>
            </div>

            {invalidRows.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-slate-800 space-y-1.5">
                <div className="flex items-start gap-2 font-medium text-[#B45309]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    {!fieldMapping.hcode
                      ? 'ระบบไม่พบฟิลด์รหัสหน่วยบริการ (hcode / hospcode / unit_id) ในไฟล์นี้โดยอัตโนมัติ กรุณากดจับคู่ฟิลด์ด้านล่างให้ตรงกับโครงสร้างไฟล์'
                      : `พบ ${invalidRows.length} แถวที่ยังไม่ผ่านเกณฑ์ตรวจสอบ — กรุณาตรวจสอบรหัสหน่วยบริการหรือการจับคู่ฟิลด์`}
                  </span>
                </div>
                <div className="pl-6 text-[11px] text-slate-600 space-y-1">
                  <div>
                    คอลัมน์/ฟิลด์ที่พบในไฟล์จริง:{' '}
                    <span className="font-mono text-slate-800">
                      {inspectedFile.availableKeys.slice(0, 16).join(', ') || '(ไม่พบคีย์)'}
                      {inspectedFile.availableKeys.length > 16 ? ` และอีก ${inspectedFile.availableKeys.length - 16} คอลัมน์` : ''}
                    </span>
                  </div>
                  <div>
                    รหัสหน่วยบริการที่รองรับในเครือข่าย คปสอ.ดอนพุด:{' '}
                    <span className="font-mono text-slate-800">
                      {units.map((u) => `${u.hcode} (${u.shortName})`).join(' · ')}
                    </span>
                  </div>
                  {buildResult.unknownCodesSample.length > 0 && (
                    <div>
                      ตัวอย่างรหัสที่ไม่ตรงจากไฟล์:{' '}
                      <span className="font-mono text-[#B91C1C]">
                        {buildResult.unknownCodesSample.join(', ')}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {showMapper && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-semibold text-slate-900">
                      จับคู่ฟิลด์จากไฟล์เข้าสู่แดชบอร์ด คปสอ.ดอนพุด
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      เลือกชื่อคีย์จากไฟล์ <span className="font-mono">{importFileName}</span> ให้ตรงกับตัวชี้วัดแต่ละช่อง ระบบจะคำนวณตรวจสอบใหม่ทันที
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {HDC_MAPPABLE_FIELDS.map((meta) => (
                    <label key={meta.key} className="block">
                      <span className="block text-[11px] font-medium text-slate-700 mb-1">
                        {meta.label}
                        {meta.required && <span className="text-[#B91C1C]"> *</span>}
                      </span>
                      <select
                        value={fieldMapping[meta.key] || ''}
                        onChange={(e) => handleMappingChange(meta.key, e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                      >
                        <option value="">-- จับคู่อัตโนมัติ / ไม่ระบุ --</option>
                        {inspectedFile.availableKeys.map((k) => (
                          <option key={k} value={k}>
                            {k}
                            {inspectedFile.sampleValues[k] !== undefined
                              ? ` (เช่น ${inspectedFile.sampleValues[k]})`
                              : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-700">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipUnknownUnits}
                  onChange={(e) => setSkipUnknownUnits(e.target.checked)}
                  className="accent-[#0F766E]"
                />
                ข้ามแถวที่รหัสหน่วยบริการอยู่นอกเครือข่าย คปสอ.ดอนพุด (สำหรับไฟล์รวมระดับจังหวัด/ประเทศ)
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={aggregateByUnitPeriod}
                  onChange={(e) => setAggregateByUnitPeriod(e.target.checked)}
                  className="accent-[#0F766E]"
                />
                รวมยอด (Sum) แถวที่รหัสหน่วยบริการและเดือนซ้ำกัน
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoAlertOnImport}
                  onChange={(e) => setAutoAlertOnImport(e.target.checked)}
                  className="accent-[#0F766E]"
                />
                สร้างแจ้งเตือนอัตโนมัติเมื่อต่ำกว่าเกณฑ์ (ADL &lt; 85%, DM &lt; 40%, HT &lt; 50%, LTC &lt; 85%)
              </label>
            </div>

            {anomalyResult && (
              <div
                className={`rounded-lg border p-4 text-xs ${
                  anomalyResult.overallStatus === 'clean'
                    ? 'border-green-200 bg-green-50 text-[#15803D]'
                    : anomalyResult.overallStatus === 'critical'
                      ? 'border-red-200 bg-red-50 text-[#B91C1C]'
                      : 'border-amber-200 bg-amber-50 text-[#B45309]'
                }`}
              >
                <p className="font-semibold mb-1">{anomalyResult.summary}</p>
                {anomalyResult.findings.map((f, i) => (
                  <p key={i} className="text-slate-700 mt-1">
                    · {f.unitName} ({f.field}): {f.message}
                  </p>
                ))}
              </div>
            )}

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <th className="text-left font-medium px-3 py-2">แถว / หน่วยบริการ</th>
                    <th className="text-left font-medium px-3 py-2">เดือน</th>
                    <th className="text-right font-medium px-3 py-2">60+ ปี</th>
                    <th className="text-right font-medium px-3 py-2">คัดกรอง</th>
                    <th className="text-right font-medium px-3 py-2">สังคม/บ้าน/เตียง</th>
                    <th className="text-right font-medium px-3 py-2">DM/HT</th>
                    <th className="text-left font-medium px-3 py-2">สถานะการตรวจ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleRows.map((r) => (
                    <tr key={`${r.rowIndex}-${r.rawCode}-${r.periodKey}`} className={r.errors.length > 0 ? 'bg-red-50/40' : ''}>
                      <td className="px-3 py-2">
                        <div className="font-medium text-slate-900">
                          {r.unit ? r.unit.shortName : r.rawCode || '-'}
                        </div>
                        <div className="font-mono text-slate-500">HCode: {r.rawCode}</div>
                      </td>
                      <td className="px-3 py-2 font-mono">{r.periodKey}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{r.totalElderly}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{r.adlScreened}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {r.adlSocial}/{r.adlHome}/{r.adlBed}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {r.dmControlled}/{r.dmTotal} · {r.htControlled}/{r.htTotal}
                      </td>
                      <td className="px-3 py-2">
                        {r.errors.length === 0 ? (
                          <span className="text-[#15803D] font-medium">พร้อมนำเข้า</span>
                        ) : (
                          <span className="text-[#B91C1C]">{r.errors.join(', ')}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {parsedRows.length > 50 && (
                <div className="px-3 py-2 text-[11px] text-slate-500 bg-slate-50 border-t border-slate-200">
                  แสดง 50 แถวแรกจากทั้งหมด {parsedRows.length} แถว เพื่อความลื่นไหลของหน้าจอ
                </div>
              )}
              {parsedRows.length === 0 && buildResult.skippedUnknownCount > 0 && (
                <div className="px-3 py-6 text-center text-xs text-slate-500">
                  ไม่มีแถวที่ตรงกับรหัสหน่วยบริการของ คปสอ.ดอนพุด (ถูกข้ามไป {buildResult.skippedUnknownCount} แถว) — ลองตรวจสอบการจับคู่ฟิลด์รหัสหน่วยบริการด้านบน
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">
            ตารางจับคู่ตัวชี้วัดมาตรฐาน HDC สระบุรี (Schema Mapping)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            แสดงการแปลงฟิลด์ข้อมูลจาก 43 แฟ้ม / HDC เข้าสู่โครงสร้างแดชบอร์ด คปสอ.ดอนพุด
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-xs border-b border-slate-200">
                <th className="text-left font-medium px-5 py-3">ตาราง / ฟิลด์ HDC</th>
                <th className="text-left font-medium px-4 py-3">ฟิลด์ในแดชบอร์ด</th>
                <th className="text-left font-medium px-5 py-3">คำอธิบาย / มาตรฐานอ้างอิง</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {schemaFields.map((f) => (
                <tr key={`${f.hdcTable}-${f.hdcField}`} className="hover:bg-slate-50">
                  <td className="px-5 py-3 align-top">
                    <div className="font-mono text-xs text-slate-900">{f.hdcTable}</div>
                    <div className="font-mono text-xs text-slate-500">{f.hdcField}</div>
                  </td>
                  <td className="px-4 py-3 align-top font-mono text-xs text-[#0F766E]">
                    {f.appField}
                  </td>
                  <td className="px-5 py-3 align-top">
                    <div className="text-xs text-slate-800">{f.description}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{f.standardRef}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
