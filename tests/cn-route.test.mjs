import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server.js"

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co"
process.env.SUPABASE_SECRET_KEY = "sb_secret_test_key_for_tests_only"
const route = await import("../app/api/cn/[...path]/route.ts")
const origin = "https://certificados.certificarnorte.co"
const user = { id: "11111111-1111-4111-8111-111111111111", display_name: "Sanidad", role: "sanidad", session_version: 0, is_active: true }

function request(path, method = "GET", cookie = "", body) {
  return new NextRequest(`${origin}/api/cn/${path}`, {
    method, headers: { ...(method === "GET" ? {} : { Origin: origin }), ...(cookie ? { Cookie: cookie } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
}

test("rechaza consultas sin sesión y escrituras de otro origen", async () => {
  const guest = await route.GET(request("rest/v1/cn_clients"), { params: Promise.resolve({ path: ["rest", "v1", "cn_clients"] }) })
  assert.equal(guest.status, 401)
  const foreign = new NextRequest(`${origin}/api/cn/session`, { method: "POST", headers: { Origin: "https://otro.example" }, body: JSON.stringify({ username: "admin", password: "x" }) })
  const denied = await route.POST(foreign, { params: Promise.resolve({ path: ["session"] }) })
  assert.equal(denied.status, 403)
})

test("inicia sesión con usuario simple y Sanidad no puede modificar clientes", async () => {
  const calls = []
  globalThis.fetch = async (url, init) => {
    calls.push([String(url), init?.method || "GET"])
    if (String(url).includes("/rpc/cn_login")) return Response.json([user])
    if (String(url).includes("cn_staff_accounts?select=id,display_name,role,is_active,session_version&id=")) return Response.json([user])
    throw new Error(`Solicitud no esperada: ${url}`)
  }
  const login = await route.POST(request("session", "POST", "", { username: "sanidad", password: "test" }), { params: Promise.resolve({ path: ["session"] }) })
  assert.equal(login.status, 200)
  const cookie = login.headers.get("set-cookie")?.split(";")[0]
  assert.match(cookie, /^cn_session=/)
  assert.deepEqual(await login.json(), { id: user.id, display_name: user.display_name, role: user.role })
  const denied = await route.POST(request("rest/v1/cn_clients", "POST", cookie, { full_name: "Test" }), { params: Promise.resolve({ path: ["rest", "v1", "cn_clients"] }) })
  assert.equal(denied.status, 403)
  assert.equal(calls.length, 2)
})

test("no expone hashes aunque se altere la consulta del navegador", async () => {
  const calls = []
  globalThis.fetch = async (url) => {
    calls.push(String(url))
    if (String(url).includes("/rpc/cn_login")) return Response.json([user])
    if (String(url).includes("cn_staff_accounts?select=id,display_name,role,is_active,session_version&id=")) return Response.json([user])
    return Response.json([])
  }
  const loginCookie = (await route.POST(request("session", "POST", "", { username: "sanidad", password: "test" }), { params: Promise.resolve({ path: ["session"] }) })).headers.get("set-cookie")?.split(";")[0]
  const result = await route.GET(request("rest/v1/cn_clients?select=cn_staff_accounts(*)&limit=1", "GET", loginCookie), { params: Promise.resolve({ path: ["rest", "v1", "cn_clients"] }) })
  assert.equal(result.status, 200)
  assert.match(calls.at(-1), /select=id%2Cfull_name%2Cdocument_number%2Cphone%2Ccreated_at%2Ccn_certificates%28count%29/)
  assert.doesNotMatch(calls.at(-1), /cn_staff_accounts%28%2A%29/)
})

test("invalida la sesión al desactivar la cuenta o cambiar su versión", async () => {
  let current = { ...user }
  globalThis.fetch = async url => String(url).includes("/rpc/cn_login") ? Response.json([user]) : Response.json([current])
  const cookie = (await route.POST(request("session", "POST", "", { username: "sanidad", password: "test" }), { params: Promise.resolve({ path: ["session"] }) })).headers.get("set-cookie")?.split(";")[0]
  current = { ...user, is_active: false }
  assert.equal((await route.GET(request("session", "GET", cookie), { params: Promise.resolve({ path: ["session"] }) })).status, 401)
  current = { ...user, session_version: 1 }
  assert.equal((await route.GET(request("session", "GET", cookie), { params: Promise.resolve({ path: ["session"] }) })).status, 401)
})

test("un usuario de consulta no puede cambiar cuentas ni solicitar una carga", async () => {
  globalThis.fetch = async url => String(url).includes("/rpc/cn_login") ? Response.json([user]) : Response.json([user])
  const cookie = (await route.POST(request("session", "POST", "", { username: "sanidad", password: "test" }), { params: Promise.resolve({ path: ["session"] }) })).headers.get("set-cookie")?.split(";")[0]
  const forbidden = await route.PATCH(request("staff?id=11111111-1111-4111-8111-111111111111", "PATCH", cookie, { is_active: false }), { params: Promise.resolve({ path: ["staff"] }) })
  assert.equal(forbidden.status, 403)
  const upload = await route.POST(request("upload-ticket", "POST", cookie, { clientId: user.id }), { params: Promise.resolve({ path: ["upload-ticket"] }) })
  assert.equal(upload.status, 403)
  const tampered = cookie.replace(/.$/, cookie.endsWith("A") ? "B" : "A")
  assert.equal((await route.GET(request("session", "GET", tampered), { params: Promise.resolve({ path: ["session"] }) })).status, 401)
})

test("oculta detalles de un inicio de sesión fallido", async () => {
  globalThis.fetch = async () => Response.json([])
  const result = await route.POST(request("session", "POST", "", { username: "admin", password: "mal" }), { params: Promise.resolve({ path: ["session"] }) })
  assert.equal(result.status, 401)
  assert.equal(result.headers.get("set-cookie"), null)
  assert.deepEqual(await result.json(), { message: "Usuario o contraseña incorrectos." })
})

test("solo una sesión vigente puede recibir el PDF privado y cada acceso queda auditado", async () => {
  const path = "clientes/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/33333333-3333-4333-8333-333333333333.pdf"
  const calls = []
  globalThis.fetch = async (url, init) => {
    calls.push([String(url), init])
    if (String(url).includes("/rpc/cn_login")) return Response.json([user])
    if (String(url).includes("cn_staff_accounts?select=")) return Response.json([user])
    if (String(url).includes("cn_certificates?select=id")) return Response.json([{ id: "22222222-2222-4222-8222-222222222222", certificate_number: "ABC 123" }])
    if (String(url).includes("/object/authenticated/")) {
      if (init.headers.get("range")) return new Response("%PDF-", { status: 206, headers: { "Content-Type": "application/pdf", "Content-Range": "bytes 0-4/18", "Content-Length": "5" } })
      return new Response("%PDF-1.4\ncontenido", { headers: { "Content-Type": "application/pdf" } })
    }
    if (String(url).includes("cn_audit_logs")) return new Response(null, { status: 201 })
    throw new Error(`Solicitud inesperada: ${url}`)
  }
  const noSession = await route.GET(request(`file?path=${encodeURIComponent(path)}`), { params: Promise.resolve({ path: ["file"] }) })
  assert.equal(noSession.status, 401)
  const cookie = (await route.POST(request("session", "POST", "", { username: "sanidad", password: "test" }), { params: Promise.resolve({ path: ["session"] }) })).headers.get("set-cookie")?.split(";")[0]
  const result = await route.GET(request(`file?path=${encodeURIComponent(path)}&action=download`, "GET", cookie), { params: Promise.resolve({ path: ["file"] }) })
  assert.equal(result.status, 200)
  assert.equal(result.headers.get("content-type"), "application/pdf")
  assert.equal(result.headers.get("content-disposition"), 'attachment; filename="ABC-123.pdf"')
  assert.equal(await result.text(), "%PDF-1.4\ncontenido")
  assert.equal(calls.filter(([url]) => url.includes("/object/authenticated/")).length, 1)
  assert.equal(JSON.parse(calls.at(-1)[1].body).action, "DOWNLOAD")
  const partialRequest = new NextRequest(`${origin}/api/cn/file?path=${encodeURIComponent(path)}`, { headers: { Cookie: cookie, Range: "bytes=0-4" } })
  const partial = await route.GET(partialRequest, { params: Promise.resolve({ path: ["file"] }) })
  assert.equal(partial.status, 206)
  assert.equal(partial.headers.get("content-range"), "bytes 0-4/18")
  assert.equal(partial.headers.get("accept-ranges"), "bytes")
  assert.equal(partial.headers.get("content-disposition"), 'inline; filename="ABC-123.pdf"')
  assert.equal(await partial.text(), "%PDF-")
})
