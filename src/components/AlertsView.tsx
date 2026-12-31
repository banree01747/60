import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Plus,
  Search,
  X,
  Printer,
  Download,
} from 'lucide-react';
import type {
  AgeGroup,
  AlertCategory,
  AlertSeverity,
  AlertStatus,
  HealthUnit,
  RiskAlert,
  UserProfile,
} from '../types';
import {
  ALERT_CATEGORY_LABELS,
  ALERT_SEVERITY_LABELS,
  ALERT_STATUS_LABELS,
} from '../types';
import { createRiskAlert, updateRiskAlertStatus } from '../lib/dataService';
import { downloadAlertsCsv } from '../lib/hdcImport';

interface AlertsViewProps {
  units: HealthUnit[];
  alerts: RiskAlert[];
  selectedUnitId: string;
  currentUser: UserProfile;
  onDataChanged: () => Promise<void>;
  onToast: (message: string, kind?: 'success' | 'error') => void;
}

export function AlertsView({
  units,
  alerts,
  selectedUnitId,
  currentUser,
  onDataChanged,
  onToast,
}: AlertsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | AlertStatus>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | AlertSeverity>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AlertCategory>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showWorksheet, setShowWorksheet] = useState(false);

  const [selectedAlert, setSelectedAlert] = useState<RiskAlert | null>(null);
  const [nextStatus, setNextStatus] = useState<AlertStatus>('in_progress');
  const [assignedTo, setAssignedTo] = useState('');
  const [resolutionNote, setResolutionNote] = useState('');
  const [saving, setSaving] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [newCaseCode, setNewCaseCode] = useState('');
  const [newUnitId, setNewUnitId] = useState(units[0]?.unitId || 'DP-01');
  const [newVillage, setNewVillage] = useState('');
  const [newAgeGroup, setNewAgeGroup] = useState<AgeGroup>('70-79');
  const [newCategory, setNewCategory] = useState<AlertCategory>('adl_drop');
  const [newSeverity, setNewSeverity] = useState<AlertSeverity>('warning');
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const canManage = currentUser.role === 'admin' || currentUser.role === 'staff';

  const filtered = alerts.filter((a) => {
    if (selectedUnitId !== 'ALL' && a.unitId !== selectedUnitId) return false;
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    if (severityFilter !== 'all' && a.severity !== severityFilter) return false;
    if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const unitName = units.find((u) => u.unitId === a.unitId)?.shortName || '';
      const hit =
        a.caseCode.toLowerCase().includes(q) ||
        a.title.toLowerCase().includes(q) ||
        a.village.toLowerCase().includes(q) ||
        unitName.toLowerCase().includes(q) ||
        ALERT_CATEGORY_LABELS[a.category].toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });

  const worksheetAlerts =
    selectedIds.length > 0
      ? filtered.filter((a) => selectedIds.includes(a.alertId))
      : filtered;

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((a) => selectedIds.includes(a.alertId));

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function toggleSelectAll() {
    if (allFilteredSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((a) => a.alertId));
    }
  }

  const openCount = alerts.filter(
    (a) => a.status === 'open' && (selectedUnitId === 'ALL' || a.unitId === selectedUnitId),
  ).length;
  const progressCount = alerts.filter(
    (a) => a.status === 'in_progress' && (selectedUnitId === 'ALL' || a.unitId === selectedUnitId),
  ).length;
  const resolvedCount = alerts.filter(
    (a) => a.status === 'resolved' && (selectedUnitId === 'ALL' || a.unitId === selectedUnitId),
  ).length;

  function openAlertDetail(a: RiskAlert) {
    setSelectedAlert(a);
    setNextStatus(a.status === 'open' ? 'in_progress' : a.status);
    setAssignedTo(a.assignedTo || '');
    setResolutionNote(a.resolutionNote || '');
    setFormError(null);
  }

  async function handleUpdateAlert(e: FormEvent) {
    e.preventDefault();
    if (!selectedAlert) return;
    setSaving(true);
    setFormError(null);
    try {
      await updateRiskAlertStatus(selectedAlert.alertId, {
        status: nextStatus,
        assignedTo,
        resolutionNote,
      });
      await onDataChanged();
      setSelectedAlert(null);
      onToast(`อัปเดตสถานะรายการ ${selectedAlert.caseCode} เรียบร้อยแล้ว`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'อัปเดตไม่สำเร็จ';
      setFormError(
        msg.includes('insufficient permissions')
          ? 'รายการที่ปิดงานแล้วสามารถแก้ไขได้เฉพาะผู้ดูแลระบบเท่านั้น'
          : msg,
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateAlert(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const code = newCaseCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (code.length < 3 || newTitle.trim().length < 3 || newSummary.trim().length < 5) {
      setFormError('กรุณากรอกรหัสเคสอ้างอิง (A-Z, 0-9, -) หัวข้อ และรายละเอียดให้ครบถ้วน');
      return;
    }

    setSaving(true);
    try {
      const alertId = `ALT-${Date.now()}-${Math.floor(Math.random() * 999)}`;
      await createRiskAlert({
        alertId,
        caseCode: code,
        unitId: newUnitId,
        village: newVillage.trim() || 'พื้นที่รับผิดชอบ',
        ageGroup: newAgeGroup,
        category: newCategory,
        severity: newSeverity,
        title: newTitle.trim(),
        summary: newSummary.trim(),
        status: 'open',
        assignedTo: currentUser.displayName,
        createdBy: currentUser.uid,
      });
      await onDataChanged();
      setShowCreate(false);
      setNewCaseCode('');
      setNewVillage('');
      setNewTitle('');
      setNewSummary('');
      onToast('เพิ่มรายการแจ้งเตือนกลุ่มเสี่ยงเรียบร้อยแล้ว', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'สร้างรายการไม่สำเร็จ';
      setFormError(msg);
    } finally {
      setSaving(false);
    }
  }

  // Group worksheet rows by unit
  const groupedWorksheet = units
    .map((unit) => ({
      unit,
      items: worksheetAlerts.filter((a) => a.unitId === unit.unitId),
    }))
    .filter((g) => g.items.length > 0);

  if (showWorksheet) {
    return (
      <div className="space-y-4">
        <div className="no-print bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              ตัวอย่างใบงานลงเยี่ยมบ้าน ({worksheetAlerts.length} รายการ)
            </p>
            <p className="text-xs text-slate-500">
              จัดกลุ่มตาม รพ.สต. พร้อมช่องบันทึกผลหน้างานสำหรับทีม CM/CG และ อสม.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowWorksheet(false)}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              กลับไปหน้ารายการ
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              พิมพ์ใบงาน A4
            </button>
          </div>
        </div>

        <div className="print-clean bg-white border border-slate-200 rounded-xl p-8 space-y-6">
          <div className="border-b border-slate-200 pb-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#0F766E]">
                คณะกรรมการพัฒนาระบบบริการสุขภาพระดับอำเภอ (คปสอ.ดอนพุด) · จังหวัดสระบุรี
              </p>
              <h2 className="text-xl font-semibold text-slate-900 mt-1">
                ใบงานติดตามเยี่ยมบ้านกลุ่มเสี่ยงผู้สูงอายุ (LTC / ทีมหมอครอบครัว)
              </h2>
            </div>
            <div className="text-xs text-slate-500 font-mono tabular-nums text-right">
              <div>วันที่พิมพ์: {new Date().toLocaleDateString('th-TH')}</div>
              <div>จำนวนรวม: {worksheetAlerts.length} เคส</div>
            </div>
          </div>

          {groupedWorksheet.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-8">ไม่มีรายการในใบงาน</p>
          ) : (
            groupedWorksheet.map(({ unit, items }) => (
              <div key={unit.unitId} className="space-y-2 break-inside-avoid">
                <h3 className="text-sm font-semibold text-slate-900 pt-2">
                  {unit.name} ({unit.subdistrict}) — {items.length} รายการ
                </h3>
                <table className="w-full text-xs border-collapse border border-slate-300">
                  <thead>
                    <tr className="bg-slate-50 text-slate-700">
                      <th className="border border-slate-300 px-2.5 py-2 text-left w-28">รหัส / อายุ</th>
                      <th className="border border-slate-300 px-2.5 py-2 text-left w-32">หมู่บ้าน / หมวด</th>
                      <th className="border border-slate-300 px-2.5 py-2 text-left">ประเด็นแจ้งเตือน / ระดับ</th>
                      <th className="border border-slate-300 px-2.5 py-2 text-left w-32">วันเยี่ยม / BP-DTX / ADL</th>
                      <th className="border border-slate-300 px-2.5 py-2 text-left w-36">ผลการติดตาม / ลงชื่อ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((a) => (
                      <tr key={a.alertId}>
                        <td className="border border-slate-300 px-2.5 py-2.5 align-top font-mono">
                          <div className="font-semibold text-slate-900">{a.caseCode}</div>
                          <div className="text-slate-500">{a.ageGroup} ปี</div>
                        </td>
                        <td className="border border-slate-300 px-2.5 py-2.5 align-top">
                          <div className="text-slate-900">{a.village}</div>
                          <div className="text-slate-500 mt-0.5">{ALERT_CATEGORY_LABELS[a.category]}</div>
                        </td>
                        <td className="border border-slate-300 px-2.5 py-2.5 align-top">
                          <div className="font-medium text-slate-900">
                            [{ALERT_SEVERITY_LABELS[a.severity]}] {a.title}
                          </div>
                          <div className="text-slate-600 mt-0.5">ผู้รับผิดชอบ: {a.assignedTo || '-'}</div>
                        </td>
                        <td className="border border-slate-300 px-2.5 py-2.5 align-top text-slate-400">
                          <div>วันที่: ____/____/____</div>
                          <div className="mt-1">BP: ______ / ______</div>
                          <div className="mt-1">ADL: ______ คะแนน</div>
                        </td>
                        <td className="border border-slate-300 px-2.5 py-2.5 align-top text-slate-400">
                          <div>[ ] ปกติ [ ] ส่งต่อ</div>
                          <div className="mt-3">ลงชื่อ: _____________</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">ระบบแจ้งเตือนกลุ่มเสี่ยงอัตโนมัติ</h2>
          <p className="text-sm text-slate-500 mt-1">
            ใช้รหัสอ้างอิงนิรนามเพื่อคุ้มครองข้อมูลส่วนบุคคล ·{' '}
            <span className="font-mono tabular-nums text-[#B91C1C] font-medium">รอดำเนินการ {openCount}</span>
            {' · '}
            <span className="font-mono tabular-nums text-[#B45309] font-medium">กำลังติดตาม {progressCount}</span>
            {' · '}
            <span className="font-mono tabular-nums text-[#15803D] font-medium">ปิดงานแล้ว {resolvedCount}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadAlertsCsv(worksheetAlerts, units)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            ส่งออก CSV
          </button>
          <button
            type="button"
            onClick={() => setShowWorksheet(true)}
            disabled={worksheetAlerts.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F766E] border border-[#0F766E]/30 bg-teal-50/50 rounded-lg hover:bg-teal-50 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            ใบงานเยี่ยมบ้าน {selectedIds.length > 0 ? `(${selectedIds.length})` : `(${filtered.length})`}
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setShowCreate(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              เพิ่มแจ้งเตือน
            </button>
          )}
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(
              [
                ['all', 'ทั้งหมด'],
                ['open', 'รอดำเนินการ'],
                ['in_progress', 'กำลังติดตาม'],
                ['resolved', 'ปิดงานแล้ว'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === val
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(
              [
                ['all', 'ทุกระดับ'],
                ['critical', 'วิกฤต'],
                ['warning', 'เฝ้าระวัง'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setSeverityFilter(val)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  severityFilter === val
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            aria-label="กรองตามหมวดความเสี่ยง"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | AlertCategory)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
          >
            <option value="all">ทุกหมวดความเสี่ยง</option>
            {(Object.entries(ALERT_CATEGORY_LABELS) as [AlertCategory, string][]).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="ค้นหารหัสเคส หมู่บ้าน รพ.สต."
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">ไม่พบรายการแจ้งเตือนที่ตรงกับเงื่อนไข</p>
            <p className="text-xs text-slate-500 mt-1">ลองปรับตัวกรองสถานะ ระดับ หมวดความเสี่ยง หรือคำค้นหา</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-xs border-b border-slate-200">
                  <th className="w-10 px-4 py-3 text-center">
                    <input
                      type="checkbox"
                      aria-label="เลือกทั้งหมด"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAll}
                      className="accent-[#0F766E] cursor-pointer"
                    />
                  </th>
                  <th className="text-left font-medium px-3 py-3">รหัสอ้างอิง / หมวด</th>
                  <th className="text-left font-medium px-4 py-3">รายละเอียดการแจ้งเตือน</th>
                  <th className="text-left font-medium px-4 py-3">หน่วยบริการ / พื้นที่</th>
                  <th className="text-left font-medium px-4 py-3">ระดับ</th>
                  <th className="text-left font-medium px-4 py-3">สถานะ</th>
                  <th className="text-right font-medium px-5 py-3">การดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((a) => {
                  const unitName = units.find((u) => u.unitId === a.unitId)?.shortName || a.unitId;
                  const checked = selectedIds.includes(a.alertId);
                  return (
                    <tr
                      key={a.alertId}
                      className={`transition-colors ${checked ? 'bg-teal-50/40' : 'hover:bg-slate-50'}`}
                    >
                      <td className="px-4 py-3.5 align-top text-center">
                        <input
                          type="checkbox"
                          aria-label={`เลือก ${a.caseCode}`}
                          checked={checked}
                          onChange={() => toggleSelect(a.alertId)}
                          className="accent-[#0F766E] cursor-pointer mt-1"
                        />
                      </td>
                      <td className="px-3 py-3.5 align-top">
                        <div className="font-mono text-xs font-medium text-slate-900">{a.caseCode}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {ALERT_CATEGORY_LABELS[a.category]} · {a.ageGroup} ปี
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top max-w-md">
                        <div className="font-medium text-slate-900">{a.title}</div>
                        <div className="text-xs text-slate-500 mt-1 line-clamp-2">{a.summary}</div>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <div className="text-slate-800">{unitName}</div>
                        <div className="text-xs text-slate-500">{a.village}</div>
                      </td>
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-medium ${
                            a.severity === 'critical' ? 'text-[#B91C1C]' : 'text-[#B45309]'
                          }`}
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          {ALERT_SEVERITY_LABELS[a.severity]}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-medium ${
                            a.status === 'resolved'
                              ? 'text-[#15803D]'
                              : a.status === 'in_progress'
                                ? 'text-[#B45309]'
                                : 'text-slate-700'
                          }`}
                        >
                          {a.status === 'resolved' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Clock className="w-3.5 h-3.5" />
                          )}
                          {ALERT_STATUS_LABELS[a.status]}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 align-top text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openAlertDetail(a)}
                          className="text-xs font-medium text-[#0F766E] hover:underline cursor-pointer"
                        >
                          {canManage && (a.status !== 'resolved' || currentUser.role === 'admin')
                            ? 'ติดตาม/อัปเดต'
                            : 'ดูรายละเอียด'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Update Alert Modal */}
      {selectedAlert && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-slate-500">{selectedAlert.caseCode}</p>
                <h3 className="text-base font-semibold text-slate-900">{selectedAlert.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAlert(null)}
                className="p-2 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleUpdateAlert} className="p-6 space-y-4">
              <div className="text-sm text-slate-600 leading-relaxed bg-slate-50 rounded-lg p-3.5 border border-slate-100">
                {selectedAlert.summary}
              </div>

              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-[#B91C1C]">
                  {formError}
                </div>
              )}

              {canManage && (selectedAlert.status !== 'resolved' || currentUser.role === 'admin') ? (
                <>
                  <label className="block">
                    <span className="block text-xs font-medium text-slate-600 mb-1.5">สถานะการติดตาม</span>
                    <select
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value as AlertStatus)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                    >
                      <option value="open">รอดำเนินการ</option>
                      <option value="in_progress">กำลังติดตามเยี่ยมบ้าน</option>
                      <option value="resolved">ปิดงานแล้ว</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="block text-xs font-medium text-slate-600 mb-1.5">ผู้รับผิดชอบ / ทีมหมอครอบครัว</span>
                    <input
                      type="text"
                      maxLength={120}
                      value={assignedTo}
                      onChange={(e) => setAssignedTo(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs font-medium text-slate-600 mb-1.5">บันทึกผลการเยี่ยมบ้าน / แนวทางแก้ไข</span>
                    <textarea
                      rows={3}
                      maxLength={1000}
                      value={resolutionNote}
                      onChange={(e) => setResolutionNote(e.target.value)}
                      placeholder="ระบุผลการติดตาม เช่น ลงเยี่ยมบ้านแล้ว ปรับ Care Plan ร่วมกับ CG"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E]"
                    />
                  </label>
                  <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setSelectedAlert(null)}
                      className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-4 py-2 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] disabled:opacity-60 cursor-pointer"
                    >
                      {saving ? 'กำลังบันทึก...' : 'บันทึกผลการติดตาม'}
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-2 text-sm">
                  <p>
                    <span className="text-slate-500">ผู้รับผิดชอบ: </span>
                    <span className="text-slate-900">{selectedAlert.assignedTo || '-'}</span>
                  </p>
                  <p>
                    <span className="text-slate-500">บันทึกการดำเนินการ: </span>
                    <span className="text-slate-900">{selectedAlert.resolutionNote || 'ยังไม่มีบันทึก'}</span>
                  </p>
                  <div className="flex justify-end pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setSelectedAlert(null)}
                      className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      ปิดหน้าต่าง
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Create Alert Modal */}
      {showCreate && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">เพิ่มรายการแจ้งเตือนกลุ่มเสี่ยง</h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-2 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateAlert} className="p-6 space-y-4">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-[#B91C1C]">
                  {formError}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-xs font-medium text-slate-600 mb-1">รหัสเคสอ้างอิง (ไม่ระบุตัวตน)</span>
                  <input
                    required
                    value={newCaseCode}
                    onChange={(e) => setNewCaseCode(e.target.value)}
                    placeholder="DP02-EL-099"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-medium text-slate-600 mb-1">หน่วยบริการ</span>
                  <select
                    value={newUnitId}
                    onChange={(e) => setNewUnitId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  >
                    {units.map((u) => (
                      <option key={u.unitId} value={u.unitId}>
                        {u.shortName}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="block text-xs font-medium text-slate-600 mb-1">หมู่บ้าน / พื้นที่</span>
                  <input
                    required
                    value={newVillage}
                    onChange={(e) => setNewVillage(e.target.value)}
                    placeholder="หมู่ 1 บ้านไผ่หลิ่ว"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-medium text-slate-600 mb-1">ช่วงอายุ</span>
                  <select
                    value={newAgeGroup}
                    onChange={(e) => setNewAgeGroup(e.target.value as AgeGroup)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  >
                    <option value="60-69">60–69 ปี</option>
                    <option value="70-79">70–79 ปี</option>
                    <option value="80+">80 ปีขึ้นไป</option>
                  </select>
                </label>
                <label className="block">
                  <span className="block text-xs font-medium text-slate-600 mb-1">หมวดความเสี่ยง</span>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as AlertCategory)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  >
                    {(Object.entries(ALERT_CATEGORY_LABELS) as [AlertCategory, string][]).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="block text-xs font-medium text-slate-600 mb-1">ระดับความรุนแรง</span>
                  <select
                    value={newSeverity}
                    onChange={(e) => setNewSeverity(e.target.value as AlertSeverity)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  >
                    <option value="warning">เฝ้าระวัง</option>
                    <option value="critical">เร่งด่วน/วิกฤต</option>
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="block text-xs font-medium text-slate-600 mb-1">หัวข้อแจ้งเตือน</span>
                <input
                  required
                  maxLength={160}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="เช่น คะแนน ADL ลดลงต้องประเมินซ้ำ"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-medium text-slate-600 mb-1">รายละเอียดและข้อแนะนำเบื้องต้น</span>
                <textarea
                  required
                  rows={3}
                  maxLength={800}
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </label>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'กำลังบันทึก...' : 'บันทึกรายการ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
