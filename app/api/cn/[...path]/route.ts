import { createHash, createHmac, timingSafeEqual, randomUUID } from "node:crypto"
import { NextRequest, NextResponse } from "next/server.js"

export const runtime = "nodejs"

type Role = "admin" | "indumil" | "sanidad"
type Account = { id: string; display_name: string; role: Role; session_version: number; is_active?: boolean }
type Context = { params: Promise<{ path: string[] }> }

const bucket = "certificar-norte-certificados"
const cookieName = "cn_session"
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const filePath = /^clientes\/[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.pdf$/i
const warningDays = Math.min(90, Math.max(1, Number(process.env.NEXT_PUBLIC_CN_WARNING_DAYS) || 15))

function settings() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "")
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) throw new Error("Falta configurar el acceso seguro a Supabase.")
  return { url, key }
}

function reply(message: string, status: number, code?: string) {
  return NextResponse.json({ message, code }, { status, headers: { "Cache-Control": "no-store" } })
}

function sameOrigin(request: NextRequest) {
  return request.headers.get("origin") === request.nextUrl.origin
}

function seal(id: string, version: number, expires: number) {
  const { key } = settings()
  const payload = `${id}.${version}.${expires}`
  const signature = createHmac("sha256", key).update(`cn-session-v1:${payload}`).digest("base64url")
  return `${payload}.${signature}`
}

function unseal(value: string | undefined) {
  if (!value) return null
  const match = value.match(/^([0-9a-f-]{36})\.(\d+)\.(\d{10})\.([A-Za-z0-9_-]{43})$/i)
  if (!match || !uuid.test(match[1]) || Number(match[3]) <= Date.now() / 1000) return null
  const expected = seal(match[1], Number(match[2]), Number(match[3])).split(".")[3]
  return timingSafeEqual(Buffer.from(expected), Buffer.from(match[4])) ? { id: match[1], version: Number(match[2]) } : null
}

async function upstream(path: string, init: RequestInit = {}, actor?: string) {
  const { url, key } = settings()
  const headers = new Headers(init.headers)
  headers.set("apikey", key)
  if (key.startsWith("eyJ")) headers.set("Authorization", `Bearer ${key}`)
  if (actor) headers.set("x-cn-actor", actor)
  return fetch(`${url}${path}`, { ...init, headers, cache: "no-store" })
}

async function account(request: NextRequest): Promise<Account | null> {
  const session = unseal(request.cookies.get(cookieName)?.value)
  if (!session) return null
  const result = await upstream(`/rest/v1/cn_staff_accounts?select=id,display_name,role,is_active,session_version&id=eq.${session.id}&limit=1`)
  if (!result.ok) throw new Error("No se pudo verificar la sesión.")
  const user = ((await result.json()) as Account[])[0]
  return user?.is_active && user.session_version === session.version ? user : null
}

async function input(request: NextRequest) {
  const raw = await request.text()
  if (raw.length > 16000) throw new Error("La solicitud es demasiado grande.")
  return JSON.parse(raw) as Record<string, unknown>
}

function fields(source: Record<string, unknown>, names: string[]) {
  return Object.fromEntries(names.filter(name => Object.hasOwn(source, name)).map(name => [name, source[name]]))
}

const date = /^\d{4}-\d{2}-\d{2}$/
const carry = /^(porte_civil|seguridad_privada)$/
const aptitude = /^(APTO|NO APTO)$/
function bogotaToday() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date())
  const p = Object.fromEntries(parts.map(part => [part.type, part.value]))
  return `${p.year}-${p.month}-${p.day}`
}
function dayAfter(days: number) {
  const base = new Date(`${bogotaToday()}T12:00:00Z`)
  base.setUTCDate(base.getUTCDate() + days)
  return base.toISOString().slice(0, 10)
}
async function countRows(table: string, filter = "") {
  const result = await upstream(`/rest/v1/${table}?select=id${filter}`, { method: "HEAD", headers: { Prefer: "count=exact" } })
  if (!result.ok) throw new Error("No se pudieron consultar las estadísticas.")
  return Number(result.headers.get("content-range")?.split("/")[1] || 0)
}

