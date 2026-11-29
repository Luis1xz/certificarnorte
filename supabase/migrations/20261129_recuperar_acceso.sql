create or replace function public.cn_recover_staff(p_admin text, p_indumil text, p_sanidad text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if length(p_admin) not between 12 and 128 or length(p_indumil) not between 12 and 128
    or length(p_sanidad) not between 12 and 128 then
    raise exception 'Cada contraseña debe tener entre 12 y 128 caracteres';
  end if;
  if (select count(*) from public.cn_staff_accounts where username in ('admin','indumil','sanidad')) <> 3 then
    raise exception 'Faltan cuentas institucionales';
  end if;
  update public.cn_staff_accounts a set
    password_hash = extensions.crypt(
      case a.username when 'admin' then p_admin when 'indumil' then p_indumil else p_sanidad end,
      extensions.gen_salt('bf',12)
    ), failed_attempts = 0, blocked_until = null
  where a.username in ('admin','indumil','sanidad');
end $$;
revoke all on function public.cn_recover_staff(text,text,text) from public, anon, authenticated;
grant execute on function public.cn_recover_staff(text,text,text) to service_role;
notify pgrst, 'reload schema';
