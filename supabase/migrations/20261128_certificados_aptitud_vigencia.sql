-- Ampliación incremental. Conserva clientes, certificados y PDF existentes.
begin;

alter table public.cn_staff_accounts
  add column is_active boolean not null default true,
  add column updated_at timestamptz not null default now(),
  add column last_login_at timestamptz,
  add column session_version integer not null default 0;

alter table public.cn_certificates
  add column aptitude_result text check (aptitude_result in ('APTO', 'NO APTO')),
  add column carry_type text check (carry_type in ('porte_civil', 'seguridad_privada'));

create index cn_certificates_number_idx on public.cn_certificates (certificate_number);
create index cn_certificates_expiry_idx on public.cn_certificates (expires_on);
create index cn_certificates_carry_result_idx on public.cn_certificates (carry_type, aptitude_result);
create index cn_certificates_created_idx on public.cn_certificates (created_at desc);
create extension if not exists pg_trgm with schema extensions;
create index cn_clients_name_search_idx on public.cn_clients using gin (full_name extensions.gin_trgm_ops);
create index cn_certificates_number_search_idx on public.cn_certificates using gin (certificate_number extensions.gin_trgm_ops);

create function public.cn_expiry_date(p_issued_on date, p_carry_type text) returns date
language sql immutable set search_path = '' as $$
  select case p_carry_type
    when 'porte_civil' then (p_issued_on + interval '2 months')::date
    when 'seguridad_privada' then (p_issued_on + interval '1 year')::date
  end
$$;
revoke all on function public.cn_expiry_date(date, text) from public, anon, authenticated;
grant execute on function public.cn_expiry_date(date, text) to service_role;

do $$ begin
  if public.cn_expiry_date(date '2026-12-31', 'porte_civil') <> date '2027-02-28'
    or public.cn_expiry_date(date '2024-02-29', 'seguridad_privada') <> date '2025-02-28' then
    raise exception 'Error en el cálculo de vigencia calendario';
  end if;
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
    if new.aptitude_result is null or new.carry_type is null then
      raise exception 'Resultado y tipo de porte son obligatorios';
    end if;
    new.created_by := public.cn_request_actor(); new.created_at := now();
  else
    new.id := old.id; new.client_id := old.client_id;
    new.created_by := old.created_by; new.created_at := old.created_at;
  end if;
  if new.carry_type is not null then
    new.expires_on := public.cn_expiry_date(new.issued_on, new.carry_type);
  end if;
  new.updated_at := now();
  if not exists (select 1 from storage.objects o where o.bucket_id = 'certificar-norte-certificados' and o.name = new.file_path) then
    raise exception 'No se encontro el PDF en Storage';
  end if;
  return new;
end $$;

create function public.cn_touch_staff() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.id := old.id; new.username := old.username; new.created_at := old.created_at;
  new.updated_at := now();
  new.session_version := old.session_version + case when
    new.password_hash is distinct from old.password_hash or
    new.role is distinct from old.role or new.is_active is distinct from old.is_active
    then 1 else 0 end;
  return new;
end $$;
create trigger cn_touch_staff before update on public.cn_staff_accounts
for each row execute function public.cn_touch_staff();
create trigger cn_audit_staff after update on public.cn_staff_accounts
for each row when (old.password_hash is distinct from new.password_hash or
  old.role is distinct from new.role or old.is_active is distinct from new.is_active)
execute function public.cn_write_audit();

