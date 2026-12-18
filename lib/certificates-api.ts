export type Role = "admin" | "indumil" | "sanidad"
export type Profile = { id: string; display_name: string; role: Role }
export type Client = { id: string; full_name: string; document_number: string; phone: string; created_at?: string; cn_certificates?: { count: number }[] }
export type CarryType = "porte_civil" | "seguridad_privada"
export type Aptitude = "APTO" | "NO APTO"
export type Certificate = { id: string; client_id: string; certificate_number: string; certificate_type: string; issued_on: string; expires_on: string | null; notes: string | null; file_path: string; archived_at: string | null; created_at: string; created_by: string; aptitude_result: Aptitude | null; carry_type: CarryType | null; cn_clients?: Client }
export type Staff = Profile & { username: string; is_active: boolean; last_login_at: string | null; failed_attempts: number; blocked_until: string | null; created_at: string }
export type Audit = { id: number; actor_id: string | null; entity: string; record_id: string; action: string; changed_fields: string[]; created_at: string }
export type Summary = { clients: number; certificates: number; current: number; soon: number; expired: number; apt: number; unfit: number; civil: number; private: number; month: number; months: { month: string; count: number }[]; recent: { id: string; certificate_number: string; created_at: string; cn_clients: { full_name: string } }[] }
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
  const digits = q.replace(/\D/g, "")
  const filter = q ? `&or=(full_name.ilike.*${encodeURIComponent(q)}*${digits ? `,document_number.ilike.*${digits}*` : ""})` : ""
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
export async function cleanupClient(id: string) { await json<{ ok: boolean }>("/cleanup-client", { method: "POST", body: JSON.stringify({ id }) }) }

export async function updateClient(id: string, data: Pick<Client, "full_name" | "document_number" | "phone">) {
  await json<Client[]>(`/rest/v1/cn_clients?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(data),
  })
}

export async function certificates(clientId: string): Promise<Certificate[]> {
  const all: Certificate[] = []
  for (let offset = 0; ; offset += 500) {
    const page = await json<Certificate[]>(`/rest/v1/cn_certificates?client_id=eq.${encodeURIComponent(clientId)}&order=issued_on.desc,created_at.desc&limit=500&offset=${offset}`)
    all.push(...page)
    if (page.length < 500) return all
  }
}

export async function createCertificate(clientId: string, data: Pick<Certificate, "certificate_number" | "certificate_type" | "issued_on" | "notes" | "aptitude_result" | "carry_type">, file: File, onProgress?: (progress: number) => void) {
  const ticket = await json<{ id: string; path: string; url: string }>("/upload-ticket", {
    method: "POST", body: JSON.stringify({ clientId }),
  })
  try {
    await uploadPdf(ticket.url, file, onProgress)
    const rows = await json<Certificate[]>("/rest/v1/cn_certificates", {
      method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ id: ticket.id, client_id: clientId, ...data, file_path: ticket.path }),
    })
    return rows[0]
  } catch (error) {
    await response(`/storage/v1/object/${bucket}/${ticket.path}`, { method: "DELETE" }).catch(() => undefined)
    throw error
  }
}

export async function updateCertificate(id: string, data: Pick<Certificate, "certificate_number" | "certificate_type" | "issued_on" | "notes" | "aptitude_result" | "carry_type"> & { archived_at: string | null }) {
  await json<Certificate[]>(`/rest/v1/cn_certificates?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(data),
  })
}

export async function downloadCertificate(path: string, filename: string, open = false) {
  const preview = open ? window.open("", "_blank") : null
  try {
    const downloaded = await response(`/file?path=${encodeURIComponent(path)}&action=${open ? "open" : "download"}`)
    const objectUrl = URL.createObjectURL(await downloaded.blob())
    if (open) {
      if (preview) preview.location.href = objectUrl
      else window.location.assign(objectUrl)
    } else {
      const link = document.createElement("a")
      link.href = objectUrl
      link.download = filename
      document.body.append(link)
      link.click()
      link.remove()
    }
    setTimeout(() => URL.revokeObjectURL(objectUrl), open ? 600000 : 60000)
  } catch (error) {
    preview?.close()
    throw error
  }
}

function uploadPdf(url: string, file: File, onProgress?: (progress: number) => void) {
  if (!onProgress) return fetch(url, { method: "PUT", headers: { "Content-Type": "application/pdf" }, body: file }).then(r => { if (!r.ok) throw new Error("No se pudo subir el PDF.") })
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open("PUT", url)
    xhr.setRequestHeader("Content-Type", "application/pdf")
    xhr.upload.onprogress = event => { if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100)) }
    xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("No se pudo subir el PDF."))
    xhr.onerror = () => reject(new Error("Falló la conexión durante la carga."))
    xhr.send(file)
  })
}

export async function replaceCertificatePdf(certificate: Certificate, file: File, onProgress?: (progress: number) => void) {
  const ticket = await json<{ path: string; url: string }>("/upload-ticket", { method: "POST", body: JSON.stringify({ clientId: certificate.client_id, certificateId: certificate.id }) })
  try {
    await uploadPdf(ticket.url, file, onProgress)
    await json<Certificate[]>(`/rest/v1/cn_certificates?id=eq.${certificate.id}`, { method: "PATCH", body: JSON.stringify({ file_path: ticket.path }) })
  } catch (error) {
    await response(`/storage/v1/object/${bucket}/${ticket.path}`, { method: "DELETE" }).catch(() => undefined)
    throw error
  }
  // shortcut: si Storage falla al borrar el PDF anterior, requiere limpieza operativa.
  await response(`/storage/v1/object/${bucket}/${certificate.file_path}`, { method: "DELETE" })
}

export function listCertificates(filters: Record<string, string>, page = 1): Promise<{ items: Certificate[]; total: number }> {
  return json<{ items: Certificate[]; total: number }>(`/records?${new URLSearchParams({ ...filters, page: String(page) })}`)
}
export function summary(): Promise<Summary> { return json("/summary") }
export function staff(): Promise<Staff[]> { return json("/staff") }
export function audit(): Promise<Audit[]> { return json("/audit") }
export function changeStaff(id: string, data: { is_active?: boolean; unlock?: boolean; password?: string }) {
  return json(`/staff?id=${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(data) })
}
