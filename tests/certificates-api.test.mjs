import test from "node:test"
import assert from "node:assert/strict"

const api = await import("../lib/certificates-api.ts")

test("genera enlaces directos del mismo dominio para abrir y descargar en móvil", () => {
  const path = "clientes/cliente/certificado/archivo.pdf"
  assert.equal(api.certificateFileUrl(path, "open"), "/api/cn/file?path=clientes%2Fcliente%2Fcertificado%2Farchivo.pdf&action=open")
  assert.equal(api.certificateFileUrl(path, "download"), "/api/cn/file?path=clientes%2Fcliente%2Fcertificado%2Farchivo.pdf&action=download")
})

test("consulta una cédula normalizada sin perder ceros iniciales", async () => {
  let requested = ""
  globalThis.fetch = async input => { requested = String(input); return Response.json([]) }
  await api.findDocument(" 01.234-567 ")
  assert.match(requested, /document_number=eq\.01234567/)
})

test("envía solo el nombre de usuario al acceso propio", async () => {
  let request
  globalThis.fetch = async (input, init) => {
    request = { url: String(input), body: JSON.parse(init.body), credentials: init.credentials }
    return Response.json({ id: "user-id", display_name: "Administración", role: "admin" })
  }
  await api.signIn(" ADMIN ", "test")
  assert.equal(request.url, "/api/cn/session")
  assert.deepEqual(request.body, { username: "admin", password: "test" })
  assert.equal(request.credentials, "same-origin")
})

test("retira un PDF huérfano si falla el registro del certificado", async () => {
  const calls = []
  globalThis.fetch = async (input, init) => {
    calls.push([String(input), init.method])
    if (String(input).endsWith("/upload-ticket")) return Response.json({ id: "22222222-2222-4222-8222-222222222222", path: "clientes/a/b/c.pdf", url: "https://example.supabase.co/signed-upload" })
    if (String(input).includes("/rest/v1/cn_certificates")) return Response.json({ code: "23505", message: "Duplicado" }, { status: 409 })
    return new Response(null, { status: 200 })
  }
  await assert.rejects(api.createCertificate("11111111-1111-4111-8111-111111111111", {
    certificate_number: "ABC", certificate_type: "Conducción", issued_on: "2026-11-28", aptitude_result: "APTO", carry_type: "porte_civil", notes: null,
  }, new File(["%PDF-1.4"], "test.pdf", { type: "application/pdf" })), /Duplicado/)
  assert.deepEqual(calls.map(call => call[1]), ["POST", "PUT", "POST", "DELETE"])
  assert.equal(calls[1][0], "https://example.supabase.co/signed-upload")
  assert.match(calls[3][0], /clientes\/a\/b\/c\.pdf$/)
})
