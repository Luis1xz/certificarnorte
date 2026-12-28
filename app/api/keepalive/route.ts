export const runtime = "nodejs"
export const dynamic = "force-dynamic"

// Vercel Cron la llama a diario: Supabase Free pausa el proyecto tras 7 días con poca actividad.
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "")
  const key = process.env.SUPABASE_SECRET_KEY
  const headers: Record<string, string> = key ? { apikey: key, ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) } : {}
  const ok = Boolean(url && key) && await fetch(`${url}/rest/v1/cn_staff_accounts?select=id&limit=1`, { headers, cache: "no-store" })
    .then(result => result.ok, () => false)
  return Response.json({ ok }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } })
}
