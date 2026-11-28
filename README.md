# Certificar Norte · certificados

Sitio público en `/` y panel institucional en `/panel`. En `certificados.certificarnorte.co`, la raíz redirige al panel. El acceso es solo para cuentas creadas manualmente; los clientes no tienen cuenta.

## Configuración

1. Crear un proyecto Supabase y ejecutar, en orden, `supabase/migrations/20261128_certificados.sql` y `supabase/migrations/20261128_usuarios_simples.sql` en SQL Editor.
2. Crear en `cn_staff_accounts` las cuentas `admin`, `indumil` y `sanidad` con `role` correspondiente y `password_hash = extensions.crypt(contraseña, extensions.gen_salt('bf', 12))`. Introducir las contraseñas solo en un procedimiento privado, nunca en el repositorio. No se crean correos ni cuentas de Supabase Auth para el personal.
3. Configurar `NEXT_PUBLIC_SUPABASE_URL` y `SUPABASE_SECRET_KEY` en Vercel. La clave secreta solo debe estar disponible en el servidor; no usar variables `NEXT_PUBLIC_*` para ella. Desactivar el registro público de Supabase Auth.
4. Desplegar este repositorio en un proyecto Vercel independiente y asociar `certificados.certificarnorte.co`.

El proyecto está desplegado en `https://certificados.certificarnorte.co/panel`. GoDaddy tiene el registro **CNAME** `certificados` → `c904d3269f845522.vercel-dns-017.com` y Vercel marca el dominio como válido. La raíz de ese subdominio redirige a `/panel`; `www.certificarnorte.co` conserva su página pública.

Los PDF se guardan en el bucket privado `certificar-norte-certificados`, con límite de 20 MB. La subida y la descarga usan enlaces temporales emitidos por el servidor. Administración puede registrar, editar y archivar; INDUMIL y Sanidad solo pueden consultar y descargar. La cédula es única en la base de datos después de normalizarla, incluso si dos administradores intentan registrarla a la vez.

## Desarrollo

`pnpm install --frozen-lockfile`, `pnpm dev`, `node --test tests/*.test.mjs`, `pnpm build`.

hola!
