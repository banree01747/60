import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const executiveSummaryRequestSchema = z.object({
  periodLabel: z.string().min(2).max(60),
  scopeLabel: z.string().min(2).max(160),
  stats: z.object({
    totalElderly: z.number().int().min(0).max(200000),
    adlScreened: z.number().int().min(0).max(200000),
    screenedRate: z.number().min(0).max(100),
    adlSocial: z.number().int().min(0).max(200000),
    adlHome: z.number().int().min(0).max(200000),
    adlBed: z.number().int().min(0).max(200000),
    dmTotal: z.number().int().min(0).max(200000),
    dmControlled: z.number().int().min(0).max(200000),
    dmControlRate: z.number().min(0).max(100),
    htTotal: z.number().int().min(0).max(200000),
    htControlled: z.number().int().min(0).max(200000),
    htControlRate: z.number().min(0).max(100),
    ltcTarget: z.number().int().min(0).max(200000),
    ltcCarePlan: z.number().int().min(0).max(200000),
    ltcCoverageRate: z.number().min(0).max(100),
    fallRiskCount: z.number().int().min(0).max(200000),
    depressionRiskCount: z.number().int().min(0).max(200000),
  }),
  units: z
    .array(
      z.object({
        name: z.string().min(1).max(160),
        subdistrict: z.string().min(1).max(80),
        totalElderly: z.number().int().min(0),
        screenedRate: z.number().min(0).max(100),
        social: z.number().int().min(0),
        home: z.number().int().min(0),
        bed: z.number().int().min(0),
        dmControlRate: z.number().min(0).max(100),
        htControlRate: z.number().min(0).max(100),
        ltcCoverageRate: z.number().min(0).max(100),
      }),
    )
    .max(20),
  alertsSummary: z.object({
    criticalOpen: z.number().int().min(0),
    warningOpen: z.number().int().min(0),
    inProgress: z.number().int().min(0),
    resolved: z.number().int().min(0),
    topCategories: z
      .array(
        z.object({
          label: z.string().max(80),
          count: z.number().int().min(0),
        }),
      )
      .max(10),
  }),
});

const hdcTestSchema = z.object({
  baseUrl: z.string().max(300),
  provinceCode: z.string().regex(/^[0-9]{2,4}$/),
  districtCode: z.string().regex(/^[0-9]{4,6}$/),
});

const hdcTestFetchMonthlySchema = z.object({
  baseUrl: z.string().max(300),
  endpointPath: z.string().max(240).optional().default(''),
  httpMethod: z.enum(['GET', 'POST']).optional().default('GET'),
  authHeaderName: z.string().max(80).optional().default('Authorization'),
  responseDataPath: z.string().max(80).optional().default(''),
  timeoutSec: z.number().int().min(2).max(15).optional().default(6),
  provinceCode: z.string().regex(/^[0-9]{2,4}$/),
  districtCode: z.string().regex(/^[0-9]{4,6}$/),
  periodKey: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
});

const FORBIDDEN_AUTH_HEADERS = new Set([
  'host',
  'content-length',
  'content-type',
  'connection',
  'transfer-encoding',
  'cookie',
  'origin',
  'referer',
  'user-agent',
  'accept',
]);

const UNSAFE_PATH_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

