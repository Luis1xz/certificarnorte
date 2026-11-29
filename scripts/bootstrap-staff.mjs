import readline from "node:readline"

const url = "https://yqogrmrpmqjfnymdhtdo.supabase.co"
if (!process.stdin.isTTY) throw new Error("Ejecuta este archivo en una terminal interactiva.")
readline.emitKeypressEvents(process.stdin)

function secret(prompt) {
  return new Promise((resolve, reject) => {
    let value = ""
    process.stdout.write(prompt)
    process.stdin.setRawMode(true)
    process.stdin.resume()
    const onKey = (character, key) => {
      if (key?.ctrl && key.name === "c") { finish(); reject(new Error("Cancelado.")); return }
      if (key?.name === "return") { finish(); resolve(value); return }
      if (key?.name === "backspace") { value = value.slice(0, -1); return }
      if (character && !key?.ctrl && !key?.meta && character >= " ") value += character
    }
    function finish() {
      process.stdin.off("keypress", onKey)
      process.stdin.setRawMode(false)
      process.stdin.pause()
      process.stdout.write("\n")
    }
    process.stdin.on("keypress", onKey)
  })
}

try {
  const key = await secret("Clave secreta de Supabase: ")
  if (!key.startsWith("sb_secret_") && !key.startsWith("eyJ")) throw new Error("Se requiere una clave secreta de Supabase.")
  const headers = { apikey: key, ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) }
  const existing = await fetch(`${url}/rest/v1/cn_staff_accounts?select=username`, { headers })
  if (!existing.ok) throw new Error("No se pudo verificar la tabla de cuentas.")
  if ((await existing.json()).length) throw new Error("Las cuentas ya existen; no se modificó nada.")
  const admin = await secret("Contraseña admin: ")
  const indumil = await secret("Contraseña indumil: ")
  const sanidad = await secret("Contraseña sanidad: ")
  if ([admin, indumil, sanidad].some(value => value.length < 12 || value.length > 128)) throw new Error("Cada contraseña debe tener entre 12 y 128 caracteres.")
  const result = await fetch(`${url}/rest/v1/rpc/cn_bootstrap_staff`, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ p_admin: admin, p_indumil: indumil, p_sanidad: sanidad }),
  })
  if (!result.ok) throw new Error("Supabase rechazó el alta; verifica que la migración esté aplicada y la tabla siga vacía.")
  const check = await fetch(`${url}/rest/v1/cn_staff_accounts?select=username,role&order=username.asc`, { headers })
  if (!check.ok) throw new Error("Alta enviada, pero no se pudo verificar el resultado.")
  const accounts = await check.json()
  if (accounts.length !== 3) throw new Error("El resultado no contiene las tres cuentas esperadas.")
  process.stdout.write(`Cuentas creadas: ${accounts.map(account => account.username).join(", ")}\n`)
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : "Error desconocido."}\n`)
  process.exitCode = 1
}
