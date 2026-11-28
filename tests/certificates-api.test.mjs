import test from "node:test"
import assert from "node:assert/strict"

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co"
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "public-test-key"
const storage = new Map([["cn-session", JSON.stringify({ access_token: "test-token", refresh_token: "refresh", expires_at: 9999999999 })]])
globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) }
const api = await import("../lib/certificates-api.ts")

test("consulta una cédula normalizada sin perder ceros iniciales", async () => {
  let requested = ""
  globalThis.fetch = async input => { requested = String(input); return Response.json([]) }
  await api.findDocument(" 01.234-567 ")
  assert.match(requested, /document_number=eq\.01234567/)
})

test("inicia sesión con clave publicable sin enviarla como token de usuario", async () => {
  let authHeaders
  let authBody
  globalThis.fetch = async (input, init) => {
    if (String(input).includes("/auth/v1/token")) {
      authHeaders = init.headers
      authBody = JSON.parse(init.body)
      return Response.json({ access_token: "user-token", refresh_token: "refresh", expires_in: 3600, user: { id: "user-id" } })
    }
    return Response.json([{ id: "user-id", display_name: "Administración", role: "admin" }])
  }
  await api.signIn("ADMIN", "test")
  assert.equal(authHeaders.apikey, "public-test-key")
  assert.equal(authHeaders.Authorization, undefined)
  assert.equal(authBody.email, "admin@certificarnorte.invalid")
  assert.equal(JSON.parse(storage.get("cn-session")).access_token, "user-token")
  assert.equal(api.loginEmail(" INDUMIL "), "indumil@certificarnorte.invalid")
  assert.throws(() => api.loginEmail("cliente"), /no autorizado/)
})

test("retira un PDF huérfano si falla el registro del certificado", async () => {
  const calls = []
  globalThis.fetch = async (input, init) => {
    calls.push([String(input), init.method])
    if (String(input).includes("/rest/v1/cn_certificates")) return Response.json({ code: "23505", message: "Duplicado" }, { status: 409 })
    return new Response(null, { status: 200 })
  }
  await assert.rejects(api.createCertificate("11111111-1111-4111-8111-111111111111", {
    certificate_number: "ABC", certificate_type: "Conducción", issued_on: "2026-11-28", expires_on: null, notes: null,
  }, new File(["%PDF-1.4"], "test.pdf", { type: "application/pdf" })), /Duplicado/)
  assert.deepEqual(calls.map(call => call[1]), ["POST", "POST", "DELETE"])
  assert.equal(calls[0][0], calls[2][0])
})
