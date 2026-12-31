import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  ArrowRight,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Minus,
} from 'lucide-react';
import type {
  ActiveTab,
  HealthUnit,
  MonthlyMetric,
  RiskAlert,
} from '../types';
import {
  aggregateMetrics,
  formatPeriodShort,
  formatPeriodThai,
  formatSignedDelta,
  getPreviousPeriod,
} from '../types';

interface OverviewViewProps {
  units: HealthUnit[];
  metrics: MonthlyMetric[];
  alerts: RiskAlert[];
  selectedPeriod: string;
  selectedUnitId: string;
  onSelectUnit: (unitId: string) => void;
  onNavigate: (tab: ActiveTab) => void;
}

function DeltaLabel({
  value,
  decimals = 1,
  unit = '',
  prevShort,
  goodWhenPositive = true,
}: {
  value: number;
  decimals?: number;
  unit?: string;
  prevShort: string | null;
  goodWhenPositive?: boolean;
}) {
  if (!prevShort) {
    return <span className="text-xs text-slate-400">ไม่มีข้อมูลเดือนก่อน</span>;
  }
  const rounded = decimals > 0 ? Number(value.toFixed(decimals)) : Math.round(value);
  const isZero = rounded === 0;
  const isPositive = rounded > 0;
  const isGood = goodWhenPositive ? isPositive : !isPositive;

  const colorClass = isZero
    ? 'text-slate-500'
    : isGood
      ? 'text-[#15803D]'
      : 'text-[#B91C1C]';

  return (
    <span className={`inline-flex items-center gap-1 text-xs font-mono tabular-nums font-medium ${colorClass}`}>
      {isZero ? (
        <Minus className="w-3 h-3" />
      ) : isPositive ? (
        <TrendingUp className="w-3 h-3" />
      ) : (
        <TrendingDown className="w-3 h-3" />
      )}
      <span>{formatSignedDelta(value, decimals, unit)}</span>
      <span className="font-sans font-normal text-slate-400">เทียบ {prevShort}</span>
    </span>
  );
}

