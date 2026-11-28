# Certificar Norte · certificados

Sitio público en `/` y panel institucional en `/panel`. En `certificados.certificarnorte.co`, la raíz redirige al panel. El acceso es solo para cuentas creadas manualmente; los clientes no tienen cuenta.

## Configuración

1. Crear un proyecto Supabase y ejecutar `supabase/migrations/20261128_certificados.sql` una sola vez en SQL Editor.
2. En Supabase Auth, desactivar el registro público. Crear las cuentas de Administración, INDUMIL y Sanidad manualmente. Sus correos internos son `admin@certificarnorte.invalid`, `indumil@certificarnorte.invalid` y `sanidad@certificarnorte.invalid`; no reciben mensajes. Marcar cada cuenta como confirmada desde el panel de administración. El formulario usa solamente los nombres de usuario `admin`, `indumil` y `sanidad`.
3. Consultar sus UUID con `select id, email from auth.users;` e insertarlos en `public.cn_profiles` con `display_name` y `role` (`admin`, `indumil`, `sanidad`).
4. Configurar `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` en Vercel. La clave pública se usa con RLS; nunca usar la `service_role` en variables `NEXT_PUBLIC_*`.
5. Desplegar este repositorio en un proyecto Vercel independiente y asociar `certificados.certificarnorte.co`.

El proyecto está desplegado en `https://certificados.certificarnorte.co/panel`. GoDaddy tiene el registro **CNAME** `certificados` → `c904d3269f845522.vercel-dns-017.com` y Vercel marca el dominio como válido. La raíz de ese subdominio redirige a `/panel`; `www.certificarnorte.co` conserva su página pública.

Los PDF se guardan en el bucket privado `certificar-norte-certificados`, con límite de 20 MB. Administración puede registrar, editar y archivar; INDUMIL y Sanidad solo pueden consultar y descargar. La cédula es única en la base de datos después de normalizarla, incluso si dos administradores intentan registrarla a la vez.

## Desarrollo

`pnpm install --frozen-lockfile`, `pnpm dev`, `node --test tests/*.test.mjs`, `pnpm build`.
