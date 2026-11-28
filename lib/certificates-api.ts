export type Role = "admin" | "indumil" | "sanidad"
export type Profile = { id: string; display_name: string; role: Role }
export type Client = { id: string; full_name: string; document_number: string; phone: string; cn_certificates?: { count: number }[] }
export type Certificate = { id: string; client_id: string; certificate_number: string; certificate_type: string; issued_on: string; expires_on: string | null; notes: string | null; file_path: string; archived_at: string | null; created_at: string; created_by: string }
type Session = { access_token: string; refresh_token: string; expires_at: number }

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "")
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const bucket = "certificar-norte-certificados"
const sessionKey = "cn-session"
let refreshing: Promise<Session> | null = null

export function configured() { return Boolean(url && key) }
export function savedSession(): Session | null {
  try { return JSON.parse(localStorage.getItem(sessionKey) || "null") } catch { return null }
}
export function signOut() { localStorage.removeItem(sessionKey) }
export function normalizeDocument(value: string) { return value.replace(/[\s.\-]/g, "") }

async function response(path: string, init: RequestInit = {}, authenticated = true): Promise<Response> {
  if (!url || !key) throw new Error("Falta configurar Supabase.")
  let session = savedSession()
  if (authenticated && !session) throw new Error("Ingresa para continuar.")
  if (authenticated && session?.expires_at && Date.now() / 1000 > session.expires_at - 60) {
    refreshing ??= (async () => {
      const refreshed = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
        method: "POST", headers: { apikey: key, "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: session.refresh_token }),
      })
      if (!refreshed.ok) { signOut(); throw new Error("La sesión caducó. Ingresa de nuevo.") }
      const data = await refreshed.json()
      const next = { access_token: data.access_token, refresh_token: data.refresh_token, expires_at: Math.floor(Date.now() / 1000) + data.expires_in }
      localStorage.setItem(sessionKey, JSON.stringify(next))
      return next
    })()
    try { session = await refreshing } finally { refreshing = null }
  }
  const result = await fetch(`${url}${path}`, {
    ...init,
    headers: { apikey: key, ...(authenticated ? { Authorization: `Bearer ${session?.access_token}` } : {}), ...init.headers },
  })
  if (!result.ok) {
    const data = await result.json().catch(() => ({}))
    throw Object.assign(new Error(data.message || data.error_description || `Error ${result.status}`), { code: data.code, status: result.status })
  }
  return result
}

async function json<T>(path: string, init: RequestInit = {}): Promise<T> {
  return response(path, { ...init, headers: { "Content-Type": "application/json", ...init.headers } }).then(r => r.json())
}

export function loginEmail(username: string) {
  const value = username.trim().toLowerCase()
  if (!["admin", "indumil", "sanidad"].includes(value)) throw new Error("Usuario no autorizado.")
  return `${value}@certificarnorte.invalid`
}

export async function signIn(username: string, password: string) {
  if (!url || !key) throw new Error("Falta configurar Supabase.")
  const result = await response("/auth/v1/token?grant_type=password", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: loginEmail(username), password }),
  }, false)
  const data = await result.json()
  localStorage.setItem(sessionKey, JSON.stringify({ access_token: data.access_token, refresh_token: data.refresh_token, expires_at: Math.floor(Date.now() / 1000) + data.expires_in }))
  return profile(data.user.id)
}

export async function profile(id: string): Promise<Profile> {
  const rows = await json<Profile[]>(`/rest/v1/cn_profiles?select=id,display_name,role&id=eq.${encodeURIComponent(id)}`)
  if (!rows[0]) { signOut(); throw new Error("Esta cuenta no tiene un rol autorizado.") }
  return rows[0]
}

export async function profiles(): Promise<Profile[]> {
  return json<Profile[]>("/rest/v1/cn_profiles?select=id,display_name,role")
}

export async function currentProfile(): Promise<Profile | null> {
  const session = savedSession()
  if (!session) return null
  const result = await response("/auth/v1/user")
  const user = await result.json()
  return profile(user.id)
}

export async function searchClients(term: string): Promise<Client[]> {
  const q = term.trim().replace(/[^\p{L}\p{N} ]/gu, "")
  const filter = q ? `&or=(full_name.ilike.*${encodeURIComponent(q)}*,document_number.ilike.*${encodeURIComponent(normalizeDocument(q))}*)` : ""
  return json<Client[]>(`/rest/v1/cn_clients?select=id,full_name,document_number,phone,cn_certificates(count)${filter}&order=full_name.asc&limit=30`)
}

export async function findDocument(document: string): Promise<Client | null> {
  const rows = await json<Client[]>(`/rest/v1/cn_clients?select=id,full_name,document_number,phone,cn_certificates(count)&document_number=eq.${encodeURIComponent(normalizeDocument(document))}&limit=1`)
  return rows[0] || null
}

export async function createClient(data: Pick<Client, "full_name" | "document_number" | "phone">): Promise<Client> {
  const rows = await json<Client[]>("/rest/v1/cn_clients?select=id,full_name,document_number,phone", {
    method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(data),
  })
  return rows[0]
}

export async function updateClient(id: string, data: Pick<Client, "full_name" | "document_number" | "phone">) {
  await json<Client[]>(`/rest/v1/cn_clients?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(data),
  })
}

export async function certificates(clientId: string): Promise<Certificate[]> {
  return json<Certificate[]>(`/rest/v1/cn_certificates?select=*&client_id=eq.${encodeURIComponent(clientId)}&order=issued_on.desc,created_at.desc`)
}

export async function createCertificate(clientId: string, data: Pick<Certificate, "certificate_number" | "certificate_type" | "issued_on" | "expires_on" | "notes">, file: File) {
  const id = crypto.randomUUID()
  const path = `clientes/${clientId}/${id}/${crypto.randomUUID()}.pdf`
  await response(`/storage/v1/object/${bucket}/${path}`, {
    method: "POST", headers: { "Content-Type": "application/pdf", "x-upsert": "false" }, body: file,
  })
  try {
    await json<Certificate[]>("/rest/v1/cn_certificates", {
      method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ id, client_id: clientId, ...data, file_path: path }),
    })
  } catch (error) {
    await response(`/storage/v1/object/${bucket}/${path}`, { method: "DELETE" }).catch(() => undefined)
    throw error
  }
}

export async function updateCertificate(id: string, data: Pick<Certificate, "certificate_number" | "certificate_type" | "issued_on" | "expires_on" | "notes"> & { archived_at: string | null }) {
  await json<Certificate[]>(`/rest/v1/cn_certificates?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(data),
  })
}

export async function downloadCertificate(path: string, filename: string, open = false) {
  const data = await response(`/storage/v1/object/authenticated/${bucket}/${path}`)
  const objectUrl = URL.createObjectURL(await data.blob())
  const link = document.createElement("a")
  link.href = objectUrl
  link.target = open ? "_blank" : "_self"
  if (!open) link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60000)
}
