-- Ejecutar una vez en el SQL Editor de Supabase, antes de crear las tres cuentas.
begin;

create extension if not exists pgcrypto;

create table public.cn_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(btrim(display_name)) > 0),
  role text not null check (role in ('admin', 'indumil', 'sanidad')),
  created_at timestamptz not null default now()
);

create table public.cn_clients (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(btrim(full_name)) between 3 and 160),
  document_number text not null unique check (document_number ~ '^[0-9]{5,30}$'),
  phone text not null check (length(phone) between 7 and 20),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.cn_certificates (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.cn_clients(id) on delete restrict,
  certificate_number text not null unique check (length(btrim(certificate_number)) between 1 and 80),
  certificate_type text not null check (length(btrim(certificate_type)) between 2 and 120),
  issued_on date not null,
  expires_on date check (expires_on is null or expires_on >= issued_on),
  notes text check (length(notes) <= 2000),
  file_path text not null unique,
  archived_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.cn_audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id),
  entity text not null,
  record_id uuid not null,
  action text not null,
  changed_fields text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index cn_clients_name_idx on public.cn_clients (lower(full_name));
create index cn_certificates_client_date_idx on public.cn_certificates (client_id, issued_on desc);

create function public.cn_current_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.cn_profiles where id = (select auth.uid())
$$;
revoke all on function public.cn_current_role() from public, anon;
grant execute on function public.cn_current_role() to authenticated;

alter table public.cn_profiles enable row level security;
alter table public.cn_clients enable row level security;
alter table public.cn_certificates enable row level security;
alter table public.cn_audit_logs enable row level security;

create policy cn_profiles_read on public.cn_profiles for select to authenticated
using ((select public.cn_current_role()) in ('admin','indumil','sanidad'));
create policy cn_profiles_admin_insert on public.cn_profiles for insert to authenticated
with check ((select public.cn_current_role()) = 'admin');
create policy cn_profiles_admin_update on public.cn_profiles for update to authenticated
using ((select public.cn_current_role()) = 'admin') with check ((select public.cn_current_role()) = 'admin');

create policy cn_clients_read on public.cn_clients for select to authenticated
using ((select public.cn_current_role()) in ('admin','indumil','sanidad'));
create policy cn_clients_admin_insert on public.cn_clients for insert to authenticated
with check ((select public.cn_current_role()) = 'admin');
create policy cn_clients_admin_update on public.cn_clients for update to authenticated
using ((select public.cn_current_role()) = 'admin') with check ((select public.cn_current_role()) = 'admin');
create policy cn_clients_admin_delete on public.cn_clients for delete to authenticated
using ((select public.cn_current_role()) = 'admin');

create policy cn_certificates_read on public.cn_certificates for select to authenticated
using ((select public.cn_current_role()) in ('admin','indumil','sanidad'));
create policy cn_certificates_admin_insert on public.cn_certificates for insert to authenticated
with check ((select public.cn_current_role()) = 'admin');
create policy cn_certificates_admin_update on public.cn_certificates for update to authenticated
using ((select public.cn_current_role()) = 'admin') with check ((select public.cn_current_role()) = 'admin');
create policy cn_certificates_admin_delete on public.cn_certificates for delete to authenticated
using ((select public.cn_current_role()) = 'admin');
create policy cn_audit_read on public.cn_audit_logs for select to authenticated
using ((select public.cn_current_role()) = 'admin');

create function public.cn_prepare_client() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.full_name := btrim(new.full_name);
  new.document_number := regexp_replace(new.document_number, '[[:space:].-]', '', 'g');
  new.phone := regexp_replace(new.phone, '[[:space:]()-]', '', 'g');
  if tg_op = 'INSERT' then
    new.created_by := auth.uid(); new.created_at := now();
  else
    new.id := old.id; new.created_by := old.created_by; new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger cn_prepare_client before insert or update on public.cn_clients
for each row execute function public.cn_prepare_client();

create function public.cn_prepare_certificate() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.certificate_number := upper(btrim(new.certificate_number));
  new.certificate_type := btrim(new.certificate_type);
  if new.file_path !~ ('^clientes/' || new.client_id::text || '/' || new.id::text || '/[0-9a-f-]{36}\.pdf$') then
    raise exception 'Ruta de PDF no corresponde al cliente y certificado';
  end if;
  if tg_op = 'INSERT' then
    new.created_by := auth.uid(); new.created_at := now();
  else
    new.id := old.id; new.created_by := old.created_by; new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  if not exists (select 1 from storage.objects o where o.bucket_id = 'certificar-norte-certificados' and o.name = new.file_path) then
    raise exception 'No se encontro el PDF en Storage';
  end if;
  return new;
end $$;
create trigger cn_prepare_certificate before insert or update on public.cn_certificates
for each row execute function public.cn_prepare_certificate();

create function public.cn_write_audit() returns trigger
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
  values (auth.uid(),tg_table_name,v_id,tg_op,v_fields);
  return null;
end $$;
revoke all on function public.cn_write_audit() from public, anon, authenticated;
create trigger cn_audit_clients after insert or update or delete on public.cn_clients
for each row execute function public.cn_write_audit();
create trigger cn_audit_certificates after insert or update or delete on public.cn_certificates
for each row execute function public.cn_write_audit();
create trigger cn_audit_profiles after insert or update or delete on public.cn_profiles
for each row execute function public.cn_write_audit();

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('certificar-norte-certificados','certificar-norte-certificados',false,20971520,array['application/pdf']);
create policy cn_storage_read on storage.objects for select to authenticated
using (bucket_id = 'certificar-norte-certificados' and (
  (select public.cn_current_role()) = 'admin' or
  ((select public.cn_current_role()) in ('indumil','sanidad') and exists (
    select 1 from public.cn_certificates c where c.file_path = storage.objects.name
  ))
));
create policy cn_storage_insert on storage.objects for insert to authenticated
with check (bucket_id = 'certificar-norte-certificados' and (select public.cn_current_role()) = 'admin'
  and name ~ '^clientes/[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.pdf$');
create policy cn_storage_delete on storage.objects for delete to authenticated
using (bucket_id = 'certificar-norte-certificados' and (select public.cn_current_role()) = 'admin'
  and not exists (select 1 from public.cn_certificates c where c.file_path = storage.objects.name));

commit;

-- Desactivar el registro público en Auth. Crear usuarios manualmente e insertar sus
-- UUID en cn_profiles con roles admin, indumil y sanidad desde SQL Editor.