export function OverviewView({
  units,
  metrics,
  alerts,
  selectedPeriod,
  selectedUnitId,
  onSelectUnit,
  onNavigate,
}: OverviewViewProps) {
  const periods = Array.from(new Set(metrics.map((m) => m.periodKey))).sort();
  const prevPeriod = getPreviousPeriod(selectedPeriod, periods);
  const prevShort = prevPeriod ? formatPeriodShort(prevPeriod) : null;

  const scopeMetrics = metrics.filter(
    (m) => m.periodKey === selectedPeriod && (selectedUnitId === 'ALL' || m.unitId === selectedUnitId),
  );
  const agg = aggregateMetrics(scopeMetrics);

  const prevMetrics = prevPeriod
    ? metrics.filter(
        (m) => m.periodKey === prevPeriod && (selectedUnitId === 'ALL' || m.unitId === selectedUnitId),
      )
    : [];
  const prevAgg = aggregateMetrics(prevMetrics);

  const scopeAlerts = alerts.filter(
    (a) => selectedUnitId === 'ALL' || a.unitId === selectedUnitId,
  );
  const openCritical = scopeAlerts.filter((a) => a.status !== 'resolved' && a.severity === 'critical').length;
  const openWarning = scopeAlerts.filter((a) => a.status !== 'resolved' && a.severity === 'warning').length;

  const trendData = periods.map((pk) => {
    const pm = metrics.filter(
      (m) => m.periodKey === pk && (selectedUnitId === 'ALL' || m.unitId === selectedUnitId),
    );
    const a = aggregateMetrics(pm);
    return {
      period: formatPeriodShort(pk),
      screenedRate: a.screenedRate,
      dmControlRate: a.dmControlRate,
      htControlRate: a.htControlRate,
      social: a.adlSocial,
      home: a.adlHome,
      bed: a.adlBed,
    };
  });

  const unitRows = units.map((u) => {
    const um = metrics.find((m) => m.unitId === u.unitId && m.periodKey === selectedPeriod);
    const pm = prevPeriod
      ? metrics.find((m) => m.unitId === u.unitId && m.periodKey === prevPeriod)
      : undefined;
    const ua = aggregateMetrics(um ? [um] : []);
    const pa = aggregateMetrics(pm ? [pm] : []);
    const uAlerts = alerts.filter((a) => a.unitId === u.unitId && a.status !== 'resolved');
    return {
      unit: u,
      agg: ua,
      hasPrev: Boolean(pm),
      screenedDelta: pm ? ua.screenedRate - pa.screenedRate : 0,
      bedDelta: pm ? ua.adlBed - pa.adlBed : 0,
      openAlerts: uAlerts.length,
      criticalAlerts: uAlerts.filter((a) => a.severity === 'critical').length,
    };
  });

  const barData = unitRows.map((row) => ({
    name: row.unit.shortName.replace('รพ.สต.', ''),
    ติดสังคม: row.agg.adlSocial,
    ติดบ้าน: row.agg.adlHome,
    ติดเตียง: row.agg.adlBed,
  }));

  const recentCritical = scopeAlerts
    .filter((a) => a.status !== 'resolved')
    .sort((a, b) => (a.severity === 'critical' ? -1 : 1) - (b.severity === 'critical' ? -1 : 1))
    .slice(0, 4);

  return (
    <div className="space-y-6">
      {/* 4-column KPI Strip with MoM Delta */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">ผู้สูงอายุ 60 ปีขึ้นไป</p>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-semibold text-slate-900 font-mono tabular-nums tracking-tight">
              {agg.totalElderly.toLocaleString('th-TH')}
            </span>
            <span className="text-xs text-slate-500">คน</span>
          </div>
          <div className="mt-2">
            <DeltaLabel
              value={agg.totalElderly - prevAgg.totalElderly}
              decimals={0}
              unit=" คน"
              prevShort={prevShort}
              goodWhenPositive={true}
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            ติดเตียง {agg.adlBed} คน ({prevPeriod ? formatSignedDelta(agg.adlBed - prevAgg.adlBed, 0) : '-'})
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">ความครอบคลุมคัดกรอง ADL</p>
          <div className="flex items-baseline gap-2">
            <span
              className={`text-3xl font-semibold font-mono tabular-nums tracking-tight ${
                agg.screenedRate >= 85 ? 'text-[#15803D]' : 'text-[#B45309]'
              }`}
            >
              {agg.screenedRate.toFixed(1)}%
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {agg.adlScreened.toLocaleString('th-TH')} คน
            </span>
          </div>
          <div className="mt-2">
            <DeltaLabel
              value={agg.screenedRate - prevAgg.screenedRate}
              decimals={1}
              unit=" จุด%"
              prevShort={prevShort}
              goodWhenPositive={true}
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            เป้าหมาย &gt;= 85% · ติดสังคม {agg.adlSocial} · ติดบ้าน {agg.adlHome}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">ควบคุมโรคเรื้อรัง (DM / HT)</p>
          <div className="flex items-baseline gap-3">
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums tracking-tight">
              {agg.dmControlRate.toFixed(1)}%
            </span>
            <span className="text-slate-300">/</span>
            <span className="text-2xl font-semibold text-[#1D4ED8] font-mono tabular-nums tracking-tight">
              {agg.htControlRate.toFixed(1)}%
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <DeltaLabel
              value={agg.dmControlRate - prevAgg.dmControlRate}
              decimals={1}
              unit="% DM"
              prevShort={prevShort}
              goodWhenPositive={true}
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            HT เทียบเดือนก่อน{' '}
            {prevPeriod ? formatSignedDelta(agg.htControlRate - prevAgg.htControlRate, 1, ' จุด%') : '-'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">แผนดูแล LTC &amp; แจ้งเตือน</p>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-semibold text-[#0F766E] font-mono tabular-nums tracking-tight">
              {agg.ltcCoverageRate.toFixed(1)}%
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {agg.ltcCarePlan}/{agg.ltcTarget}
            </span>
          </div>
          <div className="mt-2">
            <DeltaLabel
              value={agg.ltcCoverageRate - prevAgg.ltcCoverageRate}
              decimals={1}
              unit=" จุด%"
              prevShort={prevShort}
              goodWhenPositive={true}
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            <span className="text-[#B91C1C] font-medium">วิกฤตค้าง {openCritical}</span>
            <span aria-hidden="true"> · </span>
            <span className="text-[#B45309] font-medium">เฝ้าระวัง {openWarning}</span>
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                แนวโน้มความครอบคลุมคัดกรอง ADL และควบคุมโรคเรื้อรัง
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                หน่วย: ร้อยละ (%) · ข้อมูลถึง {formatPeriodThai(selectedPeriod)}
                {prevShort ? ` · เปรียบเทียบ MoM กับ ${prevShort}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('trends')}
              className="text-xs font-medium text-[#0F766E] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              ดูวิเคราะห์เชิงลึก
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} unit="%" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Area
                  type="monotone"
                  dataKey="screenedRate"
                  name="คัดกรอง ADL (%)"
                  stroke="#0F766E"
                  fill="#CCFBF1"
                  fillOpacity={0.6}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="htControlRate"
                  name="HT คุมได้ (%)"
                  stroke="#1D4ED8"
                  fill="#DBEAFE"
                  fillOpacity={0.25}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="dmControlRate"
                  name="DM คุมได้ (%)"
                  stroke="#B45309"
                  fill="#FEF3C7"
                  fillOpacity={0.2}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <div className="mb-5">
            <h2 className="text-base font-semibold text-slate-900">
              โครงสร้างผู้สูงอายุตามเกณฑ์ ADL ราย รพ.สต.
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              ติดสังคม (12–20) · ติดบ้าน (5–11) · ติดเตียง (0–4) · รอบ {formatPeriodThai(selectedPeriod)}
            </p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar dataKey="ติดสังคม" stackId="a" fill="#15803D" />
                <Bar dataKey="ติดบ้าน" stackId="a" fill="#D97706" />
                <Bar dataKey="ติดเตียง" stackId="a" fill="#DC2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Split: Unit Comparison Table + Urgent Alerts Queue */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">ตารางเปรียบเทียบผลงานรายหน่วยบริการ</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                รอบ {formatPeriodThai(selectedPeriod)} · แสดงส่วนต่าง MoM เทียบ {prevShort || 'เดือนก่อน'} · คลิกแถวเพื่อกรองหน่วยบริการ
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('units')}
              className="text-xs font-medium text-[#0F766E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              จัดการข้อมูลรายหน่วย
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-xs border-b border-slate-200">
                  <th className="text-left font-medium px-5 py-3">หน่วยบริการ</th>
                  <th className="text-right font-medium px-3 py-3">60+ ปี</th>
                  <th className="text-right font-medium px-3 py-3">คัดกรอง (MoM)</th>
                  <th className="text-right font-medium px-3 py-3">สังคม/บ้าน/เตียง</th>
                  <th className="text-right font-medium px-3 py-3">DM/HT</th>
                  <th className="text-right font-medium px-5 py-3">เสี่ยงค้าง</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {unitRows.map(({ unit, agg: ua, hasPrev, screenedDelta, bedDelta, openAlerts, criticalAlerts }) => {
                  const isSelected = selectedUnitId === unit.unitId;
                  return (
                    <tr
                      key={unit.unitId}
                      onClick={() => onSelectUnit(isSelected ? 'ALL' : unit.unitId)}
                      className={`h-12 transition-colors cursor-pointer ${
                        isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-5 py-2.5">
                        <div className="font-medium text-slate-900">{unit.shortName}</div>
                        <div className="text-xs text-slate-500">
                          {unit.subdistrict} · HCode {unit.hcode}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                        {ua.totalElderly.toLocaleString('th-TH')}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        <div
                          className={
                            ua.screenedRate >= 85
                              ? 'text-[#15803D] font-medium'
                              : ua.screenedRate >= 80
                                ? 'text-[#B45309] font-medium'
                                : 'text-[#B91C1C] font-medium'
                          }
                        >
                          {ua.screenedRate.toFixed(1)}%
                        </div>
                        {hasPrev && (
                          <div
                            className={`text-[11px] ${
                              screenedDelta > 0
                                ? 'text-[#15803D]'
                                : screenedDelta < 0
                                  ? 'text-[#B91C1C]'
                                  : 'text-slate-400'
                            }`}
                          >
                            {formatSignedDelta(screenedDelta, 1, '%')}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700 text-xs">
                        <div>
                          {ua.adlSocial} / {ua.adlHome} / {ua.adlBed}
                        </div>
                        {hasPrev && bedDelta !== 0 && (
                          <div className={bedDelta > 0 ? 'text-[#B91C1C] text-[11px]' : 'text-[#15803D] text-[11px]'}>
                            เตียง {formatSignedDelta(bedDelta, 0)}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600 text-xs">
                        {ua.dmControlRate.toFixed(0)}% / {ua.htControlRate.toFixed(0)}%
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono tabular-nums">
                        {openAlerts > 0 ? (
                          <span className={criticalAlerts > 0 ? 'text-[#B91C1C] font-medium' : 'text-[#B45309] font-medium'}>
                            {openAlerts} ({criticalAlerts > 0 ? 'วิกฤต' : 'เฝ้าระวัง'})
                          </span>
                        ) : (
                          <span className="text-[#15803D]">ปกติ</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">กลุ่มเสี่ยงที่ต้องเร่งติดตาม</h2>
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              className="text-xs font-medium text-[#0F766E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              ดูทั้งหมด
            </button>
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {recentCritical.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                ไม่มีรายการแจ้งเตือนค้างในขอบเขตที่เลือก
              </div>
            ) : (
              recentCritical.map((a) => {
                const unitName = units.find((u) => u.unitId === a.unitId)?.shortName || a.unitId;
                return (
                  <button
                    key={a.alertId}
                    type="button"
                    onClick={() => onNavigate('alerts')}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 text-xs mb-1">
                      <AlertTriangle
                        className={`w-3.5 h-3.5 shrink-0 ${
                          a.severity === 'critical' ? 'text-[#B91C1C]' : 'text-[#B45309]'
                        }`}
                      />
                      <span
                        className={`font-medium ${
                          a.severity === 'critical' ? 'text-[#B91C1C]' : 'text-[#B45309]'
                        }`}
                      >
                        {a.severity === 'critical' ? 'เร่งด่วน/วิกฤต' : 'เฝ้าระวัง'}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-mono text-slate-500">{a.caseCode}</span>
                    </div>
                    <p className="text-sm font-medium text-slate-900 leading-snug">{a.title}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      {unitName} · {a.village}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