async function relay(path: string, init: RequestInit = {}, actor?: string) {
  const result = await upstream(path, init, actor)
  return new NextResponse(await result.text(), {
    status: result.status,
    headers: { "Content-Type": result.headers.get("content-type") || "application/json", "Cache-Control": "private, no-store", ...(result.headers.get("content-range") ? { "Content-Range": result.headers.get("content-range")! } : {}) },
  })
}

async function handle(request: NextRequest, context: Context) {
  try {
    const { path } = await context.params
    const route = path.join("/")
    const method = request.method
    if (method !== "GET" && !sameOrigin(request)) return reply("Origen no autorizado.", 403)

    if (route === "session") {
      if (method === "DELETE") {
        const result = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } })
        result.cookies.delete(cookieName)
        return result
      }
      if (method === "GET") {
        const current = await account(request)
        return current ? NextResponse.json({ id: current.id, display_name: current.display_name, role: current.role }, { headers: { "Cache-Control": "private, no-store" } }) : reply("Ingresa para continuar.", 401)
      }
      if (method === "POST") {
        const data = await input(request)
        const username = typeof data.username === "string" ? data.username.trim().toLowerCase() : ""
        const password = typeof data.password === "string" ? data.password : ""
        if (!/^(admin|indumil|sanidad)$/.test(username) || !password) return reply("Usuario o contraseña incorrectos.", 401)
        const address = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown"
        const fingerprint = createHash("sha256").update(`${address}:${username}`).digest("hex")
        const login = await upstream("/rest/v1/rpc/cn_login", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ p_username: username, p_password: password, p_fingerprint: fingerprint }),
        })
        if (!login.ok) return reply("No se pudo iniciar sesión.", 503)
        const user = ((await login.json()) as Account[])[0]
        if (!user) return reply("Usuario o contraseña incorrectos.", 401)
        const expires = Math.floor(Date.now() / 1000) + 8 * 60 * 60
        const result = NextResponse.json({ id: user.id, display_name: user.display_name, role: user.role }, { headers: { "Cache-Control": "private, no-store" } })
        result.cookies.set(cookieName, seal(user.id, user.session_version, expires), {
          httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", expires: new Date(expires * 1000),
        })
        return result
      }
      return reply("Método no permitido.", 405)
    }

    const current = await account(request)
    if (!current) return reply("Ingresa para continuar.", 401)
    const admin = current.role === "admin"

    if (route === "upload-ticket" && method === "POST") {
      if (!admin) return reply("Sin permiso para registrar certificados.", 403)
      const { clientId, certificateId } = await input(request)
      if (typeof clientId !== "string" || !uuid.test(clientId)) return reply("Cliente inválido.", 400)
      if (certificateId !== undefined && (typeof certificateId !== "string" || !uuid.test(certificateId))) return reply("Certificado inválido.", 400)
      const client = await upstream(`/rest/v1/cn_clients?select=id&id=eq.${clientId}&limit=1`)
      if (!client.ok || ((await client.json()) as unknown[]).length !== 1) return reply("Cliente no encontrado.", 404)
      const id = typeof certificateId === "string" ? certificateId : randomUUID()
      if (certificateId) {
        const existing = await upstream(`/rest/v1/cn_certificates?select=id&client_id=eq.${clientId}&id=eq.${id}&limit=1`)
        if (!existing.ok || ((await existing.json()) as unknown[]).length !== 1) return reply("Certificado no encontrado.", 404)
      }
      const file = `clientes/${clientId}/${id}/${randomUUID()}.pdf`
      const signed = await upstream(`/storage/v1/object/upload/sign/${bucket}/${file}`, { method: "POST" })
      if (!signed.ok) return reply("No se pudo preparar la subida del PDF.", 502)
      const ticket = await signed.json() as { token?: string }
      if (!ticket.token) return reply("No se pudo preparar la subida del PDF.", 502)
      const { url } = settings()
      return NextResponse.json({ id, path: file, url: `${url}/storage/v1/object/upload/sign/${bucket}/${file}?token=${encodeURIComponent(ticket.token)}` })
    }

    if (route === "file" && method === "GET") {
      const file = request.nextUrl.searchParams.get("path") || ""
      const action = request.nextUrl.searchParams.get("action") === "download" ? "DOWNLOAD" : "OPEN"
      if (!filePath.test(file)) return reply("PDF inválido.", 400)
      const record = await upstream(`/rest/v1/cn_certificates?select=id,certificate_number&file_path=eq.${encodeURIComponent(file)}&limit=1`)
      if (!record.ok) return reply("Certificado no encontrado.", 404)
      const matches = await record.json() as { id: string; certificate_number: string }[]
      if (matches.length !== 1) return reply("Certificado no encontrado.", 404)
      const filename = matches[0].certificate_number.replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 80) || "certificado"
      const range = request.headers.get("range")
      if (range && !/^bytes=(\d+-\d*|-\d+)$/.test(range)) return reply("Rango de PDF inválido.", 416)
      const pdf = await upstream(`/storage/v1/object/authenticated/${bucket}/${file}`, { headers: range ? { Range: range } : {} })
      if (!pdf.ok || !pdf.body) return reply("No se pudo abrir el PDF. Comprueba que el archivo exista en Storage.", pdf.status === 404 ? 404 : pdf.status === 416 ? 416 : 502)
      const audit = await upstream("/rest/v1/cn_audit_logs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ actor_id: current.id, entity: "cn_certificates", record_id: matches[0].id, action }) })
      if (!audit.ok) return reply("No se pudo auditar el acceso.", 502)
      return new NextResponse(pdf.body, {
        status: pdf.status,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `${action === "DOWNLOAD" ? "attachment" : "inline"}; filename="${filename}.pdf"`,
          "Cache-Control": "private, no-store",
          "Accept-Ranges": "bytes",
          ...(pdf.headers.get("content-range") ? { "Content-Range": pdf.headers.get("content-range")! } : {}),
          ...(pdf.headers.get("content-length") ? { "Content-Length": pdf.headers.get("content-length")! } : {}),
          "X-Content-Type-Options": "nosniff",
        },
      })
    }

    if (route === "rest/v1/cn_profiles" && method === "GET") {
      return relay("/rest/v1/cn_staff_accounts?select=id,display_name,role&order=display_name.asc")
    }

    if (route === "staff") {
      if (!admin) return reply("Sin permiso para administrar cuentas.", 403)
      if (method === "GET") return relay("/rest/v1/cn_staff_accounts?select=id,username,display_name,role,is_active,last_login_at,failed_attempts,blocked_until,created_at&order=role.asc")
      if (method !== "PATCH") return reply("Método no permitido.", 405)
      const id = request.nextUrl.searchParams.get("id") || ""
      if (!uuid.test(id)) return reply("Cuenta inválida.", 400)
      const data = await input(request)
      const selected = await upstream(`/rest/v1/cn_staff_accounts?select=id,role&id=eq.${id}&limit=1`)
      if (!selected.ok) return reply("No se pudo consultar la cuenta.", 502)
      const target = ((await selected.json()) as { id: string; role: Role }[])[0]
      if (!target || target.role === "admin") return reply("Esta cuenta requiere un procedimiento administrativo.", 403)
      if (typeof data.password === "string") {
        if (data.password.length < 12 || data.password.length > 128) return reply("La contraseña debe tener entre 12 y 128 caracteres.", 400)
        const reset = await upstream("/rest/v1/rpc/cn_reset_staff_password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ p_id: id, p_password: data.password }) }, current.id)
        return reset.ok ? NextResponse.json({ ok: true }) : reply("No se pudo restablecer la contraseña.", 502)
      }
      const changes: Record<string, unknown> = {}
      if (typeof data.is_active === "boolean") changes.is_active = data.is_active
      if (data.unlock === true) { changes.failed_attempts = 0; changes.blocked_until = null }
      if (!Object.keys(changes).length) return reply("No hay cambios válidos.", 400)
      return relay(`/rest/v1/cn_staff_accounts?id=eq.${id}`, { method: "PATCH", headers: { "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify(changes) }, current.id)
    }

    if (route === "audit" && method === "GET") {
      if (!admin) return reply("Sin permiso para consultar auditoría.", 403)
      return relay("/rest/v1/cn_audit_logs?select=id,actor_id,entity,record_id,action,changed_fields,created_at&order=created_at.desc&limit=100")
    }

    if (route === "cleanup-client" && method === "POST") {
      if (!admin) return reply("Sin permiso para modificar clientes.", 403)
      const { id } = await input(request)
      if (typeof id !== "string" || !uuid.test(id)) return reply("Cliente inválido.", 400)
      const cutoff = new Date(Date.now() - 10 * 60 * 1000).toISOString()
      const result = await upstream(`/rest/v1/cn_clients?id=eq.${id}&created_by=eq.${current.id}&created_at=gte.${encodeURIComponent(cutoff)}`, { method: "DELETE", headers: { Prefer: "return=representation" } }, current.id)
      if (!result.ok) return reply("El cliente no se pudo retirar; conserva su ficha para reintentar.", 409)
      const rows = await result.json() as unknown[]
      return rows.length ? NextResponse.json({ ok: true }) : reply("El cliente ya no está disponible para limpieza.", 409)
    }

    if (route === "summary" && method === "GET") {
      const today = bogotaToday(), soon = dayAfter(warningDays)
      const base = "&archived_at=is.null"
      const [clients, certificates, currentCount, soonCount, expiredCount, apt, unfit, civil, privateCount, month, recent] = await Promise.all([
        countRows("cn_clients"), countRows("cn_certificates"),
        countRows("cn_certificates", `${base}&expires_on=gt.${soon}`),
        countRows("cn_certificates", `${base}&expires_on=gte.${today}&expires_on=lte.${soon}`),
        countRows("cn_certificates", `${base}&expires_on=lt.${today}`),
        countRows("cn_certificates", `${base}&aptitude_result=eq.APTO`),
        countRows("cn_certificates", `${base}&aptitude_result=eq.NO%20APTO`),
        countRows("cn_certificates", `${base}&carry_type=eq.porte_civil`),
        countRows("cn_certificates", `${base}&carry_type=eq.seguridad_privada`),
        countRows("cn_certificates", `&created_at=gte.${today.slice(0, 7)}-01T00:00:00-05:00`),
        upstream("/rest/v1/cn_certificates?select=id,certificate_number,created_at,cn_clients(full_name)&order=created_at.desc&limit=5").then(async r => r.ok ? r.json() : []),
      ])
      const monthStart = new Date(`${today.slice(0, 7)}-01T12:00:00Z`)
      const months = await Promise.all(Array.from({ length: 6 }, async (_, index) => {
        const start = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() - 5 + index, 1))
        const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1))
        const startDate = start.toISOString().slice(0, 10)
        const endDate = end.toISOString().slice(0, 10)
        return { month: startDate.slice(0, 7), count: await countRows("cn_certificates", `&created_at=gte.${startDate}T00:00:00-05:00&created_at=lt.${endDate}T00:00:00-05:00`) }
      }))
      return NextResponse.json({ clients, certificates, current: currentCount, soon: soonCount, expired: expiredCount, apt, unfit, civil, private: privateCount, month, months, recent }, { headers: { "Cache-Control": "private, no-store" } })
    }

    if (route === "records" && method === "GET") {
      const source = request.nextUrl.searchParams
      const page = Math.max(1, Math.min(100000, Number(source.get("page")) || 1))
      const size = 20
      const query = new URLSearchParams({ select: "id,client_id,certificate_number,certificate_type,issued_on,expires_on,notes,file_path,archived_at,created_at,created_by,aptitude_result,carry_type,cn_clients(full_name,document_number,phone,created_at)", limit: String(size), offset: String((page - 1) * size) })
      const textSearch = (source.get("q") || "").trim()
      if (textSearch) {
        if (textSearch.length > 80 || !/^[\p{L}\p{N} .-]+$/u.test(textSearch)) return reply("Búsqueda inválida.", 400)
        query.set("select", query.get("select")!.replace("cn_clients(", "cn_clients!inner("))
        const digits = textSearch.replace(/\D/g, "")
        query.set("cn_clients.or", digits ? `(full_name.ilike.*${textSearch}*,document_number.ilike.*${digits}*)` : `(full_name.ilike.*${textSearch}*)`)
      }
      const number = source.get("number")?.trim()
      if (number) {
        if (!/^[\p{L}\p{N} .-]{1,80}$/u.test(number)) return reply("Número inválido.", 400)
        query.set("certificate_number", `ilike.*${number}*`)
      }
      const type = source.get("carry")
      if (type) { if (!carry.test(type)) return reply("Tipo inválido.", 400); query.set("carry_type", `eq.${type}`) }
      const result = source.get("result")
      if (result) { if (!aptitude.test(result)) return reply("Resultado inválido.", 400); query.set("aptitude_result", `eq.${result}`) }
      for (const [sourceName, column, operator] of [["issuedFrom", "issued_on", "gte"], ["issuedTo", "issued_on", "lte"], ["expiryFrom", "expires_on", "gte"], ["expiryTo", "expires_on", "lte"]]) {
        const value = source.get(sourceName)
        if (value) { if (!date.test(value)) return reply("Fecha inválida.", 400); query.append(column, `${operator}.${value}`) }
      }
      const state = source.get("state")
      if (state && !["Vigente", "Próximo a vencer", "Vencido"].includes(state)) return reply("Estado inválido.", 400)
      if (state) {
        query.set("archived_at", "is.null")
        if (state === "Vigente") query.append("expires_on", `gt.${dayAfter(warningDays)}`)
        if (state === "Próximo a vencer") { query.append("expires_on", `gte.${bogotaToday()}`); query.append("expires_on", `lte.${dayAfter(warningDays)}`) }
        if (state === "Vencido") query.append("expires_on", `lt.${bogotaToday()}`)
      }
      const sort = source.get("sort")
      query.set("order", ["issued_on.desc", "issued_on.asc", "expires_on.asc", "expires_on.desc", "created_at.asc"].includes(sort || "") ? sort! : "created_at.desc")
      const resultRows = await upstream(`/rest/v1/cn_certificates?${query}`, { headers: { Prefer: "count=exact" } })
      if (!resultRows.ok) return reply("No se pudieron consultar los certificados.", 502)
      return NextResponse.json({ items: await resultRows.json(), total: Number(resultRows.headers.get("content-range")?.split("/")[1] || 0) }, { headers: { "Cache-Control": "private, no-store" } })
    }

    if (route === "rest/v1/cn_clients" || route === "rest/v1/cn_certificates") {
      const table = route.slice("rest/v1/".length)
      if (method === "GET") {
        const query = new URLSearchParams()
        query.set("select", table === "cn_clients"
          ? "id,full_name,document_number,phone,created_at,cn_certificates(count)"
          : "id,client_id,certificate_number,certificate_type,issued_on,expires_on,notes,file_path,archived_at,created_at,created_by,aptitude_result,carry_type,cn_clients(full_name,document_number,phone,created_at)")
        for (const name of table === "cn_clients" ? ["or", "document_number", "order", "limit"] : ["client_id", "certificate_number", "carry_type", "aptitude_result", "issued_on", "expires_on", "archived_at", "order", "limit", "offset"]) {
          const value = request.nextUrl.searchParams.get(name)
          if (value) query.set(name, value)
        }
        if (table === "cn_certificates") {
          const limit = Math.min(500, Math.max(1, Number(request.nextUrl.searchParams.get("limit")) || 100))
          const offset = Math.max(0, Number(request.nextUrl.searchParams.get("offset")) || 0)
          query.set("limit", String(limit)); query.set("offset", String(offset))
        }
        return relay(`/${route}?${query}`, { headers: { Prefer: "count=exact" } })
      }
      if (!admin) return reply("Sin permiso para modificar registros.", 403)
      if (method !== "POST" && method !== "PATCH") return reply("Método no permitido.", 405)
      const id = request.nextUrl.searchParams.get("id") || ""
      if (method === "PATCH" && (!id.startsWith("eq.") || !uuid.test(id.slice(3)))) return reply("Registro inválido.", 400)
      const data = await input(request)
      const allowed = table === "cn_clients" ? ["full_name", "document_number", "phone"] : ["certificate_number", "certificate_type", "issued_on", "notes", "archived_at", "aptitude_result", "carry_type", "file_path"]
      if (table === "cn_certificates" && method === "POST") allowed.push("id", "client_id", "file_path")
      if (table === "cn_certificates" && method === "POST") {
        if (typeof data.file_path !== "string" || !filePath.test(data.file_path) || typeof data.client_id !== "string" || !uuid.test(data.client_id) || typeof data.id !== "string" || !uuid.test(data.id)) return reply("Certificado inválido.", 400)
      }
      if (table === "cn_certificates" && method === "PATCH" && data.file_path) {
        if (typeof data.file_path !== "string" || !filePath.test(data.file_path) || !data.file_path.includes(`/${id.slice(3)}/`)) return reply("PDF inválido.", 400)
      }
      if (table === "cn_certificates" && data.file_path) {
        const pdf = await upstream(`/storage/v1/object/authenticated/${bucket}/${data.file_path}`, { headers: { Range: "bytes=0-4" } })
        if (!pdf.ok || !Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).equals(Buffer.from("%PDF-"))) return reply("El archivo no es un PDF válido.", 400)
      }
      const body = { ...fields(data, allowed), ...(method === "POST" ? { created_by: current.id } : {}) }
      const returnColumns = table === "cn_clients" ? "id,full_name,document_number,phone,created_at" : "id,client_id,certificate_number,certificate_type,issued_on,expires_on,notes,file_path,archived_at,created_at,created_by,aptitude_result,carry_type"
      return relay(`/${route}?select=${returnColumns}${method === "PATCH" ? `&id=eq.${id.slice(3)}` : ""}`, {
        method, headers: { "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify(body),
      }, current.id)
    }

    if (route.startsWith(`storage/v1/object/${bucket}/`) && method === "DELETE") {
      if (!admin) return reply("Sin permiso para borrar PDF.", 403)
      const file = route.slice(`storage/v1/object/${bucket}/`.length)
      if (!filePath.test(file)) return reply("PDF inválido.", 400)
      const record = await upstream(`/rest/v1/cn_certificates?select=id&file_path=eq.${encodeURIComponent(file)}&limit=1`)
      if (!record.ok || ((await record.json()) as unknown[]).length !== 0) return reply("PDF asociado a un certificado.", 409)
      return relay(`/${route}`, { method: "DELETE" }, current.id)
    }

    return reply("Ruta no disponible.", 404)
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error interno."
    return reply(message === "fetch failed" ? "No hay conexión con la base de datos. Avisa al administrador." : message, 503)
  }
}

export const GET = handle
export const POST = handle
export const PATCH = handle
export const DELETE = handle
