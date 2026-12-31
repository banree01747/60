import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Link2,
  RefreshCw,
  Save,
} from 'lucide-react';
import type { HdcConfig, HdcTestFetchResult, UserProfile } from '../types';
import { formatPeriodThai } from '../types';
import { saveHdcConfig } from '../lib/dataService';

interface HdcCustomEndpointModuleProps {
  config: HdcConfig | null;
  selectedPeriod: string;
  currentUser: UserProfile;
  tokenConfigured: boolean;
  onTokenConfiguredChange: (configured: boolean) => void;
  onSaved: () => Promise<void>;
  onToast: (message: string, kind?: 'success' | 'error') => void;
  onSendFetchedToImport: (records: Record<string, unknown>[], periodKey: string) => void;
}

const PLACEHOLDERS = [
  '{province}',
  '{district}',
  '{period}',
  '{year}',
  '{month}',
  '{beYear}',
] as const;

function buildPreviewUrl(
  baseUrl: string,
  endpointPath: string,
  provinceCode: string,
  districtCode: string,
  periodKey: string,
): string {
  const cleanBase = baseUrl.trim();
  if (!cleanBase) return 'ยังไม่ได้ระบุ Base URL';
  const [yearStr, monthStr] = periodKey.split('-');
  const yearNum = Number(yearStr) || 2026;
  const tokens: Record<string, string> = {
    province: provinceCode || '19',
    district: districtCode || '1907',
    period: periodKey,
    year: yearStr || '2026',
    month: monthStr || '12',
    beYear: String(yearNum + 543),
  };
  const substituted = endpointPath
    .trim()
    .replace(/\{(province|district|period|year|month|beYear)\}/g, (_m, k: string) =>
      encodeURIComponent(tokens[k] ?? ''),
    );

  if (!substituted) return cleanBase.replace(/\/+$/, '');
  const baseNoSlash = cleanBase.replace(/\/+$/, '');
  if (substituted.startsWith('?')) return `${baseNoSlash}${substituted}`;
  if (substituted.startsWith('/')) return `${baseNoSlash}${substituted}`;
  return `${baseNoSlash}/${substituted}`;
}