const HDC_SCHEMA_MAPPING = [
  {
    hdcTable: 's_person_elderly',
    hdcField: 'total_60plus',
    appField: 'totalElderly',
    description: 'จำนวนประชากรผู้สูงอายุ 60 ปีขึ้นไปในเขตรับผิดชอบ (TypeArea 1, 3)',
    standardRef: 'HDC 43 แฟ้ม · person',
  },
  {
    hdcTable: 's_elderly_adl',
    hdcField: 'adl_screened',
    appField: 'adlScreened',
    description: 'ผู้สูงอายุที่ได้รับการคัดกรองกิจวัตรประจำวัน Barthel ADL Index',
    standardRef: 'HDC · specialpp (1B128x)',
  },
  {
    hdcTable: 's_elderly_adl',
    hdcField: 'adl_social_12_20',
    appField: 'adlSocial',
    description: 'กลุ่มติดสังคม (คะแนน ADL 12–20 คะแนน)',
    standardRef: 'เกณฑ์กรมอนามัย / HDC สระบุรี',
  },
  {
    hdcTable: 's_elderly_adl',
    hdcField: 'adl_home_5_11',
    appField: 'adlHome',
    description: 'กลุ่มติดบ้าน (คะแนน ADL 5–11 คะแนน)',
    standardRef: 'เกณฑ์กรมอนามัย / HDC สระบุรี',
  },
  {
    hdcTable: 's_elderly_adl',
    hdcField: 'adl_bed_0_4',
    appField: 'adlBed',
    description: 'กลุ่มติดเตียง (คะแนน ADL 0–4 คะแนน)',
    standardRef: 'เกณฑ์กรมอนามัย / HDC สระบุรี',
  },
  {
    hdcTable: 's_dm_control_elderly',
    hdcField: 'dm_controlled / dm_total',
    appField: 'dmControlled / dmTotal',
    description: 'ผู้สูงอายุป่วยเบาหวานที่ควบคุมระดับน้ำตาล HbA1c/FBS ได้ตามเกณฑ์',
    standardRef: 'HDC · chronic / labfu',
  },
  {
    hdcTable: 's_ht_control_elderly',
    hdcField: 'ht_controlled / ht_total',
    appField: 'htControlled / htTotal',
    description: 'ผู้สูงอายุป่วยความดันโลหิตสูงที่ควบคุมความดันได้ < 140/90 mmHg',
    standardRef: 'HDC · chronic / service',
  },
  {
    hdcTable: 's_ltc_careplan',
    hdcField: 'careplan_done / ltc_target',
    appField: 'ltcCarePlan / ltcTarget',
    description: 'ผู้ที่มีภาวะพึ่งพิงที่ได้รับ Care Plan และดูแลต่อเนื่องโดย CM/CG',
    standardRef: 'กองทุน LTC สปสช. / HDC',
  },
];

function isBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !lower ||
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower === '::' ||
    lower.startsWith('fc') ||
    lower.startsWith('fd') ||
    lower.startsWith('fe80:') ||
    lower.startsWith('::ffff:127.') ||
    lower.startsWith('::ffff:10.') ||
    lower.startsWith('::ffff:192.168.') ||
    lower.startsWith('::ffff:169.254.') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower.endsWith('.localhost')
  ) {
    return true;
  }
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a === 0
    ) {
      return true;
    }
  }
  return false;
}

function resolveHdcMonthlyUrl(
  baseUrl: string,
  endpointPath: string,
  tokens: Record<string, string>,
): URL {
  const base = new URL(baseUrl.trim());
  const applyTokens = (input: string) =>
    input.replace(/\{(province|district|period|year|month|beYear)\}/g, (_m, key: string) =>
      encodeURIComponent(tokens[key] ?? ''),
    );

  const rawPath = endpointPath.trim();
  if (!rawPath) {
    base.pathname = base.pathname.replace(/\/+$/, '') || '/';
    return base;
  }

  // Prevent switching origin via absolute URL or protocol-relative endpointPath.
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawPath) || rawPath.startsWith('//')) {
    throw new Error('Custom Endpoint Path ต้องเป็น path แบบสัมพัทธ์ (เช่น /monthly/{period}) เท่านั้น');
  }

  const substituted = applyTokens(rawPath);
  const qIndex = substituted.indexOf('?');
  const pathPart = qIndex >= 0 ? substituted.slice(0, qIndex) : substituted;
  const queryPart = qIndex >= 0 ? substituted.slice(qIndex + 1) : '';

  const basePathClean = base.pathname.replace(/\/+$/, '');
  if (pathPart) {
    const normalizedRel = pathPart.startsWith('/') ? pathPart : `/${pathPart}`;
    base.pathname = `${basePathClean}${normalizedRel}`.replace(/\/{2,}/g, '/');
  } else {
    base.pathname = basePathClean || '/';
  }

  if (queryPart) {
    const extraParams = new URLSearchParams(queryPart);
    extraParams.forEach((v, k) => {
      base.searchParams.set(k, v);
    });
  }

  return base;
}

function getValueByPath(root: unknown, dotPath: string): unknown {
  if (!dotPath) return root;
  const parts = dotPath
    .split('.')
    .map((p) => p.trim())
    .filter(Boolean);
  let curr: unknown = root;
  for (const part of parts) {
    if (UNSAFE_PATH_KEYS.has(part)) return undefined;
    if (curr === null || typeof curr !== 'object' || !(part in (curr as Record<string, unknown>))) {
      return undefined;
    }
    curr = (curr as Record<string, unknown>)[part];
  }
  return curr;
}

