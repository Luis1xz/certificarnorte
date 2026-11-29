# Certificar Norte · certificados

Sitio público en `/` y panel institucional en `/panel`. En `certificados.certificarnorte.co`, la raíz redirige al panel. El acceso es solo para cuentas creadas manualmente; los clientes no tienen cuenta.

## Configuración

1. En el proyecto Supabase existente, ejecutar en orden `supabase/migrations/20261128_certificados.sql`, `supabase/migrations/20261128_usuarios_simples.sql` y `supabase/migrations/20261128_certificados_aptitud_vigencia.sql`. Las tres ya se aplicaron en el proyecto de Certificar Norte. La última agrega aptitud, porte, vigencias calculadas, bloqueo por origen y versiones de sesión sin alterar registros previos.
2. Crear las cuentas `admin`, `indumil` y `sanidad` ejecutando `node scripts/bootstrap-staff.mjs` en una terminal interactiva. El programa solicita la clave secreta y las tres contraseñas sin mostrarlas, llama una sola vez al RPC privado `cn_bootstrap_staff` y verifica los nombres creados. No introducir contraseñas en SQL Editor, que guarda automáticamente las consultas. No se crean correos ni cuentas de Supabase Auth para el personal.
   Si las contraseñas iniciales no coinciden, aplicar `supabase/migrations/20261129_recuperar_acceso.sql` y ejecutar `pwsh -NoProfile -File scripts/recover-staff.ps1` en PowerShell 7; el programa solicita la clave secreta y las tres contraseñas nuevas sin mostrarlas y desbloquea las cuentas. `node scripts/recover-staff.mjs` también delega a PowerShell en Windows.
3. Configurar `NEXT_PUBLIC_SUPABASE_URL` y `SUPABASE_SECRET_KEY` en el proyecto Vercel de Luis. La clave secreta solo debe estar disponible en el servidor; no usar variables `NEXT_PUBLIC_*` para ella. `NEXT_PUBLIC_CN_WARNING_DAYS` permite cambiar el umbral de próximo vencimiento (1–90 días; 15 por defecto). Desactivar el registro público de Supabase Auth.
4. Desplegar este repositorio en un proyecto Vercel independiente y asociar `certificados.certificarnorte.co`.

El proyecto está desplegado en `https://certificados.certificarnorte.co/panel`. GoDaddy tiene el registro **CNAME** `certificados` → `c904d3269f845522.vercel-dns-017.com` y Vercel marca el dominio como válido. La raíz de ese subdominio redirige a `/panel`; `www.certificarnorte.co` conserva su página pública.

Los PDF se guardan en el bucket privado `certificar-norte-certificados`, con límite de 20 MB. La subida y la descarga usan enlaces temporales emitidos por el servidor. Administración puede registrar, editar, reemplazar el PDF y archivar; INDUMIL y Sanidad solo pueden consultar y descargar. La cédula es única en la base de datos después de normalizarla, incluso si dos administradores intentan registrarla a la vez. Las fechas de vencimiento se calculan en PostgreSQL desde la emisión: dos meses calendario para porte civil y un año para seguridad privada. El resultado APTO/NO APTO se registra según el PDF original, sin inferencia automática.

## Desarrollo

`pnpm install --frozen-lockfile`, `pnpm dev`, `node --experimental-strip-types --test --test-isolation=none tests/*.test.mjs`, `pnpm build`. El script `npm run lint` requiere instalar ESLint y su configuración; aún no están en el repositorio base.
