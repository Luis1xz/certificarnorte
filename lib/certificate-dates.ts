export type CarryType = "porte_civil" | "seguridad_privada"
export const warningDays = Math.min(90, Math.max(1, Number(process.env.NEXT_PUBLIC_CN_WARNING_DAYS) || 15))

export function bogotaToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now)
  const value = Object.fromEntries(parts.map(part => [part.type, part.value]))
  return `${value.year}-${value.month}-${value.day}`
}

export function expiryDate(issued: string, carry: CarryType | "") {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(issued) || !carry) return ""
  const [year, month, day] = issued.split("-").map(Number)
  const months = carry === "porte_civil" ? 2 : 12
  const first = new Date(Date.UTC(year, month - 1 + months, 1))
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  return `${first.getUTCFullYear()}-${String(first.getUTCMonth() + 1).padStart(2, "0")}-${String(Math.min(day, lastDay)).padStart(2, "0")}`
}

export function validity(expires: string | null, archived = false, today = bogotaToday(), threshold = warningDays) {
  if (archived) return "Archivado"
  if (!expires) return "Pendiente de completar"
  if (expires < today) return "Vencido"
  const cutoff = new Date(`${today}T12:00:00Z`)
  cutoff.setUTCDate(cutoff.getUTCDate() + threshold)
  return expires <= cutoff.toISOString().slice(0, 10) ? "Próximo a vencer" : "Vigente"
}