function extractRecordsArray(
  parsedJson: unknown,
  preferredPath: string,
): { records: Record<string, unknown>[]; detectedDataPath: string } | null {
  const cleanPreferred = preferredPath.trim();
  const candidates = cleanPreferred
    ? [cleanPreferred]
    : ['', 'data', 'rows', 'records', 'result', 'data.rows', 'data.records'];

  for (const candidate of candidates) {
    const val = candidate ? getValueByPath(parsedJson, candidate) : parsedJson;
    if (Array.isArray(val)) {
      const normalized = val.filter(
        (item): item is Record<string, unknown> =>
          item !== null && typeof item === 'object' && !Array.isArray(item),
      );
      return {
        records: normalized,
        detectedDataPath: candidate || '(root array)',
      };
    }
  }
  return null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/hdc/schema-mapping', (_req, res) => {
    res.json({
      provinceCode: '19',
      provinceName: 'สระบุรี',
      districtCode: '1907',
      districtName: 'ดอนพุด',
      tokenConfigured: Boolean(process.env.HDC_API_TOKEN),
      fields: HDC_SCHEMA_MAPPING,
    });
  });

  app.post('/api/hdc/test-connection', async (req, res) => {
    const parsed = hdcTestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        status: 'error',
        message: 'รูปแบบ URL หรือรหัสจังหวัด/อำเภอไม่ถูกต้อง (สระบุรี 19, ดอนพุด 1907)',
      });
      return;
    }

    const { baseUrl, provinceCode, districtCode } = parsed.data;
    const trimmed = baseUrl.trim();
    const tokenConfigured = Boolean(process.env.HDC_API_TOKEN);

    if (!trimmed) {
      res.json({
        ok: false,
        status: 'unconfigured',
        tokenConfigured,
        message:
          'ยังไม่ได้ระบุ Endpoint API ของ HDC สระบุรี ระบบยังคงใช้ข้อมูลฐานจำลองเพื่อการทดสอบ',
      });
      return;
    }

    let targetUrl: URL;
    try {
      targetUrl = new URL(trimmed);
    } catch {
      res.status(400).json({
        ok: false,
        status: 'error',
        tokenConfigured,
        message: 'URL ไม่ถูกต้อง กรุณาระบุขึ้นต้นด้วย https://',
      });
      return;
    }

    if (targetUrl.protocol !== 'https:') {
      res.status(400).json({
        ok: false,
        status: 'error',
        tokenConfigured,
        message: 'เพื่อความปลอดภัย รองรับเฉพาะการเชื่อมต่อผ่าน https:// เท่านั้น',
      });
      return;
    }

    if (isBlockedHost(targetUrl.hostname)) {
      res.status(400).json({
        ok: false,
        status: 'error',
        tokenConfigured,
        message: 'ไม่อนุญาตให้เชื่อมต่อที่อยู่เครือข่ายภายใน (Internal/Local Host)',
      });
      return;
    }

    const probeUrl = `${targetUrl.origin}${targetUrl.pathname.replace(/\/+$/, '')}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'User-Agent': 'donphut-elderly-dashboard/1.0',
      };
      if (process.env.HDC_API_TOKEN) {
        headers.Authorization = `Bearer ${process.env.HDC_API_TOKEN}`;
      }
      const response = await fetch(probeUrl, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        res.json({
          ok: true,
          status: 'ok',
          httpStatus: response.status,
          tokenConfigured,
          message: `เชื่อมต่อปลายทาง HDC (${provinceCode}/${districtCode}) สำเร็จ HTTP ${response.status}`,
        });
      } else {
        res.json({
          ok: false,
          status: 'error',
          httpStatus: response.status,
          tokenConfigured,
          message: `ปลายทางตอบกลับ HTTP ${response.status} กรุณาตรวจสอบสิทธิ์หรือ Token บนฝั่งเซิร์ฟเวอร์`,
        });
      }
    } catch (err) {
      clearTimeout(timeoutId);
      const isAbort = err instanceof Error && err.name === 'AbortError';
      res.json({
        ok: false,
        status: 'error',
        tokenConfigured,
        message: isAbort
          ? 'หมดเวลาการเชื่อมต่อ (Timeout 5 วินาที) กรุณาตรวจสอบ URL หรือเครือข่ายปลายทาง'
          : 'ไม่สามารถเชื่อมต่อไปยัง Endpoint ที่ระบุได้ในขณะนี้',
      });
    }
  });

  app.post('/api/hdc/test-fetch-monthly', async (req, res) => {
    const parsed = hdcTestFetchMonthlySchema.safeParse(req.body);
    const tokenConfigured = Boolean(process.env.HDC_API_TOKEN);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        status: 'error',
        tokenConfigured,
        message: 'พารามิเตอร์สำหรับทดสอบดึงข้อมูลรายเดือนไม่ถูกต้อง กรุณาตรวจสอบ URL, Timeout (2–15 วินาที) และเดือนเป้าหมาย',
      });
      return;
    }

    const {
      baseUrl,
      endpointPath,
      httpMethod,
      authHeaderName,
      responseDataPath,
      timeoutSec,
      provinceCode,
      districtCode,
      periodKey,
    } = parsed.data;

    if (!baseUrl.trim()) {
      res.json({
        ok: false,
        status: 'unconfigured',
        tokenConfigured,
        message: 'กรุณาระบุ Base URL ของ HDC API (ขึ้นต้นด้วย https://) ก่อนทดสอบดึงข้อมูลรายเดือน',
      });
      return;
    }

    const cleanAuthHeader = authHeaderName.trim() || 'Authorization';
    if (!/^[A-Za-z0-9-]+$/.test(cleanAuthHeader) || FORBIDDEN_AUTH_HEADERS.has(cleanAuthHeader.toLowerCase())) {
      res.status(400).json({
        ok: false,
        status: 'error',
        tokenConfigured,
        message: `ชื่อ Auth Header "${cleanAuthHeader}" ไม่ได้รับอนุญาต กรุณาใช้เช่น Authorization หรือ x-api-key`,
      });
      return;
    }

    const cleanDataPath = responseDataPath.trim();
    if (cleanDataPath && !/^[A-Za-z0-9_.-]+$/.test(cleanDataPath)) {
      res.status(400).json({
        ok: false,
        status: 'error',
        tokenConfigured,
        message: 'รูปแบบ Response JSON Path ไม่ถูกต้อง (รองรับเฉพาะตัวอักษร ตัวเลข _ - และ . เช่น data.rows)',
      });
      return;
    }

    const [yearStr, monthStr] = periodKey.split('-');
    const yearNum = Number(yearStr);
    const beYear = String(yearNum + 543);
    const tokens = {
      province: provinceCode,
      district: districtCode,
      period: periodKey,
      year: yearStr,
      month: monthStr,
      beYear,
    };

    let resolvedUrl: URL;
    try {
      resolvedUrl = resolveHdcMonthlyUrl(baseUrl, endpointPath, tokens);
    } catch (err) {
      res.status(400).json({
        ok: false,
        status: 'error',
        tokenConfigured,
        message:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถประกอบ URL ได้ กรุณาตรวจสอบ Base URL และ Endpoint Path',
      });
      return;
    }

    if (resolvedUrl.protocol !== 'https:') {
      res.status(400).json({
        ok: false,
        status: 'error',
        tokenConfigured,
        message: 'เพื่อความปลอดภัย รองรับเฉพาะการเชื่อมต่อผ่าน https:// เท่านั้น',
      });
      return;
    }

    if (resolvedUrl.username || resolvedUrl.password) {
      res.status(400).json({
        ok: false,
        status: 'error',
        tokenConfigured,
        message: 'ไม่อนุญาตให้ฝังชื่อผู้ใช้หรือรหัสผ่านลงใน URL กรุณาใช้ตัวแปร HDC_API_TOKEN ฝั่งเซิร์ฟเวอร์',
      });
      return;
    }

    if (isBlockedHost(resolvedUrl.hostname)) {
      res.status(400).json({
        ok: false,
        status: 'error',
        tokenConfigured,
        message: 'ไม่อนุญาตให้เชื่อมต่อที่อยู่เครือข่ายภายใน (Internal/Local Host)',
      });
      return;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutSec * 1000);
    const startedAt = Date.now();
    const resolvedUrlStr = resolvedUrl.toString();

    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'User-Agent': 'donphut-elderly-dashboard/1.0',
      };
      if (process.env.HDC_API_TOKEN) {
        if (cleanAuthHeader.toLowerCase() === 'authorization') {
          headers.Authorization = `Bearer ${process.env.HDC_API_TOKEN}`;
        } else {
          headers[cleanAuthHeader] = process.env.HDC_API_TOKEN;
        }
      }

      const fetchOptions: RequestInit = {
        method: httpMethod,
        headers,
        signal: controller.signal,
        redirect: 'manual',
      };

      if (httpMethod === 'POST') {
        headers['Content-Type'] = 'application/json';
        fetchOptions.body = JSON.stringify({
          province: provinceCode,
          district: districtCode,
          period: periodKey,
          year: yearStr,
          month: monthStr,
          beYear,
        });
      }

      const response = await fetch(resolvedUrlStr, fetchOptions);
      clearTimeout(timeoutId);
      const latencyMs = Date.now() - startedAt;
      const contentType = response.headers.get('content-type') || 'unknown';

      if (response.status >= 300 && response.status < 400) {
        res.json({
          ok: false,
          status: 'error',
          httpStatus: response.status,
          latencyMs,
          resolvedUrl: resolvedUrlStr,
          contentType,
          tokenConfigured,
          message: `ปลายทางส่งกลับการเปลี่ยนเส้นทาง (HTTP ${response.status}) กรุณาระบุ Endpoint URL ปลายทางจริงโดยตรง`,
        });
        return;
      }

      const rawText = (await response.text()).slice(0, 512 * 1024);
      const rawSnippet = rawText.slice(0, 400);

      if (!response.ok) {
        res.json({
          ok: false,
          status: 'error',
          httpStatus: response.status,
          latencyMs,
          resolvedUrl: resolvedUrlStr,
          contentType,
          tokenConfigured,
          rawSnippet,
          message: `ปลายทางตอบกลับ HTTP ${response.status} กรุณาตรวจสอบเส้นทาง, พารามิเตอร์ หรือ HDC_API_TOKEN ฝั่งเซิร์ฟเวอร์`,
        });
        return;
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        res.json({
          ok: false,
          status: 'error',
          httpStatus: response.status,
          latencyMs,
          resolvedUrl: resolvedUrlStr,
          contentType,
          tokenConfigured,
          rawSnippet,
          message: `ปลายทางตอบกลับ HTTP ${response.status} แต่ไม่ใช่รูปแบบ JSON ที่อ่านได้ (${contentType})`,
        });
        return;
      }

      const extracted = extractRecordsArray(parsedJson, cleanDataPath);
      if (!extracted) {
        res.json({
          ok: false,
          status: 'error',
          httpStatus: response.status,
          latencyMs,
          resolvedUrl: resolvedUrlStr,
          contentType,
          tokenConfigured,
          rawSnippet,
          message: cleanDataPath
            ? `ไม่พบข้อมูลแบบ Array ที่ตำแหน่ง "${cleanDataPath}" ในผลลัพธ์ JSON`
            : 'ไม่พบข้อมูลแบบ Array ในผลลัพธ์ JSON (ตรวจสอบฟิลด์ Response JSON Array Path เช่น data หรือ rows)',
        });
        return;
      }

      const sampleRecords = extracted.records.slice(0, 12);
      res.json({
        ok: true,
        status: 'ok',
        httpStatus: response.status,
        latencyMs,
        resolvedUrl: resolvedUrlStr,
        contentType,
        tokenConfigured,
        recordCount: extracted.records.length,
        detectedDataPath: extracted.detectedDataPath,
        sampleRecords,
        message:
          extracted.records.length > 0
            ? `ดึงข้อมูลรอบ ${periodKey} สำเร็จ พบ ${extracted.records.length} รายการ (HTTP ${response.status}, ${latencyMs} ms)`
            : `เชื่อมต่อสำเร็จ (HTTP ${response.status}, ${latencyMs} ms) แต่ไม่พบรายการข้อมูลในรอบ ${periodKey}`,
      });
    } catch (err) {
      clearTimeout(timeoutId);
      const latencyMs = Date.now() - startedAt;
      const isAbort = err instanceof Error && err.name === 'AbortError';
      res.json({
        ok: false,
        status: 'error',
        latencyMs,
        resolvedUrl: resolvedUrlStr,
        tokenConfigured,
        message: isAbort
          ? `หมดเวลาการดึงข้อมูล (Timeout ${timeoutSec} วินาที) กรุณาเพิ่มค่า Timeout หรือตรวจสอบปลายทาง`
          : 'ไม่สามารถดึงข้อมูลจาก Custom Endpoint ที่ระบุได้ในขณะนี้',
      });
    }
  });

  app.post('/api/ai/executive-summary', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          'ยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน Settings > Secrets กรุณาตรวจสอบการตั้งค่าคีย์ก่อนสร้างรายงานอัตโนมัติ',
      });
      return;
    }

    const parsed = executiveSummaryRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'ข้อมูลสถิติที่ส่งมาไม่ครบถ้วนหรือไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง',
      });
      return;
    }

    const payload = parsed.data;
    const promptText = [
      `กรุณาจัดทำรายงานสรุปผลประจำเดือนสำหรับผู้บริหาร คปสอ.ดอนพุด จังหวัดสระบุรี`,
      `รอบรายงาน: ${payload.periodLabel}`,
      `ขอบเขตพื้นที่: ${payload.scopeLabel}`,
      ``,
      `สถิติภาพรวม (ข้อมูลรวมเชิงสถิติ ไม่มีข้อมูลส่วนบุคคล):`,
      `- ผู้สูงอายุ 60 ปีขึ้นไปทั้งหมด: ${payload.stats.totalElderly} คน`,
      `- คัดกรอง Barthel ADL แล้ว: ${payload.stats.adlScreened} คน (${payload.stats.screenedRate}%)`,
      `- ติดสังคม: ${payload.stats.adlSocial} คน | ติดบ้าน: ${payload.stats.adlHome} คน | ติดเตียง: ${payload.stats.adlBed} คน`,
      `- เบาหวานควบคุมได้: ${payload.stats.dmControlled}/${payload.stats.dmTotal} คน (${payload.stats.dmControlRate}%)`,
      `- ความดันควบคุมได้: ${payload.stats.htControlled}/${payload.stats.htTotal} คน (${payload.stats.htControlRate}%)`,
      `- แผนดูแลระยะยาว (LTC Care Plan): ${payload.stats.ltcCarePlan}/${payload.stats.ltcTarget} ราย (${payload.stats.ltcCoverageRate}%)`,
      `- กลุ่มเสี่ยงพลัดตกหกล้ม: ${payload.stats.fallRiskCount} คน | เสี่ยงซึมเศร้า/สมองเสื่อม: ${payload.stats.depressionRiskCount} คน`,
      ``,
      `ผลงานรายหน่วยบริการ (รพ.ดอนพุด และ รพ.สต. ในเครือข่าย):`,
      ...payload.units.map(
        (u) =>
          `- ${u.name} (${u.subdistrict}): ผู้สูงอายุ ${u.totalElderly} คน, คัดกรอง ${u.screenedRate}%, ติดสังคม/บ้าน/เตียง = ${u.social}/${u.home}/${u.bed}, DM คุมได้ ${u.dmControlRate}%, HT คุมได้ ${u.htControlRate}%, LTC ${u.ltcCoverageRate}%`,
      ),
      ``,
      `สรุปการแจ้งเตือนกลุ่มเสี่ยง:`,
      `- เร่งด่วน/วิกฤต (ยังไม่ปิดงาน): ${payload.alertsSummary.criticalOpen} รายการ`,
      `- เฝ้าระวัง (ยังไม่ปิดงาน): ${payload.alertsSummary.warningOpen} รายการ`,
      `- กำลังติดตามเยี่ยมบ้าน: ${payload.alertsSummary.inProgress} รายการ`,
      `- ปิดงานแล้ว: ${payload.alertsSummary.resolved} รายการ`,
      `- หมวดที่พบมาก: ${payload.alertsSummary.topCategories.map((c) => `${c.label} (${c.count})`).join(', ') || 'ไม่มีรายการ'}`,
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'คุณคือนักวิชาการสาธารณสุขอาวุโสประจำ คปสอ.ดอนพุด จังหวัดสระบุรี ทำหน้าที่เขียนรายงานสรุปสถานการณ์ผู้สูงอายุประจำเดือนสำหรับผู้บริหาร (ผอ.รพ.ดอนพุด สสอ.ดอนพุด และคณะกรรมการ คปสอ.) ด้วยภาษาไทยราชการที่กระชับ ชัดเจน ตรงประเด็น อ้างอิงตัวเลขจากข้อมูลที่ได้รับเท่านั้น ห้ามแต่งตัวเลขใหม่ และห้ามใช้ markdown headings หรือ bullet สัญลักษณ์ซับซ้อน ให้ใช้การขึ้นบรรทัดใหม่และการเรียงข้อ 1. 2. 3. ที่อ่านง่าย',
        input: promptText,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: {
                type: 'string',
                description: 'ชื่อหัวข้อรายงานประจำเดือนภาษาไทย กระชับไม่เกิน 140 ตัวอักษร',
              },
              executiveSummary: {
                type: 'string',
                description: 'บทสรุปผู้บริหาร 1-2 ย่อหน้า อ้างอิงตัวเลขสำคัญครบถ้วน',
              },
              keyTrends: {
                type: 'string',
                description: 'ประเด็นแนวโน้มสุขภาพและเปรียบเทียบผลงานราย รพ.สต. เรียงข้อ 1. 2. 3.',
              },
              priorityAreas: {
                type: 'string',
                description: 'พื้นที่และกลุ่มเสี่ยงที่ต้องเร่งติดตาม พร้อมระบุเหตุผลเชิงตัวเลข',
              },
              recommendations: {
                type: 'string',
                description: 'ข้อเสนอแนะเชิงนโยบายและการจัดสรรทรัพยากร CM/CG/กปท. เรียงข้อ 1. 2. 3. 4.',
              },
            },
            required: [
              'title',
              'executiveSummary',
              'keyTrends',
              'priorityAreas',
              'recommendations',
            ],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({
          error: 'โมเดล AI ไม่ส่งเนื้อหารายงานกลับมา กรุณาลองใหม่อีกครั้ง',
        });
        return;
      }

      const reportJson = JSON.parse(raw) as {
        title: string;
        executiveSummary: string;
        keyTrends: string;
        priorityAreas: string;
        recommendations: string;
      };

      res.json({
        title: String(reportJson.title || '').slice(0, 180),
        executiveSummary: String(reportJson.executiveSummary || '').slice(0, 4000),
        keyTrends: String(reportJson.keyTrends || '').slice(0, 3000),
        priorityAreas: String(reportJson.priorityAreas || '').slice(0, 3000),
        recommendations: String(reportJson.recommendations || '').slice(0, 3500),
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error('Gemini executive-summary error:', msg);
      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
        res.status(502).json({
          error: 'ไม่สามารถยืนยันคีย์ Gemini API ได้ กรุณาตรวจสอบคีย์ในเมนู Settings > Secrets',
        });
        return;
      }
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        res.status(429).json({
          error: 'โควตาการใช้งาน Gemini API เต็มชั่วคราว กรุณารอสักครู่แล้วลองใหม่อีกครั้ง',
        });
        return;
      }
      res.status(502).json({
        error: `เกิดข้อผิดพลาดในการสร้างรายงานด้วย AI: ${msg}`,
      });
    }
  });

  const anomalyUnitSchema = z.object({
    name: z.string().min(1).max(160),
    hcode: z.string().max(20).optional(),
    totalElderly: z.number().int().min(0),
    adlScreened: z.number().int().min(0),
    adlSocial: z.number().int().min(0),
    adlHome: z.number().int().min(0),
    adlBed: z.number().int().min(0),
    dmTotal: z.number().int().min(0),
    dmControlled: z.number().int().min(0),
    htTotal: z.number().int().min(0),
    htControlled: z.number().int().min(0),
    ltcTarget: z.number().int().min(0),
    ltcCarePlan: z.number().int().min(0),
    fallRiskCount: z.number().int().min(0).optional(),
    depressionRiskCount: z.number().int().min(0).optional(),
  });

  const anomalyRequestSchema = z.object({
    contextLabel: z.string().min(2).max(120),
    periodLabel: z.string().min(2).max(60),
    previousPeriodLabel: z.string().max(60).nullable().optional(),
    currentUnits: z.array(anomalyUnitSchema).min(1).max(20),
    previousUnits: z.array(anomalyUnitSchema).max(20).optional(),
  });

  app.post('/api/ai/anomaly-check', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          'ยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน Settings > Secrets กรุณาตรวจสอบการตั้งค่าคีย์ก่อนเรียกใช้ AI ตรวจจับความผิดปกติ',
      });
      return;
    }

    const parsed = anomalyRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'ข้อมูลสำหรับตรวจสอบความผิดปกติไม่ถูกต้องหรือไม่ครบถ้วน',
      });
      return;
    }

    const { contextLabel, periodLabel, previousPeriodLabel, currentUnits, previousUnits } =
      parsed.data;

    const prevMap = new Map<string, z.infer<typeof anomalyUnitSchema>>();
    (previousUnits || []).forEach((u) => {
      prevMap.set(u.name, u);
    });

    const lines = [
      `บริบทการตรวจสอบ: ${contextLabel}`,
      `รอบข้อมูลปัจจุบัน: ${periodLabel}`,
      previousPeriodLabel ? `รอบเปรียบเทียบ (เดือนก่อน): ${previousPeriodLabel}` : 'ไม่มีข้อมูลเดือนก่อนให้เปรียบเทียบ',
      '',
      'ข้อมูลแต่ละหน่วยบริการ (ปัจจุบัน vs เดือนก่อน):',
    ];

    currentUnits.forEach((u) => {
      const prev = prevMap.get(u.name);
      const scrRate = u.totalElderly > 0 ? ((u.adlScreened / u.totalElderly) * 100).toFixed(1) : '0.0';
      const dmRate = u.dmTotal > 0 ? ((u.dmControlled / u.dmTotal) * 100).toFixed(1) : '0.0';
      const htRate = u.htTotal > 0 ? ((u.htControlled / u.htTotal) * 100).toFixed(1) : '0.0';
      const ltcRate = u.ltcTarget > 0 ? ((u.ltcCarePlan / u.ltcTarget) * 100).toFixed(1) : '0.0';
      let line = `- ${u.name}: 60+=${u.totalElderly}, คัดกรอง=${u.adlScreened} (${scrRate}%), สังคม/บ้าน/เตียง=${u.adlSocial}/${u.adlHome}/${u.adlBed}, DMคุม=${u.dmControlled}/${u.dmTotal} (${dmRate}%), HTคุม=${u.htControlled}/${u.htTotal} (${htRate}%), LTC=${u.ltcCarePlan}/${u.ltcTarget} (${ltcRate}%)`;
      if (prev) {
        const pScr = prev.totalElderly > 0 ? ((prev.adlScreened / prev.totalElderly) * 100).toFixed(1) : '0.0';
        const pDm = prev.dmTotal > 0 ? ((prev.dmControlled / prev.dmTotal) * 100).toFixed(1) : '0.0';
        const pHt = prev.htTotal > 0 ? ((prev.htControlled / prev.htTotal) * 100).toFixed(1) : '0.0';
        line += ` | เดือนก่อน: 60+=${prev.totalElderly}, คัดกรอง=${prev.adlScreened} (${pScr}%), สังคม/บ้าน/เตียง=${prev.adlSocial}/${prev.adlHome}/${prev.adlBed}, DM=${pDm}%, HT=${pHt}%`;
      }
      lines.push(line);
    });

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'คุณคือผู้เชี่ยวชาญตรวจสอบคุณภาพข้อมูลสาธารณสุข (Data Quality Auditor) ประจำ คปสอ.ดอนพุด จังหวัดสระบุรี หน้าที่ของคุณคือตรวจจับความผิดปกติของตัวเลขผู้สูงอายุเทียบกับเกณฑ์และข้อมูลเดือนก่อน เช่น คัดกรองลดลงผิดปกติ, ติดเตียงพุ่งสูงกระโดด, ผลรวม ADL ไม่สอดคล้องกับยอดคัดกรอง, ประชากรเปลี่ยนแรงเกิน 5%, ตัวเลขเป็น 0 หรือ DM/HT เปลี่ยนเกิน 10 จุดร้อยละ ตอบเป็นภาษาไทยที่กระชับ ชัดเจน ตรงประเด็น และอ้างอิงเฉพาะตัวเลขที่ได้รับเท่านั้น',
        input: lines.join('\n'),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              overallStatus: {
                type: 'string',
                enum: ['clean', 'caution', 'critical'],
                description: 'clean = ปกติพร้อมบันทึก, caution = มีจุดควรตรวจสอบ, critical = พบความผิดปกติชัดเจนควรทบทวนก่อนบันทึก',
              },
              summary: {
                type: 'string',
                description: 'บทสรุปผลการตรวจสอบคุณภาพข้อมูล 1-2 ประโยคภาษาไทย',
              },
              findings: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    unitName: { type: 'string' },
                    field: { type: 'string' },
                    severity: { type: 'string', enum: ['critical', 'warning', 'info'] },
                    message: { type: 'string' },
                    suggestedCheck: { type: 'string' },
                  },
                  required: ['unitName', 'field', 'severity', 'message', 'suggestedCheck'],
                },
              },
            },
            required: ['overallStatus', 'summary', 'findings'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'AI ไม่ส่งผลการตรวจสอบกลับมา กรุณาลองใหม่อีกครั้ง' });
        return;
      }

      const result = JSON.parse(raw) as {
        overallStatus: 'clean' | 'caution' | 'critical';
        summary: string;
        findings: Array<{
          unitName: string;
          field: string;
          severity: 'critical' | 'warning' | 'info';
          message: string;
          suggestedCheck: string;
        }>;
      };

      res.json({
        overallStatus: result.overallStatus || 'caution',
        summary: String(result.summary || '').slice(0, 600),
        findings: Array.isArray(result.findings) ? result.findings.slice(0, 12) : [],
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error('Gemini anomaly-check error:', msg);
      res.status(502).json({
        error: `เกิดข้อผิดพลาดในการตรวจสอบข้อมูลด้วย AI: ${msg}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