export function HdcCustomEndpointModule({
  config,
  selectedPeriod,
  currentUser,
  tokenConfigured,
  onTokenConfiguredChange,
  onSaved,
  onToast,
  onSendFetchedToImport,
}: HdcCustomEndpointModuleProps) {
  const [mode, setMode] = useState<'simulation' | 'api_ready'>(config?.mode || 'simulation');
  const [baseUrl, setBaseUrl] = useState(config?.baseUrl || '');
  const [endpointPath, setEndpointPath] = useState(config?.endpointPath ?? '');
  const [httpMethod, setHttpMethod] = useState<'GET' | 'POST'>(config?.httpMethod || 'GET');
  const [authHeaderName, setAuthHeaderName] = useState(config?.authHeaderName || 'Authorization');
  const [responseDataPath, setResponseDataPath] = useState(config?.responseDataPath ?? 'data');
  const [timeoutSec, setTimeoutSec] = useState<number>(config?.timeoutSec ?? 6);
  const [provinceCode, setProvinceCode] = useState(config?.provinceCode || '19');
  const [districtCode, setDistrictCode] = useState(config?.districtCode || '1907');
  const [syncSchedule, setSyncSchedule] = useState<'manual' | 'daily' | 'monthly'>(
    config?.syncSchedule || 'monthly',
  );
  const [testPeriod, setTestPeriod] = useState(selectedPeriod);

  const [saving, setSaving] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [fetchingMonthly, setFetchingMonthly] = useState(false);
  const [connResult, setConnResult] = useState<{
    status: 'ok' | 'error' | 'unconfigured';
    message: string;
  } | null>(null);
  const [fetchResult, setFetchResult] = useState<HdcTestFetchResult | null>(null);
  const [previewTab, setPreviewTab] = useState<'table' | 'json'>('table');

  const isAdmin = currentUser.role === 'admin';

  useEffect(() => {
    setMode(config?.mode || 'simulation');
    setBaseUrl(config?.baseUrl || '');
    setEndpointPath(config?.endpointPath ?? '');
    setHttpMethod(config?.httpMethod || 'GET');
    setAuthHeaderName(config?.authHeaderName || 'Authorization');
    setResponseDataPath(config?.responseDataPath ?? 'data');
    setTimeoutSec(config?.timeoutSec ?? 6);
    setProvinceCode(config?.provinceCode || '19');
    setDistrictCode(config?.districtCode || '1907');
    setSyncSchedule(config?.syncSchedule || 'monthly');
  }, [config]);

  useEffect(() => {
    setTestPeriod(selectedPeriod);
  }, [selectedPeriod]);

  const resolvedPreviewUrl = useMemo(
    () => buildPreviewUrl(baseUrl, endpointPath, provinceCode, districtCode, testPeriod),
    [baseUrl, endpointPath, provinceCode, districtCode, testPeriod],
  );

  const sampleColumns = useMemo(() => {
    const records = fetchResult?.sampleRecords;
    if (!records || records.length === 0) return [];
    const keySet = new Set<string>();
    records.slice(0, 5).forEach((row) => {
      Object.keys(row).forEach((k) => {
        if (keySet.size < 8) keySet.add(k);
      });
    });
    return Array.from(keySet);
  }, [fetchResult]);

  function insertPlaceholder(token: string) {
    if (!isAdmin) return;
    setEndpointPath((prev) => `${prev}${token}`.slice(0, 240));
  }

  async function handleTestConnection() {
    setTestingConn(true);
    setConnResult(null);
    try {
      const res = await fetch('/api/hdc/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ baseUrl, provinceCode, districtCode }),
      });
      const data = await res.json();
      setConnResult({
        status: data.status || (data.ok ? 'ok' : 'error'),
        message: data.message || 'ตรวจสอบการเชื่อมต่อเสร็จสิ้น',
      });
      onTokenConfiguredChange(Boolean(data.tokenConfigured));
    } catch {
      setConnResult({
        status: 'error',
        message: 'ไม่สามารถเรียกบริการตรวจสอบการเชื่อมต่อฝั่งเซิร์ฟเวอร์ได้',
      });
    } finally {
      setTestingConn(false);
    }
  }

  async function handleTestFetchMonthly() {
    setFetchingMonthly(true);
    setFetchResult(null);
    try {
      const res = await fetch('/api/hdc/test-fetch-monthly', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          baseUrl: baseUrl.trim(),
          endpointPath: endpointPath.trim(),
          httpMethod,
          authHeaderName: authHeaderName.trim() || 'Authorization',
          responseDataPath: responseDataPath.trim(),
          timeoutSec: Math.min(15, Math.max(2, Math.round(timeoutSec))),
          provinceCode: provinceCode.trim(),
          districtCode: districtCode.trim(),
          periodKey: testPeriod,
        }),
      });
      const data = (await res.json()) as HdcTestFetchResult;
      setFetchResult(data);
      onTokenConfiguredChange(Boolean(data.tokenConfigured));
      if (data.ok) {
        onToast(
          `ทดสอบดึงข้อมูลรอบ ${formatPeriodThai(testPeriod)} สำเร็จ (${data.recordCount ?? 0} รายการ)`,
          'success',
        );
      } else if (data.status === 'error') {
        onToast(data.message || 'ทดสอบดึงข้อมูลไม่สำเร็จ', 'error');
      }
    } catch {
      setFetchResult({
        ok: false,
        status: 'error',
        tokenConfigured,
        message: 'ไม่สามารถเรียกบริการทดสอบดึงข้อมูลรายเดือนฝั่งเซิร์ฟเวอร์ได้',
      });
    } finally {
      setFetchingMonthly(false);
    }
  }

  async function handleSaveConfig(e: FormEvent) {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    try {
      const lastStatus = fetchResult?.status || connResult?.status || config?.lastSyncStatus || 'unconfigured';
      const lastMsg =
        fetchResult?.message ||
        connResult?.message ||
        config?.lastSyncMessage ||
        'บันทึกการตั้งค่า Custom Endpoint HDC สระบุรีแล้ว';

      await saveHdcConfig(
        {
          configId: 'default',
          mode,
          baseUrl: baseUrl.trim(),
          endpointPath: endpointPath.trim(),
          httpMethod,
          authHeaderName: authHeaderName.trim() || 'Authorization',
          responseDataPath: responseDataPath.trim(),
          timeoutSec: Math.min(15, Math.max(2, Math.round(timeoutSec))),
          provinceCode: provinceCode.trim(),
          districtCode: districtCode.trim(),
          syncSchedule,
          lastSyncStatus: lastStatus,
          lastSyncMessage: lastMsg,
          updatedBy: currentUser.uid,
        },
        Boolean(config),
      );
      await onSaved();
      onToast('บันทึกการตั้งค่า Custom Endpoint เรียบร้อยแล้ว', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Link2 className="w-4 h-4 text-[#0F766E]" />
            ตั้งค่าการเชื่อมต่อ HDC API แบบกำหนดเอง (Custom Endpoint)
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            กำหนดเส้นทาง API ภายนอกของจังหวัดสระบุรีหรือตัวกลาง (Proxy) ผ่าน <span className="font-mono">https://</span> พร้อมทดสอบดึงข้อมูลรายเดือนได้ทันที
          </p>
        </div>
        <div className="text-xs text-slate-500">
          {tokenConfigured ? (
            <span className="text-[#15803D] font-medium">พร้อมแนบ HDC_API_TOKEN ฝั่งเซิร์ฟเวอร์</span>
          ) : (
            <span>ยังไม่ได้ตั้งค่า HDC_API_TOKEN ใน Secrets (เรียกแบบไม่มี Token)</span>
          )}
        </div>
      </div>

      <form onSubmit={handleSaveConfig} className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <label className="block md:col-span-4">
            <span className="block text-xs font-medium text-slate-600 mb-1.5">โหมดแหล่งข้อมูล</span>
            <select
              disabled={!isAdmin}
              value={mode}
              onChange={(e) => setMode(e.target.value as 'simulation' | 'api_ready')}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white disabled:bg-slate-50 disabled:text-slate-500"
            >
              <option value="simulation">ชุดข้อมูลฐานเริ่มต้น / นำเข้าไฟล์ HDC</option>
              <option value="api_ready">โหมดเชื่อมต่อ HDC API แบบกำหนดเอง</option>
            </select>
          </label>

          <label className="block md:col-span-2">
            <span className="block text-xs font-medium text-slate-600 mb-1.5">HTTP Method</span>
            <select
              disabled={!isAdmin}
              value={httpMethod}
              onChange={(e) => setHttpMethod(e.target.value as 'GET' | 'POST')}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white disabled:bg-slate-50 disabled:text-slate-500"
            >
              <option value="GET">GET</option>
              <option value="POST">POST (JSON Body)</option>
            </select>
          </label>

          <label className="block md:col-span-2">
            <span className="block text-xs font-medium text-slate-600 mb-1.5">รหัสจังหวัด</span>
            <input
              type="text"
              disabled={!isAdmin}
              value={provinceCode}
              onChange={(e) => setProvinceCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg disabled:bg-slate-50 disabled:text-slate-500"
            />
          </label>

          <label className="block md:col-span-2">
            <span className="block text-xs font-medium text-slate-600 mb-1.5">รหัสอำเภอ</span>
            <input
              type="text"
              disabled={!isAdmin}
              value={districtCode}
              onChange={(e) => setDistrictCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg disabled:bg-slate-50 disabled:text-slate-500"
            />
          </label>

          <label className="block md:col-span-2">
            <span className="block text-xs font-medium text-slate-600 mb-1.5">Timeout (วินาที)</span>
            <input
              type="number"
              min={2}
              max={15}
              disabled={!isAdmin}
              value={timeoutSec}
              onChange={(e) => setTimeoutSec(Number(e.target.value) || 6)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg disabled:bg-slate-50 disabled:text-slate-500"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <label className="block md:col-span-6">
            <span className="block text-xs font-medium text-slate-600 mb-1.5">
              Base URL (รองรับเฉพาะ https://)
            </span>
            <input
              type="url"
              disabled={!isAdmin}
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://sri.hdc.moph.go.th/api/v1"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg disabled:bg-slate-50 disabled:text-slate-500"
            />
          </label>

          <div className="md:col-span-6">
            <label className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1.5">
                Custom Endpoint Path & Query (รองรับตัวแปรแทนค่า)
              </span>
              <input
                type="text"
                disabled={!isAdmin}
                value={endpointPath}
                onChange={(e) => setEndpointPath(e.target.value.slice(0, 240))}
                placeholder="/elderly/monthly?province={province}&district={district}&period={period}"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg disabled:bg-slate-50 disabled:text-slate-500"
              />
            </label>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500">
              <span>แทรกตัวแปร:</span>
              {PLACEHOLDERS.map((tok) => (
                <button
                  key={tok}
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => insertPlaceholder(tok)}
                  className="font-mono text-[#0F766E] hover:underline disabled:text-slate-400 disabled:no-underline cursor-pointer disabled:cursor-default"
                >
                  {tok}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <label className="block md:col-span-4">
            <span className="block text-xs font-medium text-slate-600 mb-1.5">
              ชื่อ Auth Header (Token เก็บใน Secrets ฝั่งเซิร์ฟเวอร์)
            </span>
            <input
              type="text"
              disabled={!isAdmin}
              value={authHeaderName}
              onChange={(e) => setAuthHeaderName(e.target.value.replace(/[^A-Za-z0-9-]/g, '').slice(0, 80))}
              placeholder="Authorization"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg disabled:bg-slate-50 disabled:text-slate-500"
            />
            <span className="block text-[11px] text-slate-500 mt-1">
              ใช้ <span className="font-mono">Authorization</span> จะส่งเป็น Bearer อัตโนมัติ หรือระบุเช่น <span className="font-mono">x-api-key</span>
            </span>
          </label>

          <label className="block md:col-span-4">
            <span className="block text-xs font-medium text-slate-600 mb-1.5">
              Response JSON Array Path (เว้นว่าง = ตรวจจับอัตโนมัติ)
            </span>
            <input
              type="text"
              disabled={!isAdmin}
              value={responseDataPath}
              onChange={(e) => setResponseDataPath(e.target.value.replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 80))}
              placeholder="data หรือ rows หรือ data.records"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg disabled:bg-slate-50 disabled:text-slate-500"
            />
          </label>

          <label className="block md:col-span-4">
            <span className="block text-xs font-medium text-slate-600 mb-1.5">ความถี่การดึงข้อมูล</span>
            <select
              disabled={!isAdmin}
              value={syncSchedule}
              onChange={(e) => setSyncSchedule(e.target.value as 'manual' | 'daily' | 'monthly')}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white disabled:bg-slate-50 disabled:text-slate-500"
            >
              <option value="monthly">รายเดือน (แนะนำตามรอบตัดยอด HDC)</option>
              <option value="daily">รายวัน</option>
              <option value="manual">สั่งซิงค์ด้วยตนเอง</option>
            </select>
          </label>
        </div>

        {/* Live monthly test controls */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-[11px] font-medium text-slate-500">
                ตัวอย่าง URL ที่จะเรียกจริง ({httpMethod})
              </div>
              <div className="font-mono text-xs text-slate-800 break-all">
                {resolvedPreviewUrl}
              </div>
              {httpMethod === 'POST' && (
                <div className="text-[11px] text-slate-500 font-mono">
                  Body: {'{'}"province":"{provinceCode}","district":"{districtCode}","period":"{testPeriod}","beYear":"{Number(testPeriod.slice(0, 4)) + 543}"{'}'}
                </div>
              )}
            </div>

            <label className="block shrink-0">
              <span className="block text-[11px] font-medium text-slate-600 mb-1">
                เดือนที่ใช้ทดสอบดึงข้อมูล
              </span>
              <input
                type="month"
                value={testPeriod}
                onChange={(e) => e.target.value && setTestPeriod(e.target.value)}
                className="px-3 py-1.5 text-sm font-mono border border-slate-200 rounded-lg bg-white"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleTestFetchMonthly}
              disabled={fetchingMonthly}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <FlaskConical className={`w-4 h-4 ${fetchingMonthly ? 'animate-pulse' : ''}`} />
              {fetchingMonthly
                ? 'กำลังทดสอบดึงข้อมูล...'
                : `ทดสอบการดึงข้อมูลรายเดือน (${formatPeriodThai(testPeriod)})`}
            </button>

            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testingConn}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${testingConn ? 'animate-spin' : ''}`} />
              {testingConn ? 'กำลังตรวจสอบ...' : 'ทดสอบการเชื่อมต่อ'}
            </button>

            {isAdmin && (
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <Save className="w-4 h-4" />
                {saving ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า'}
              </button>
            )}
          </div>
          {!isAdmin && (
            <p className="text-xs text-slate-500">
              สิทธิ์เจ้าหน้าที่สามารถกดทดสอบการดึงข้อมูลได้ แต่การแก้ไขและบันทึก Custom Endpoint สงวนสิทธิ์เฉพาะผู้ดูแลระบบ
            </p>
          )}
        </div>
      </form>

      {/* Basic connection probe feedback */}
      {(connResult || (!fetchResult && config?.lastSyncMessage)) && (
        <div
          className={`rounded-lg border px-4 py-3 text-xs leading-relaxed flex items-start gap-2 ${
            (connResult?.status || config?.lastSyncStatus) === 'ok'
              ? 'border-green-200 bg-green-50 text-[#15803D]'
              : (connResult?.status || config?.lastSyncStatus) === 'error'
                ? 'border-red-200 bg-red-50 text-[#B91C1C]'
                : 'border-slate-200 bg-slate-50 text-slate-700'
          }`}
        >
          {(connResult?.status || config?.lastSyncStatus) === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{connResult?.message || config?.lastSyncMessage}</span>
        </div>
      )}

      {/* Detailed monthly fetch diagnostic result */}
      {fetchResult && (
        <div className="rounded-xl border border-slate-200 overflow-hidden">
          <div
            className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-3 ${
              fetchResult.ok
                ? 'bg-green-50 border-green-200 text-[#15803D]'
                : fetchResult.status === 'error'
                  ? 'bg-red-50 border-red-200 text-[#B91C1C]'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            <div className="flex items-start gap-2 text-xs font-medium">
              {fetchResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{fetchResult.message}</span>
            </div>

            {fetchResult.ok && (fetchResult.sampleRecords?.length ?? 0) > 0 && (
              <button
                type="button"
                onClick={() =>
                  onSendFetchedToImport(fetchResult.sampleRecords || [], testPeriod)
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] cursor-pointer whitespace-nowrap"
              >
                ส่งเข้าตารางตัวอย่างเพื่อนำเข้า
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="px-4 py-3 bg-white space-y-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tabular-nums">
              {typeof fetchResult.httpStatus === 'number' && (
                <span>
                  HTTP: <strong className="font-mono text-slate-900">{fetchResult.httpStatus}</strong>
                </span>
              )}
              {typeof fetchResult.latencyMs === 'number' && (
                <span>
                  ความหน่วง: <strong className="font-mono text-slate-900">{fetchResult.latencyMs} ms</strong>
                </span>
              )}
              {fetchResult.contentType && (
                <span>
                  Content-Type: <strong className="font-mono text-slate-900">{fetchResult.contentType}</strong>
                </span>
              )}
              {fetchResult.detectedDataPath && (
                <span>
                  Data Path: <strong className="font-mono text-slate-900">{fetchResult.detectedDataPath}</strong>
                </span>
              )}
              {typeof fetchResult.recordCount === 'number' && (
                <span>
                  พบทั้งหมด: <strong className="font-mono text-slate-900">{fetchResult.recordCount}</strong> รายการ
                  {fetchResult.recordCount > (fetchResult.sampleRecords?.length ?? 0) && (
                    <span className="text-slate-500">
                      {' '}(แสดงตัวอย่าง {fetchResult.sampleRecords?.length ?? 0} รายการแรก)
                    </span>
                  )}
                </span>
              )}
            </div>

            {fetchResult.sampleRecords && fetchResult.sampleRecords.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-3 border-b border-slate-100 text-xs">
                  <button
                    type="button"
                    onClick={() => setPreviewTab('table')}
                    className={`pb-2 border-b-2 font-medium cursor-pointer ${
                      previewTab === 'table'
                        ? 'border-[#0F766E] text-[#0F766E]'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    มุมมองตารางตัวอย่าง
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTab('json')}
                    className={`pb-2 border-b-2 font-medium cursor-pointer ${
                      previewTab === 'json'
                        ? 'border-[#0F766E] text-[#0F766E]'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Raw JSON ตัวอย่าง
                  </button>
                </div>

                {previewTab === 'table' ? (
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 border-b border-slate-200">
                          {sampleColumns.map((col) => (
                            <th key={col} className="text-left font-mono font-medium px-3 py-2 whitespace-nowrap">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {fetchResult.sampleRecords.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            {sampleColumns.map((col) => {
                              const val = row[col];
                              return (
                                <td key={col} className="px-3 py-2 font-mono text-slate-800 whitespace-nowrap tabular-nums">
                                  {typeof val === 'object' && val !== null
                                    ? JSON.stringify(val)
                                    : String(val ?? '-')}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <pre className="p-3 bg-slate-900 text-slate-100 rounded-lg text-[11px] font-mono overflow-x-auto max-h-64 leading-relaxed">
                    {JSON.stringify(fetchResult.sampleRecords, null, 2)}
                  </pre>
                )}
              </div>
            )}

            {!fetchResult.ok && fetchResult.rawSnippet && (
              <div className="space-y-1">
                <div className="text-[11px] font-medium text-slate-500">ตัวอย่างข้อความตอบกลับจากปลายทาง</div>
                <pre className="p-3 bg-slate-900 text-slate-100 rounded-lg text-[11px] font-mono overflow-x-auto max-h-40 whitespace-pre-wrap break-all">
                  {fetchResult.rawSnippet}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
