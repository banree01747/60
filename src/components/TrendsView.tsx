import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import type { HealthUnit, MonthlyMetric } from '../types';
import {
  aggregateMetrics,
  formatPeriodShort,
  formatPeriodThai,
  formatSignedDelta,
  getPreviousPeriod,
} from '../types';

interface TrendsViewProps {
  units: HealthUnit[];
  metrics: MonthlyMetric[];
  selectedPeriod: string;
  selectedUnitId: string;
}

export function TrendsView({
  units,
  metrics,
  selectedPeriod,
  selectedUnitId,
}: TrendsViewProps) {
  const periods = Array.from(new Set(metrics.map((m) => m.periodKey))).sort();
  const prevPeriod = getPreviousPeriod(selectedPeriod, periods);
  const prevShort = prevPeriod ? formatPeriodShort(prevPeriod) : null;
  const curShort = formatPeriodShort(selectedPeriod);

  const curAgg = aggregateMetrics(
    metrics.filter(
      (m) => m.periodKey === selectedPeriod && (selectedUnitId === 'ALL' || m.unitId === selectedUnitId),
    ),
  );
  const prevAgg = aggregateMetrics(
    prevPeriod
      ? metrics.filter(
          (m) => m.periodKey === prevPeriod && (selectedUnitId === 'ALL' || m.unitId === selectedUnitId),
        )
      : [],
  );

  const monthlySeries = periods.map((pk) => {
    const pm = metrics.filter(
      (m) => m.periodKey === pk && (selectedUnitId === 'ALL' || m.unitId === selectedUnitId),
    );
    const a = aggregateMetrics(pm);
    return {
      period: formatPeriodShort(pk),
      adlScreenedRate: a.screenedRate,
      dmControlRate: a.dmControlRate,
      htControlRate: a.htControlRate,
      ltcCoverageRate: a.ltcCoverageRate,
      social: a.adlSocial,
      home: a.adlHome,
      bed: a.adlBed,
    };
  });

  const momComparisonData = [
    {
      metric: 'คัดกรอง ADL',
      เดือนก่อน: prevAgg.screenedRate,
      เดือนนี้: curAgg.screenedRate,
    },
    {
      metric: 'LTC Plan',
      เดือนก่อน: prevAgg.ltcCoverageRate,
      เดือนนี้: curAgg.ltcCoverageRate,
    },
    {
      metric: 'HT คุมได้',
      เดือนก่อน: prevAgg.htControlRate,
      เดือนนี้: curAgg.htControlRate,
    },
    {
      metric: 'DM คุมได้',
      เดือนก่อน: prevAgg.dmControlRate,
      เดือนนี้: curAgg.dmControlRate,
    },
  ];

  const riskByUnit = units.map((u) => {
    const um = metrics.find((m) => m.unitId === u.unitId && m.periodKey === selectedPeriod);
    return {
      name: u.shortName.replace('รพ.สต.', ''),
      เสี่ยงพลัดตกหกล้ม: um?.fallRiskCount ?? 0,
      เสี่ยงซึมเศร้า: um?.depressionRiskCount ?? 0,
      ติดเตียง: um?.adlBed ?? 0,
    };
  });

  const scopeLabel =
    selectedUnitId === 'ALL'
      ? 'ทั้งอำเภอดอนพุด (6 หน่วยบริการ)'
      : units.find((u) => u.unitId === selectedUnitId)?.name || selectedUnitId;

  const momCards = [
    { label: 'คัดกรอง ADL', cur: curAgg.screenedRate, prev: prevAgg.screenedRate, unit: '%' },
    { label: 'LTC Care Plan', cur: curAgg.ltcCoverageRate, prev: prevAgg.ltcCoverageRate, unit: '%' },
    { label: 'ความดันคุมได้ (HT)', cur: curAgg.htControlRate, prev: prevAgg.htControlRate, unit: '%' },
    { label: 'เบาหวานคุมได้ (DM)', cur: curAgg.dmControlRate, prev: prevAgg.dmControlRate, unit: '%' },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-slate-900">วิเคราะห์แนวโน้มสุขภาพผู้สูงอายุระยะยาว</h2>
        <p className="text-sm text-slate-500 mt-1">
          ขอบเขต: {scopeLabel} · เปรียบเทียบ {formatPeriodThai(selectedPeriod)}
          {prevPeriod ? ` เทียบกับ ${formatPeriodThai(prevPeriod)} (MoM)` : ''}
        </p>
      </div>

      {/* MoM Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {momCards.map((c) => {
          const delta = c.cur - c.prev;
          const isZero = Math.abs(delta) < 0.05;
          const isUp = delta > 0;
          return (
            <div key={c.label} className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">{c.label}</p>
              <div className="flex items-baseline justify-between gap-2 mt-1.5">
                <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                  {c.cur.toFixed(1)}%
                </span>
                {prevPeriod ? (
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-mono tabular-nums font-medium ${
                      isZero
                        ? 'text-slate-500'
                        : isUp
                          ? 'text-[#15803D]'
                          : 'text-[#B91C1C]'
                    }`}
                  >
                    {isZero ? (
                      <Minus className="w-3 h-3" />
                    ) : isUp ? (
                      <TrendingUp className="w-3 h-3" />
                    ) : (
                      <TrendingDown className="w-3 h-3" />
                    )}
                    {formatSignedDelta(delta, 1, ' จุด%')}
                  </span>
                ) : (
                  <span className="text-xs text-slate-400">-</span>
                )}
              </div>
              {prevPeriod && (
                <p className="text-xs text-slate-400 mt-1 font-mono tabular-nums">
                  {prevShort}: {c.prev.toFixed(1)}% -&gt; {curShort}: {c.cur.toFixed(1)}%
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* MoM Side-by-Side Bar + Screening Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900">
            เปรียบเทียบตัวชี้วัดหลัก เดือนนี้ vs เดือนก่อน
          </h3>
          <p className="text-xs text-slate-500 mt-1 mb-5">
            {prevShort ? `${prevShort} เทียบกับ ${curShort}` : 'ยังไม่มีข้อมูลเดือนก่อน'} · หน่วย: ร้อยละ (%)
          </p>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={momComparisonData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="metric" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '8px', borderColor: '#E2E8F0', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar dataKey="เดือนก่อน" name={prevShort || 'เดือนก่อน'} fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="เดือนนี้" name={curShort} fill="#0F766E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900">
            แนวโน้มคัดกรอง ADL และ Care Plan (LTC)
          </h3>
          <p className="text-xs text-slate-500 mt-1 mb-5">
            เส้นประคือเกณฑ์เป้าหมาย 85% · หน่วย: ร้อยละ (%)
          </p>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlySeries} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis domain={[60, 100]} unit="%" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '8px', borderColor: '#E2E8F0', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <ReferenceLine y={85} stroke="#94A3B8" strokeDasharray="4 4" label={{ value: 'เป้า 85%', position: 'insideTopRight', fontSize: 11, fill: '#64748B' }} />
                <Line type="monotone" dataKey="adlScreenedRate" name="คัดกรอง ADL (%)" stroke="#0F766E" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="ltcCoverageRate" name="LTC Care Plan (%)" stroke="#15803D" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900">
            อัตราควบคุมเบาหวาน (DM) และความดัน (HT)
          </h3>
          <p className="text-xs text-slate-500 mt-1 mb-5">
            เกณฑ์อ้างอิง: DM &gt;= 40% · HT &gt;= 50% · หน่วย: ร้อยละ (%)
          </p>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlySeries} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis domain={[20, 80]} unit="%" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '8px', borderColor: '#E2E8F0', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <ReferenceLine y={50} stroke="#93C5FD" strokeDasharray="4 4" />
                <ReferenceLine y={40} stroke="#FCD34D" strokeDasharray="4 4" />
                <Line type="monotone" dataKey="htControlRate" name="ความดันคุมได้ (%)" stroke="#1D4ED8" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="dmControlRate" name="เบาหวานคุมได้ (%)" stroke="#B45309" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900">
            กลุ่มเสี่ยงหกล้ม ซึมเศร้า และติดเตียง ราย รพ.สต.
          </h3>
          <p className="text-xs text-slate-500 mt-1 mb-5">
            รอบข้อมูล {formatPeriodThai(selectedPeriod)} · หน่วย: คน
          </p>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={riskByUnit} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '8px', borderColor: '#E2E8F0', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar dataKey="เสี่ยงพลัดตกหกล้ม" fill="#B45309" radius={[3, 3, 0, 0]} />
                <Bar dataKey="เสี่ยงซึมเศร้า" fill="#0F766E" radius={[3, 3, 0, 0]} />
                <Bar dataKey="ติดเตียง" fill="#B91C1C" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
