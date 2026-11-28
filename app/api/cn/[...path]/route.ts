import { createHmac, timingSafeEqual, randomUUID } from "node:crypto"
import { NextRequest, NextResponse } from "next/server.js"

export const runtime = "nodejs"

type Role = "admin" | "indumil" | "sanidad"
type Account = { id: string; display_name: string; role: Role }
type Context = { params: Promise<{ path: string[] }> }

const bucket = "certificar-norte-certificados"
const cookieName = "cn_session"
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const filePath = /^clientes\/[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.pdf$/i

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

function seal(id: string, expires: number) {
  const { key } = settings()
  const payload = `${id}.${expires}`
  const signature = createHmac("sha256", key).update(`cn-session-v1:${payload}`).digest("base64url")
  return `${payload}.${signature}`
}

function unseal(value: string | undefined) {
  if (!value) return null
  const match = value.match(/^([0-9a-f-]{36})\.(\d{10})\.([A-Za-z0-9_-]{43})$/i)
  if (!match || !uuid.test(match[1]) || Number(match[2]) <= Date.now() / 1000) return null
  const expected = seal(match[1], Number(match[2])).split(".")[2]
  return timingSafeEqual(Buffer.from(expected), Buffer.from(match[3])) ? match[1] : null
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
  const id = unseal(request.cookies.get(cookieName)?.value)
  if (!id) return null
  const result = await upstream(`/rest/v1/cn_staff_accounts?select=id,display_name,role&id=eq.${id}&limit=1`)
  if (!result.ok) throw new Error("No se pudo verificar la sesión.")
  return ((await result.json()) as Account[])[0] || null
}

async function input(request: NextRequest) {
  const raw = await request.text()
  if (raw.length > 16000) throw new Error("La solicitud es demasiado grande.")
  return JSON.parse(raw) as Record<string, unknown>
}

function fields(source: Record<string, unknown>, names: string[]) {
  return Object.fromEntries(names.filter(name => Object.hasOwn(source, name)).map(name => [name, source[name]]))
}

async function relay(path: string, init: RequestInit = {}, actor?: string) {
  const result = await upstream(path, init, actor)
  return new NextResponse(await result.text(), {
    status: result.status,
    headers: { "Content-Type": result.headers.get("content-type") || "application/json", "Cache-Control": "no-store" },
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
        return current ? NextResponse.json(current, { headers: { "Cache-Control": "no-store" } }) : reply("Ingresa para continuar.", 401)
      }
      if (method === "POST") {
        const data = await input(request)
        const username = typeof data.username === "string" ? data.username.trim().toLowerCase() : ""
        const password = typeof data.password === "string" ? data.password : ""
        if (!/^(admin|indumil|sanidad)$/.test(username) || !password) return reply("Usuario o contraseña incorrectos.", 401)
        const login = await upstream("/rest/v1/rpc/cn_login", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ p_username: username, p_password: password }),
        })
        if (!login.ok) return reply("No se pudo iniciar sesión.", 503)
        const user = ((await login.json()) as Account[])[0]
        if (!user) return reply("Usuario o contraseña incorrectos.", 401)
        const expires = Math.floor(Date.now() / 1000) + 8 * 60 * 60
        const result = NextResponse.json(user, { headers: { "Cache-Control": "no-store" } })
        result.cookies.set(cookieName, seal(user.id, expires), {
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
      const { clientId } = await input(request)
      if (typeof clientId !== "string" || !uuid.test(clientId)) return reply("Cliente inválido.", 400)
      const client = await upstream(`/rest/v1/cn_clients?select=id&id=eq.${clientId}&limit=1`)
      if (!client.ok || ((await client.json()) as unknown[]).length !== 1) return reply("Cliente no encontrado.", 404)
      const id = randomUUID()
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
      if (!filePath.test(file)) return reply("PDF inválido.", 400)
      const record = await upstream(`/rest/v1/cn_certificates?select=id&file_path=eq.${encodeURIComponent(file)}&limit=1`)
      if (!record.ok || ((await record.json()) as unknown[]).length !== 1) return reply("Certificado no encontrado.", 404)
      const signed = await upstream(`/storage/v1/object/sign/${bucket}/${file}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expiresIn: 60 }),
      })
      if (!signed.ok) return reply("No se pudo abrir el PDF.", 502)
      const data = await signed.json() as { signedURL?: string; signedUrl?: string }
      const relative = data.signedURL || data.signedUrl
      if (!relative) return reply("No se pudo abrir el PDF.", 502)
      return NextResponse.json({ url: new URL(relative, settings().url).toString() }, { headers: { "Cache-Control": "no-store" } })
    }

    if (route === "rest/v1/cn_profiles" && method === "GET") {
      return relay("/rest/v1/cn_staff_accounts?select=id,display_name,role&order=display_name.asc")
    }

    if (route === "rest/v1/cn_clients" || route === "rest/v1/cn_certificates") {
      const table = route.slice("rest/v1/".length)
      if (method === "GET") {
        const query = new URLSearchParams()
        query.set("select", table === "cn_clients"
          ? "id,full_name,document_number,phone,cn_certificates(count)"
          : "id,client_id,certificate_number,certificate_type,issued_on,expires_on,notes,file_path,archived_at,created_at,created_by")
        for (const name of table === "cn_clients" ? ["or", "document_number", "order", "limit"] : ["client_id", "order"]) {
          const value = request.nextUrl.searchParams.get(name)
          if (value) query.set(name, value)
        }
        return relay(`/${route}?${query}`)
      }
      if (!admin) return reply("Sin permiso para modificar registros.", 403)
      if (method !== "POST" && method !== "PATCH") return reply("Método no permitido.", 405)
      const id = request.nextUrl.searchParams.get("id") || ""
      if (method === "PATCH" && (!id.startsWith("eq.") || !uuid.test(id.slice(3)))) return reply("Registro inválido.", 400)
      const data = await input(request)
      const allowed = table === "cn_clients" ? ["full_name", "document_number", "phone"] : ["certificate_number", "certificate_type", "issued_on", "expires_on", "notes", "archived_at"]
      if (table === "cn_certificates" && method === "POST") allowed.push("id", "client_id", "file_path")
      const body = { ...fields(data, allowed), ...(method === "POST" ? { created_by: current.id } : {}) }
      const returnColumns = table === "cn_clients" ? "id,full_name,document_number,phone" : "id,client_id,certificate_number,certificate_type,issued_on,expires_on,notes,file_path,archived_at,created_at,created_by"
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
    return reply(error instanceof Error ? error.message : "Error interno.", 503)
  }
}

export const GET = handle
export const POST = handle
export const PATCH = handle
export const DELETE = handle
