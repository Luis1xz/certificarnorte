-- Ejecutar después de 20261128_certificados.sql. Las cuentas institucionales
-- se guardan por nombre de usuario, sin correo ni Supabase Auth.
begin;

create table public.cn_staff_accounts (
  id uuid primary key default gen_random_uuid(),
  username text not null unique check (username in ('admin', 'indumil', 'sanidad')),
  display_name text not null,
  role text not null check (role in ('admin', 'indumil', 'sanidad')),
  password_hash text not null,
  failed_attempts integer not null default 0,
  blocked_until timestamptz,
  created_at timestamptz not null default now()
);
alter table public.cn_staff_accounts enable row level security;
revoke all on public.cn_staff_accounts from anon, authenticated;
grant select, insert, update on public.cn_staff_accounts to service_role;

-- La instalación anterior no pudo registrar clientes sin perfiles; si hay datos,
-- detener la migración para revisar referencias antes de cambiar las claves.
do $$ begin
  if exists (select 1 from public.cn_clients) or exists (select 1 from public.cn_certificates) then
    raise exception 'Hay datos previos; revisar created_by antes de migrar';
  end if;
end $$;

alter table public.cn_clients drop constraint cn_clients_created_by_fkey;
alter table public.cn_clients add constraint cn_clients_created_by_fkey
  foreign key (created_by) references public.cn_staff_accounts(id);
alter table public.cn_clients alter column created_by set not null;
alter table public.cn_certificates drop constraint cn_certificates_created_by_fkey;
alter table public.cn_certificates add constraint cn_certificates_created_by_fkey
  foreign key (created_by) references public.cn_staff_accounts(id);
alter table public.cn_certificates alter column created_by set not null;
alter table public.cn_audit_logs drop constraint cn_audit_logs_actor_id_fkey;
alter table public.cn_audit_logs add constraint cn_audit_logs_actor_id_fkey
  foreign key (actor_id) references public.cn_staff_accounts(id);

create function public.cn_request_actor() returns uuid
language sql stable set search_path = '' as $$
  select nullif(current_setting('request.headers', true)::jsonb ->> 'x-cn-actor', '')::uuid
$$;
revoke all on function public.cn_request_actor() from public, anon, authenticated;
grant execute on function public.cn_request_actor() to service_role;

create or replace function public.cn_prepare_client() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.full_name := btrim(new.full_name);
  new.document_number := regexp_replace(new.document_number, '[[:space:].-]', '', 'g');
  new.phone := regexp_replace(new.phone, '[[:space:]()-]', '', 'g');
  if tg_op = 'INSERT' then
    new.created_by := public.cn_request_actor(); new.created_at := now();
  else
    new.id := old.id; new.created_by := old.created_by; new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end $$;

create or replace function public.cn_prepare_certificate() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.certificate_number := upper(btrim(new.certificate_number));
  new.certificate_type := btrim(new.certificate_type);
  if new.file_path !~ ('^clientes/' || new.client_id::text || '/' || new.id::text || '/[0-9a-f-]{36}\.pdf$') then
    raise exception 'Ruta de PDF no corresponde al cliente y certificado';
  end if;
  if tg_op = 'INSERT' then
    new.created_by := public.cn_request_actor(); new.created_at := now();
  else
    new.id := old.id; new.created_by := old.created_by; new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  if not exists (select 1 from storage.objects o where o.bucket_id = 'certificar-norte-certificados' and o.name = new.file_path) then
    raise exception 'No se encontro el PDF en Storage';
  end if;
  return new;
end $$;

create or replace function public.cn_write_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_fields text[] := '{}';
begin
  if tg_op = 'DELETE' then v_id := old.id; else v_id := new.id; end if;
  if tg_op = 'UPDATE' then
    select coalesce(array_agg(n.key order by n.key), '{}'::text[]) into v_fields
    from jsonb_each(to_jsonb(new)) n
    where n.value is distinct from (to_jsonb(old) -> n.key) and n.key <> 'updated_at';
  end if;
  insert into public.cn_audit_logs(actor_id,entity,record_id,action,changed_fields)
  values (public.cn_request_actor(),tg_table_name,v_id,tg_op,v_fields);
  return null;
end $$;

create function public.cn_login(p_username text, p_password text)
returns table(id uuid, display_name text, role text)
language plpgsql security definer set search_path = '' as $$
declare
  v_account public.cn_staff_accounts%rowtype;
begin
  select * into v_account from public.cn_staff_accounts a
  where a.username = lower(btrim(p_username)) for update;
  if not found or v_account.blocked_until > now() then return; end if;
  if extensions.crypt(p_password, v_account.password_hash) = v_account.password_hash then
    update public.cn_staff_accounts a set failed_attempts = 0, blocked_until = null where a.id = v_account.id;
    return query select v_account.id, v_account.display_name, v_account.role;
  else
    update public.cn_staff_accounts a
    set failed_attempts = a.failed_attempts + 1,
        blocked_until = case when a.failed_attempts + 1 >= 5 then now() + interval '15 minutes' else null end
    where a.id = v_account.id;
  end if;
end $$;
revoke all on function public.cn_login(text, text) from public, anon, authenticated;
grant execute on function public.cn_login(text, text) to service_role;

commit;

-- Crear las tres cuentas con extensions.crypt(contraseña, extensions.gen_salt('bf', 12)) en un
-- procedimiento privado; no incluir contraseñas ni hashes en el repositorio.
