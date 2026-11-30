-- Avatares personalizables (2026-11-30)
-- avatar = {"bg":0,"skin":0,"hair":0,"hairColor":0,"eyes":0,"mouth":0,"acc":0,"shirt":0}; null = aún no lo ha creado
create or replace function public.valid_avatar(a jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select a is null or (
    jsonb_typeof(a) = 'object'
    and (select count(*) from jsonb_object_keys(a)) = 8
    and (select bool_and(
          jsonb_typeof(a->k) = 'number'
          and (a->>k) ~ '^\d{1,2}$'
          and (a->>k)::int < m)
        from (values ('bg',10),('skin',12),('hair',12),('hairColor',8),('eyes',6),('mouth',10),('acc',11),('shirt',10)) v(k,m))
  )
$$;

alter table public.profiles add column avatar jsonb check (public.valid_avatar(avatar));

-- Cada uno solo puede cambiar su nombre y su avatar
create policy "cambiar solo tu perfil" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
grant update (name, avatar) on public.profiles to authenticated;

-- Límite: 60 cambios de perfil por hora
create or replace function public.profile_rate_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if auth.uid() is null then return new; end if;
  select count(*) into n from public.rate_log where user_id = auth.uid() and kind = 'profile' and at > now() - interval '1 hour';
  if n >= 60 then
    raise exception 'Has hecho demasiados cambios seguidos. Espera un rato e inténtalo de nuevo.' using errcode = 'P0001';
  end if;
  insert into public.rate_log (user_id, kind) values (auth.uid(), 'profile');
  new.name := btrim(new.name);
  return new;
end $$;
create trigger profiles_rate before update on public.profiles
  for each row execute function public.profile_rate_limit();
revoke execute on function public.profile_rate_limit() from anon, authenticated, public;
