export type Role = "admin" | "indumil" | "sanidad"
export type Profile = { id: string; display_name: string; role: Role }
export type Client = { id: string; full_name: string; document_number: string; phone: string; cn_certificates?: { count: number }[] }
export type Certificate = { id: string; client_id: string; certificate_number: string; certificate_type: string; issued_on: string; expires_on: string | null; notes: string | null; file_path: string; archived_at: string | null; created_at: string; created_by: string }
const endpoint = "/api/cn"
const bucket = "certificar-norte-certificados"
export function normalizeDocument(value: string) { return value.replace(/[\s.\-]/g, "") }

async function response(path: string, init: RequestInit = {}): Promise<Response> {
  const result = await fetch(`${endpoint}${path}`, { ...init, credentials: "same-origin", cache: "no-store" })
  if (!result.ok) {
    const data = await result.json().catch(() => ({}))
    throw Object.assign(new Error(data.message || `Error ${result.status}`), { code: data.code, status: result.status })
  }
  return result
}

async function json<T>(path: string, init: RequestInit = {}): Promise<T> {
  return response(path, { ...init, headers: { "Content-Type": "application/json", ...init.headers } }).then(r => r.json())
}

export function signIn(username: string, password: string): Promise<Profile> {
  return json<Profile>("/session", { method: "POST", body: JSON.stringify({ username: username.trim().toLowerCase(), password }) })
}

export function signOut() { void response("/session", { method: "DELETE" }).catch(() => undefined) }

export async function profiles(): Promise<Profile[]> {
  return json<Profile[]>("/rest/v1/cn_profiles?select=id,display_name,role")
}

export async function currentProfile(): Promise<Profile | null> {
  try { return await json<Profile>("/session") }
  catch (error) { if ((error as { status?: number }).status === 401) return null; throw error }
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
  const ticket = await json<{ id: string; path: string; url: string }>("/upload-ticket", {
    method: "POST", body: JSON.stringify({ clientId }),
  })
  const uploaded = await fetch(ticket.url, { method: "PUT", headers: { "Content-Type": "application/pdf" }, body: file })
  if (!uploaded.ok) throw new Error("No se pudo subir el PDF.")
  try {
    await json<Certificate[]>("/rest/v1/cn_certificates", {
      method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ id: ticket.id, client_id: clientId, ...data, file_path: ticket.path }),
    })
  } catch (error) {
    await response(`/storage/v1/object/${bucket}/${ticket.path}`, { method: "DELETE" }).catch(() => undefined)
    throw error
  }
}

export async function updateCertificate(id: string, data: Pick<Certificate, "certificate_number" | "certificate_type" | "issued_on" | "expires_on" | "notes"> & { archived_at: string | null }) {
  await json<Certificate[]>(`/rest/v1/cn_certificates?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(data),
  })
}

export async function downloadCertificate(path: string, filename: string, open = false) {
  const { url } = await json<{ url: string }>(`/file?path=${encodeURIComponent(path)}`)
  const downloaded = await fetch(url)
  if (!downloaded.ok) throw new Error("No se pudo abrir el PDF.")
  const objectUrl = URL.createObjectURL(await downloaded.blob())
  const link = document.createElement("a")
  link.href = objectUrl
  link.target = open ? "_blank" : "_self"
  if (!open) link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60000)
}