drop function public.cn_login(text, text);
create table public.cn_login_attempts (
  fingerprint text primary key,
  failed_attempts integer not null default 0,
  blocked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.cn_login_attempts enable row level security;
revoke all on public.cn_login_attempts from anon, authenticated;
grant select, insert, update on public.cn_login_attempts to service_role;

create function public.cn_login(p_username text, p_password text, p_fingerprint text)
returns table(id uuid, display_name text, role text, session_version integer)
language plpgsql security definer set search_path = '' as $$
declare v_account public.cn_staff_accounts%rowtype; v_attempt public.cn_login_attempts%rowtype;
begin
  if p_fingerprint !~ '^[0-9a-f]{64}$' then return; end if;
  insert into public.cn_login_attempts(fingerprint) values (p_fingerprint)
  on conflict do nothing;
  select * into v_attempt from public.cn_login_attempts a
  where a.fingerprint = p_fingerprint for update;
  if v_attempt.blocked_until > now() then return; end if;
  select * into v_account from public.cn_staff_accounts a
  where a.username = lower(btrim(p_username)) for update;
  if found and v_account.is_active and (v_account.blocked_until is null or v_account.blocked_until <= now()) and
     extensions.crypt(p_password, v_account.password_hash) = v_account.password_hash then
    update public.cn_staff_accounts a set failed_attempts = 0, blocked_until = null,
      last_login_at = now() where a.id = v_account.id;
    update public.cn_login_attempts a set failed_attempts = 0, blocked_until = null,
      updated_at = now() where a.fingerprint = p_fingerprint;
    insert into public.cn_audit_logs(actor_id,entity,record_id,action)
      values (v_account.id,'cn_staff_accounts',v_account.id,'LOGIN');
    return query select v_account.id, v_account.display_name, v_account.role, v_account.session_version;
  else
    update public.cn_login_attempts a set failed_attempts = a.failed_attempts + 1,
      blocked_until = case when a.failed_attempts + 1 >= 10 then now() + interval '15 minutes' else null end,
      updated_at = now() where a.fingerprint = p_fingerprint;
    if v_account.id is not null then
      update public.cn_staff_accounts a set failed_attempts = a.failed_attempts + 1,
      blocked_until = case when a.failed_attempts + 1 >= 5 then now() + interval '15 minutes' else null end
      where a.id = v_account.id;
    end if;
  end if;
end $$;
revoke all on function public.cn_login(text, text, text) from public, anon, authenticated;
grant execute on function public.cn_login(text, text, text) to service_role;

create function public.cn_reset_staff_password(p_id uuid, p_password text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if length(p_password) < 12 then raise exception 'La contraseña debe tener al menos 12 caracteres'; end if;
  update public.cn_staff_accounts a
  set password_hash = extensions.crypt(p_password, extensions.gen_salt('bf', 12)),
      failed_attempts = 0, blocked_until = null
  where a.id = p_id and a.role <> 'admin';
  if not found then raise exception 'Cuenta no disponible'; end if;
end $$;
revoke all on function public.cn_reset_staff_password(uuid, text) from public, anon, authenticated;
grant execute on function public.cn_reset_staff_password(uuid, text) to service_role;

-- Alta única: las contraseñas viajan por TLS al RPC, nunca se guardan en SQL Editor.
create function public.cn_bootstrap_staff(p_admin text, p_indumil text, p_sanidad text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  lock table public.cn_staff_accounts in exclusive mode;
  if exists (select 1 from public.cn_staff_accounts) then raise exception 'Las cuentas institucionales ya existen'; end if;
  if length(p_admin) not between 12 and 128 or length(p_indumil) not between 12 and 128
    or length(p_sanidad) not between 12 and 128 then
    raise exception 'Cada contraseña debe tener entre 12 y 128 caracteres';
  end if;
  insert into public.cn_staff_accounts(username,display_name,role,password_hash) values
    ('admin','Administración','admin',extensions.crypt(p_admin,extensions.gen_salt('bf',12))),
    ('indumil','INDUMIL','indumil',extensions.crypt(p_indumil,extensions.gen_salt('bf',12))),
    ('sanidad','Sanidad','sanidad',extensions.crypt(p_sanidad,extensions.gen_salt('bf',12)));
end $$;
revoke all on function public.cn_bootstrap_staff(text,text,text) from public, anon, authenticated;
grant execute on function public.cn_bootstrap_staff(text,text,text) to service_role;
notify pgrst, 'reload schema';

-- El acceso directo queda cerrado; solo el servidor usa la clave secreta.
revoke all on public.cn_clients, public.cn_certificates, public.cn_profiles, public.cn_audit_logs from anon, authenticated;

commit;

-- Las columnas aptitude_result y carry_type son nulas en certificados antiguos.
-- Administración debe completarlas a partir del PDF original; no se infieren.
