import readline from 'node:readline'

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
      if (key?.name === 'return') { finish(); resolve(value); return }
      if (key?.name === 'backspace') { value = value.slice(0, -1); return }
      if (character && !key?.ctrl && !key?.meta && character >= ' ') value += character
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
  const passwords = {
    p_admin: await secret('Nueva contraseña admin: '),
    p_indumil: await secret('Nueva contraseña indumil: '),
    p_sanidad: await secret('Nueva contraseña sanidad: '),
  }
  if (Object.values(passwords).some(value => value.length < 12 || value.length > 128)) throw new Error('Cada contraseña debe tener entre 12 y 128 caracteres.')
  const result = await fetch('https://yqogrmrpmqjfnymdhtdo.supabase.co/rest/v1/rpc/cn_recover_staff', {
    method: 'POST',
    headers: { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}), 'Content-Type': 'application/json' },
    body: JSON.stringify(passwords),
  })
  if (!result.ok) throw new Error(`Supabase rechazó la recuperación (${result.status}). Verifica que la migración esté aplicada.`)
  process.stdout.write('Contraseñas actualizadas y bloqueos liberados.\n')
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : 'Error desconocido.'}\n`)
  process.exitCode = 1
}
