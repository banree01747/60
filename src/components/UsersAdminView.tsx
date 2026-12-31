import { useState } from 'react';
import type { HealthUnit, UserProfile, UserRole, UserStatus } from '../types';
import { ROLE_LABELS } from '../types';
import { updateUserAccess } from '../lib/dataService';

interface UsersAdminViewProps {
  users: UserProfile[];
  units: HealthUnit[];
  currentUser: UserProfile;
  onDataChanged: () => Promise<void>;
  onToast: (message: string, kind?: 'success' | 'error') => void;
}

export function UsersAdminView({
  users,
  units,
  currentUser,
  onDataChanged,
  onToast,
}: UsersAdminViewProps) {
  const [busyUid, setBusyUid] = useState<string | null>(null);

  if (currentUser.role !== 'admin') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <p className="text-base font-medium text-slate-900">สงวนสิทธิ์เฉพาะผู้ดูแลระบบ</p>
        <p className="text-sm text-slate-500 mt-1">
          การกำหนดสิทธิ์ผู้บริหารและเจ้าหน้าที่ รพ.สต. ดำเนินการโดยผู้ดูแลระบบ คปสอ.ดอนพุด เท่านั้น
        </p>
      </div>
    );
  }

  async function handleChange(
    u: UserProfile,
    patch: Partial<{ role: UserRole; status: UserStatus; healthUnitId: string }>,
  ) {
    setBusyUid(u.uid);
    try {
      await updateUserAccess(u.uid, {
        role: patch.role ?? u.role,
        status: patch.status ?? u.status,
        healthUnitId: patch.healthUnitId ?? u.healthUnitId,
        positionTitle: u.positionTitle,
      });
      await onDataChanged();
      onToast(`อัปเดตสิทธิ์ของ ${u.displayName} เรียบร้อยแล้ว`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'อัปเดตสิทธิ์ไม่สำเร็จ', 'error');
    } finally {
      setBusyUid(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-slate-900">จัดการผู้ใช้งานและสิทธิ์การเข้าถึง (RBAC)</h2>
        <p className="text-sm text-slate-500 mt-1">
          ผู้บริหารสามารถดูภาพรวมและอนุมัติรายงานประจำเดือน · เจ้าหน้าที่ รพ.สต. บันทึกสถิติและติดตามแจ้งเตือน · ผู้ดูแลระบบจัดการบัญชีและการเชื่อมต่อ HDC
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-xs border-b border-slate-200">
                <th className="text-left font-medium px-5 py-3">ผู้ใช้งาน</th>
                <th className="text-left font-medium px-4 py-3">บทบาท</th>
                <th className="text-left font-medium px-4 py-3">หน่วยบริการสังกัด</th>
                <th className="text-left font-medium px-5 py-3">สถานะบัญชี</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.uid} className="hover:bg-slate-50">
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-slate-900">{u.displayName}</div>
                    <div className="text-xs text-slate-500">{u.email}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      disabled={busyUid === u.uid || u.uid === currentUser.uid}
                      value={u.role}
                      onChange={(e) => handleChange(u, { role: e.target.value as UserRole })}
                      className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg disabled:bg-slate-50"
                    >
                      {(Object.entries(ROLE_LABELS) as [UserRole, string][]).map(([r, label]) => (
                        <option key={r} value={r}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      disabled={busyUid === u.uid}
                      value={u.healthUnitId}
                      onChange={(e) => handleChange(u, { healthUnitId: e.target.value })}
                      className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg disabled:bg-slate-50"
                    >
                      {units.map((unit) => (
                        <option key={unit.unitId} value={unit.unitId}>
                          {unit.shortName}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-5 py-3.5">
                    <select
                      disabled={busyUid === u.uid || u.uid === currentUser.uid}
                      value={u.status}
                      onChange={(e) => handleChange(u, { status: e.target.value as UserStatus })}
                      className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg disabled:bg-slate-50"
                    >
                      <option value="active">ใช้งานปกติ</option>
                      <option value="inactive">ระงับชั่วคราว</option>
                    </select>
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
