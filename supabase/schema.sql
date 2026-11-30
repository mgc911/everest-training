-- Everest Training: esquema de base de datos (Supabase / Postgres)

-- Perfiles: nombre visible de cada usuario (sale de su cuenta de Google)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  avatar_url text,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name, avatar_url)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1), 'Escalador'), 60),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Eventos
create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Rocódromo' check (char_length(title) between 1 and 80),
  date date not null,
  time time not null,
  notes text not null default '' check (char_length(notes) <= 200),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_by_name text not null check (char_length(created_by_name) between 1 and 60),
  created_at timestamptz not null default now()
);
create index events_date_idx on public.events (date);
create index events_created_by_idx on public.events (created_by);

-- Respuestas (una por persona y evento)
create table public.rsvps (
  id bigint generated always as identity primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  name text not null check (char_length(name) between 1 and 60),
  status text not null check (status in ('yes', 'maybe', 'no')),
  updated_at timestamptz not null default now()
);
alter table public.rsvps add constraint rsvps_event_user_uq unique (event_id, user_id);
create unique index rsvps_event_legacy_name_uq on public.rsvps (event_id, name) where user_id is null;
create index rsvps_user_idx on public.rsvps (user_id);

-- El nombre siempre sale del perfil, nunca de lo que mande el navegador
create or replace function public.stamp_identity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare uname text;
begin
  if auth.uid() is null then return new; end if; -- migraciones / tareas internas
  select name into uname from public.profiles where id = auth.uid();
  if tg_table_name = 'events' then
    new.created_by := auth.uid();
    new.created_by_name := coalesce(uname, 'Escalador');
  else
    new.user_id := auth.uid();
    new.name := coalesce(uname, 'Escalador');
    new.updated_at := now();
  end if;
  return new;
end $$;

create trigger events_stamp before insert on public.events
  for each row execute function public.stamp_identity();
create trigger rsvps_stamp before insert or update on public.rsvps
  for each row execute function public.stamp_identity();

-- Límite de peticiones: 10 eventos por hora y 120 cambios de respuesta por hora por persona (un upsert cuenta doble)
create table public.rate_log (
  user_id uuid not null,
  kind text not null,
  at timestamptz not null default now()
);
create index rate_log_idx on public.rate_log (user_id, kind, at);

create or replace function public.rate_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare k text; lim int; n int;
begin
  if auth.uid() is null then return new; end if;
  if tg_table_name = 'events' then k := 'event'; lim := 10; else k := 'rsvp'; lim := 120; end if;
  select count(*) into n from public.rate_log
    where user_id = auth.uid() and kind = k and at > now() - interval '1 hour';
  if n >= lim then
    raise exception 'Has hecho demasiados cambios seguidos. Espera un rato e inténtalo de nuevo.' using errcode = 'P0001';
  end if;
  insert into public.rate_log (user_id, kind) values (auth.uid(), k);
  return new;
end $$;

create trigger events_rate before insert on public.events
  for each row execute function public.rate_limit();
create trigger rsvps_rate before insert or update on public.rsvps
  for each row execute function public.rate_limit();

-- No se pueden crear eventos en el pasado ni a más de un año vista
create or replace function public.check_event_date() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and (new.date < current_date - 1 or new.date > current_date + 366) then
    raise exception 'La fecha del evento no es válida.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger events_date_check before insert on public.events
  for each row execute function public.check_event_date();

-- Seguridad a nivel de fila: solo usuarios con sesión iniciada
alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.rsvps enable row level security;
alter table public.rate_log enable row level security; -- sin políticas: nadie la lee desde fuera

create policy "perfiles visibles con sesión" on public.profiles for select to authenticated using (true);

create policy "eventos visibles con sesión" on public.events for select to authenticated using (true);
create policy "crear eventos propios" on public.events for insert to authenticated with check (created_by = (select auth.uid()));
create policy "borrar solo tus eventos" on public.events for delete to authenticated using (created_by = (select auth.uid()));

create policy "respuestas visibles con sesión" on public.rsvps for select to authenticated using (true);
create policy "responder solo por ti" on public.rsvps for insert to authenticated with check (user_id = (select auth.uid()));
create policy "cambiar solo tu respuesta" on public.rsvps for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "borrar solo tu respuesta" on public.rsvps for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.rate_log from anon, authenticated;
revoke all on public.events, public.rsvps, public.profiles from anon;
revoke all on public.events, public.rsvps, public.profiles from authenticated;
grant select, insert, delete on public.events to authenticated;
grant select, insert, update, delete on public.rsvps to authenticated;
grant select on public.profiles to authenticated;

revoke execute on function public.handle_new_user(), public.stamp_identity(), public.rate_limit(), public.check_event_date() from anon, authenticated, public;

-- Limpieza automática: cada noche borra eventos de hace más de 30 días
create extension if not exists pg_cron;
select cron.schedule('limpiar-eventos-antiguos', '15 3 * * *', $cron$
  delete from public.events where date < current_date - 30;
  delete from public.rate_log where at < now() - interval '1 day';
$cron$);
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

-- Cancelar eventos (2026-11-30): si ya respondió alguien aparte del creador, el evento queda marcado
-- como cancelado (tarjeta gris); si no, se borra.
alter table public.events add column cancelled_at timestamptz;

create or replace function public.cancel_event(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare ev public.events;
begin
  select * into ev from public.events where id = p_id for update;
  if not found or ev.created_by is distinct from auth.uid() then
    raise exception 'Solo quien creó el evento puede cancelarlo.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.rsvps r where r.event_id = p_id and r.user_id is distinct from ev.created_by) then
    update public.events set cancelled_at = coalesce(cancelled_at, now()) where id = p_id;
    return 'cancelled';
  end if;
  delete from public.events where id = p_id;
  return 'deleted';
end $$;
revoke execute on function public.cancel_event(uuid) from anon, public;
grant execute on function public.cancel_event(uuid) to authenticated;

-- No se puede responder a un evento cancelado
drop policy "responder solo por ti" on public.rsvps;
create policy "responder solo por ti" on public.rsvps for insert to authenticated
  with check (user_id = (select auth.uid()) and not exists (select 1 from public.events e where e.id = event_id and e.cancelled_at is not null));
drop policy "cambiar solo tu respuesta" on public.rsvps;
create policy "cambiar solo tu respuesta" on public.rsvps for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and not exists (select 1 from public.events e where e.id = event_id and e.cancelled_at is not null));
