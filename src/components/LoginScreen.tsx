import { useState } from 'react';
import { ShieldCheck, BarChart3, BellRing, FileText, ArrowRight, HeartHandshake } from 'lucide-react';

interface LoginScreenProps {
  onSignIn: () => Promise<void>;
  loading: boolean;
  error: string | null;
}

const HERO_IMAGE_PATH = '/src/assets/images/donphut_clinic_hero_1798712022234.jpg';

export function LoginScreen({ onSignIn, loading, error }: LoginScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F6F8FA] flex items-center justify-center p-4 sm:p-6 lg:p-10">
      <div className="w-full max-w-6xl bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left: Sign-In Column */}
        <div className="lg:col-span-6 p-8 sm:p-10 lg:p-12 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-10">
              <div className="w-9 h-9 rounded-lg bg-[#0F766E] text-white flex items-center justify-center shrink-0">
                <HeartHandshake className="w-5 h-5" />
              </div>
              <span className="text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
                คปสอ.ดอนพุด
              </span>
            </div>

            <p className="text-xs font-medium text-[#0F766E] mb-3">
              อำเภอดอนพุด · จังหวัดสระบุรี · ระบบสารสนเทศสาธารณสุข
            </p>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 leading-[1.2] mb-4 max-w-lg [text-wrap:balance]">
              แดชบอร์ดระบบงานผู้สูงอายุและภาวะพึ่งพิง
            </h1>
            <p className="text-[15px] text-slate-600 leading-relaxed max-w-md mb-8">
              เชื่อมโยงข้อมูลสุขภาพผู้สูงอายุแยกตาม รพ.สต. ในเครือข่าย รองรับมาตรฐานข้อมูล HDC สระบุรี
              พร้อมแจ้งเตือนกลุ่มเสี่ยงอัตโนมัติและบทสรุปรายงานผู้บริหารประจำเดือนด้วย AI
            </p>

            <div className="divide-y divide-slate-100 border-y border-slate-100 mb-8">
              <div className="py-3 flex items-start gap-3">
                <BarChart3 className="w-4 h-4 text-[#0F766E] mt-1 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-slate-900">วิเคราะห์แนวโน้ม ADL และโรคเรื้อรัง</p>
                  <p className="text-xs text-slate-500">ติดตามติดสังคม ติดบ้าน ติดเตียง และ DM/HT ราย รพ.สต.</p>
                </div>
              </div>
              <div className="py-3 flex items-start gap-3">
                <BellRing className="w-4 h-4 text-[#B45309] mt-1 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-slate-900">แจ้งเตือนกลุ่มเสี่ยงอัตโนมัติ</p>
                  <p className="text-xs text-slate-500">คัดกรองต่ำกว่าเกณฑ์ คะแนน ADL ลดลง และติดตามการเยี่ยมบ้าน</p>
                </div>
              </div>
              <div className="py-3 flex items-start gap-3">
                <FileText className="w-4 h-4 text-[#0F766E] mt-1 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-slate-900">รายงานสรุปผู้บริหารประจำเดือนด้วย AI</p>
                  <p className="text-xs text-slate-500">สังเคราะห์จากสถิติรวมเพื่อนำเสนอและพิมพ์ส่งต่อคณะกรรมการ คปสอ.</p>
                </div>
              </div>
            </div>
          </div>

          <div>
            {error && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C]">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={onSignIn}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{loading ? 'กำลังตรวจสอบบัญชี Google...' : 'เข้าสู่ระบบด้วยบัญชี Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
              <span>แยกสิทธิ์ผู้บริหาร เจ้าหน้าที่ รพ.สต. และผู้ดูแลระบบ · ไม่เก็บชื่อ-เลขบัตรผู้ป่วย</span>
            </div>
          </div>
        </div>

        {/* Right: Editorial Visual Split */}
        <div className="lg:col-span-6 relative min-h-[280px] lg:min-h-[600px] bg-slate-100">
          {!imgFailed ? (
            <img
              src={HERO_IMAGE_PATH}
              alt="บรรยากาศการดูแลสุขภาพผู้สูงอายุในเครือข่าย คปสอ.ดอนพุด จังหวัดสระบุรี"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#0F766E] via-[#115E59] to-slate-900 flex items-center justify-center p-10">
              <HeartHandshake className="w-24 h-24 text-white/30" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/25 to-transparent" />
          <div className="relative h-full flex flex-col justify-end p-8 sm:p-10 text-white">
            <p className="text-xs text-white/80 mb-2">เครือข่ายบริการสุขภาพอำเภอดอนพุด · รหัสพื้นที่ 1907</p>
            <p className="text-lg font-medium leading-snug max-w-md mb-4">
              เชื่อมโยงการทำงานระหว่าง โรงพยาบาลดอนพุด และ รพ.สต. ทั้ง 5 แห่ง ในตำบลดอนพุด ไผ่หลิ่ว บ้านหลวง และดงตะงาว
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/80 font-mono tabular-nums">
              <span>6 หน่วยบริการ</span>
              <span aria-hidden="true">·</span>
              <span>4 ตำบล</span>
              <span aria-hidden="true">·</span>
              <span>HDC สระบุรี (19)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
