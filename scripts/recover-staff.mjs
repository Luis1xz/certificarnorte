import readline from 'node:readline'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

if (process.platform === 'win32') {
  const result = spawnSync('pwsh', ['-NoProfile', '-File', fileURLToPath(new URL('./recover-staff.ps1', import.meta.url))], { stdio: 'inherit' })
  if (result.error) process.stderr.write('No se pudo abrir PowerShell 7. Ejecuta scripts/recover-staff.ps1 directamente.\n')
  process.exit(result.status ?? 1)
}

if (!process.stdin.isTTY) throw new Error('Ejecuta este archivo en una terminal interactiva.')
readline.emitKeypressEvents(process.stdin)

function secret(prompt) {
  return new Promise((resolve, reject) => {
    let value = ''
    process.stdout.write(prompt)
    process.stdin.setRawMode(true)
    process.stdin.resume()
    const onKey = (character, key) => {
      if (key?.ctrl && key.name === 'c') { finish(); reject(new Error('Cancelado.')); return }
      if (key?.name === 'return' || key?.name === 'enter' || character === '\r' || character === '\n') { finish(); resolve(value); return }
      if (key?.name === 'backspace') {
        if (value) { value = value.slice(0, -1); process.stdout.write('\b \b') }
        return
      }
      if (character && !key?.ctrl && !key?.meta) {
        const newline = character.search(/[\r\n]/)
        const chunk = newline < 0 ? character : character.slice(0, newline)
        if (chunk && [...chunk].every(char => char >= ' ')) {
          value += chunk
          process.stdout.write('*'.repeat(chunk.length))
        }
        if (newline >= 0) { finish(); resolve(value) }
      }
    }
    function finish() {
      process.stdin.off('keypress', onKey)
      process.stdin.setRawMode(false)
      process.stdin.pause()
      process.stdout.write('\n')
    }
  })
}

try {
  const key = await secret('Clave secreta de Supabase: ')
  if (!key.startsWith('sb_secret_') && !key.startsWith('eyJ')) throw new Error('Se requiere la clave secreta de Supabase.')
  process.stdout.write('Verificando clave...\n')
  const headers = { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}) }
  const check = await fetch('https://yqogrmrpmqjfnymdhtdo.supabase.co/rest/v1/cn_staff_accounts?select=username&limit=1', { headers })
  if (!check.ok) throw new Error(`Supabase rechazó la clave (${check.status}). Copia la clave secreta del proyecto Certificar Norte.`)
  process.stdout.write('Clave aceptada. Ahora escribe las tres contraseñas.\n')
  const passwords = {
    p_admin: await secret('Nueva contraseña admin: '),
    p_indumil: await secret('Nueva contraseña indumil: '),
    p_sanidad: await secret('Nueva contraseña sanidad: '),
  }
  if (Object.values(passwords).some(value => value.length < 12 || value.length > 128)) throw new Error('Cada contraseña debe tener entre 12 y 128 caracteres.')
  const result = await fetch('https://yqogrmrpmqjfnymdhtdo.supabase.co/rest/v1/rpc/cn_recover_staff', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(passwords),
  })
  if (!result.ok) throw new Error(`Supabase rechazó la recuperación (${result.status}). Verifica que la migración esté aplicada.`)
  process.stdout.write('Contraseñas actualizadas y bloqueos liberados.\n')
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : 'Error desconocido.'}\n`)
  process.exitCode = 1
}
