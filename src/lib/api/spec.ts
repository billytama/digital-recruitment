import { RATE_LIMIT_PER_MINUTE, type Scope } from "@/lib/api/keys";

type Schema = Record<string, unknown>;
type Param = { name: string; in?: "query" | "path"; required?: boolean; description: string; schema: Schema };
export type Endpoint = { path: string; module: "Platform" | "Productivity RO" | "SLA Network"; summary: string; scope: Scope | null; params?: Param[]; item: Schema; single?: boolean };

const str: Schema = { type: "string" };
const strN: Schema = { type: ["string", "null"] };
const int: Schema = { type: "integer" };
const num: Schema = { type: "number" };
const numN: Schema = { type: ["number", "null"] };
const bool: Schema = { type: "boolean" };
const obj = (properties: Record<string, Schema>): Schema => ({ type: "object", properties });
const list = (items: Schema): Schema => ({ type: "array", items });

const MONTH: Param = { name: "month", required: true, description: "Periode, format YYYY-MM", schema: { type: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$", example: "2026-10" } };
const EXCLUDED: Param = { name: "include_excluded", description: "true = ikutkan kategori yang di-exclude (mis. Multifinance)", schema: { type: "boolean", default: false } };
const PAGE: Param[] = [
  { name: "page", description: "Halaman, mulai dari 1", schema: { type: "integer", minimum: 1, default: 1 } },
  { name: "per_page", description: "Baris per halaman, maksimal 500", schema: { type: "integer", minimum: 1, maximum: 500, default: 100 } },
];

/** Single source for the routes, the OpenAPI file, and the page in Pengaturan → Open API. All endpoints are GET. */
export const ENDPOINTS: Endpoint[] = [
  { path: "/me", module: "Platform", summary: "Cek API key dan scope-nya", scope: null, single: true, item: obj({ name: str, scopes: list(str), rate_limit_per_minute: int }) },
  { path: "/apps", module: "Platform", summary: "Modul di platform", scope: "platform:read", item: obj({ slug: str, name: str, enabled: bool, ready: bool }) },
  { path: "/roles", module: "Platform", summary: "Role di tiap modul", scope: "platform:read", item: obj({ module: str, code: str, name: str, users: { type: ["integer", "null"] }, menus: { type: ["array", "null"], items: str } }) },
  { path: "/users", module: "Platform", summary: "User platform dan aksesnya", scope: "platform:read", params: PAGE, item: obj({ id: str, name: str, email: str, status: { type: "string", enum: ["invited", "active", "inactive", "pending"] }, is_platform_admin: bool, last_login_at: strN, access: list(obj({ module: str, role: strN, scope: strN })) }) },
  { path: "/periods", module: "Productivity RO", summary: "Periode dan statusnya", scope: "productivity:read", item: obj({ month: str, status: { type: "string", enum: ["open", "closed"] }, closed_at: strN }) },
  { path: "/productivity", module: "Productivity RO", summary: "Productivity per recruiter dalam satu bulan", scope: "productivity:read", params: [MONTH, EXCLUDED], item: obj({ recruiter_id: str, name: str, position: strN, regional: strN, so_count: int, headcount: int, weighted_need: num, target_offering: num, qualified: numN, offering: int, accepted: int, joined: int, achievement: numN, fulfillment: numN, status: str }) },
  { path: "/sales-orders", module: "Productivity RO", summary: "SO dalam satu bulan, dengan jumlah offering dan join", scope: "productivity:read", params: [MONTH, EXCLUDED, ...PAGE], item: obj({ so_no: str, so_date: strN, client: strN, position: strN, category: strN, status: { type: "string", enum: ["open", "closed", "cancel"] }, headcount: int, recruiter_id: strN, recruiter: strN, offering: int, joined: int }) },
  { path: "/fte", module: "Productivity RO", summary: "FTE per recruiter dalam satu bulan", scope: "fte:read", params: [MONTH], item: obj({ recruiter_id: str, name: str, position: strN, regional: strN, kind: str, employment_status: str, load: num, capacity: numN, fte: numN, status: { type: "string", enum: ["overload", "normal", "underload", "unknown"] }, volume: { type: ["object", "null"] } }) },
  { path: "/attendance", module: "Productivity RO", summary: "Rekap absensi per recruiter dalam satu bulan", scope: "attendance:read", params: [MONTH], item: obj({ recruiter_id: str, name: str, position: strN, regional: strN, scheduled_days: int, present_days: int, late_days: int, missing_days: int, available_days: num, by_code: { type: "object", additionalProperties: int } }) },
  { path: "/recruiters", module: "Productivity RO", summary: "Master recruiter", scope: "recruiters:read", params: [{ name: "status", description: "Saring status", schema: { type: "string", enum: ["aktif", "nonaktif"] } }], item: obj({ id: str, sim_id: strN, ors_id: strN, name: str, status: { type: "string", enum: ["aktif", "nonaktif"] }, kind: str, position: strN, regional: strN, join_date: strN, end_date: strN }) },
  { path: "/task-catalog", module: "Productivity RO", summary: "Katalog task dengan menit, periode, dan kuantitas standar", scope: "catalog:read", item: obj({ task_code: str, task: str, subtask: str, unit: strN, minutes: num, period: strN, quantity: numN, driver: str, driver_qty: numN }) },
  { path: "/slas", module: "SLA Network", summary: "Daftar SLA: klien, posisi, masa berlaku, cabang", scope: "sla:read", params: [{ name: "status", description: "Saring status", schema: { type: "string", enum: ["active", "inactive", "replaced"] } }, ...PAGE], item: obj({ sla_code: str, sla_number: strN, client: strN, entity: strN, job_title: str, service_type: strN, status: str, approval_status: str, start_date: strN, end_date: strN, branches: list(str), updated_at: str }) },
];

const ERROR = { description: "Gagal", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } };

export function openApi(siteUrl: string) {
  return {
    openapi: "3.1.0",
    info: {
      title: "Digital Recruitment API",
      version: "1.0.0",
      description: `API hanya-baca untuk Digital Recruitment, Productivity RO, dan SLA Network. API key dibuat Admin di Pengaturan → Open API. Batas ${RATE_LIMIT_PER_MINUTE} request per menit per key. Nama kandidat dan NIK tidak pernah dikirim.`,
    },
    servers: [{ url: `${siteUrl}/api/v1` }],
    security: [{ bearerAuth: [] }, { apiKeyHeader: [] }],
    tags: [...new Set(ENDPOINTS.map((e) => e.module))].map((name) => ({ name })),
    paths: Object.fromEntries(ENDPOINTS.map((e) => [e.path, {
      get: {
        tags: [e.module],
        summary: e.summary,
        operationId: `get${e.path.replace(/(^|[/-])(\w)/g, (_, __, c: string) => c.toUpperCase())}`,
        description: e.scope ? `Butuh scope \`${e.scope}\`.` : "Semua API key yang aktif boleh memakai endpoint ini.",
        ...(e.params ? { parameters: e.params.map((p) => ({ in: "query", required: false, ...p })) } : {}),
        responses: {
          "200": { description: "Berhasil", content: { "application/json": { schema: { type: "object", required: ["data", "meta"], properties: { data: e.single ? e.item : { type: "array", items: e.item }, meta: { type: "object" } } } } } },
          ...(e.params ? { "400": ERROR } : {}), "401": ERROR, ...(e.scope ? { "403": ERROR } : {}), "429": ERROR, "502": ERROR,
        },
      },
    }])),
    components: {
      securitySchemes: { bearerAuth: { type: "http", scheme: "bearer" }, apiKeyHeader: { type: "apiKey", in: "header", name: "X-API-Key" } },
      schemas: { Error: { type: "object", required: ["error"], properties: { error: { type: "object", required: ["code", "message"], properties: { code: { type: "string" }, message: { type: "string" } } } } } },
    },
  };
}
