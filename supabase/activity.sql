-- Registro de actividad para el panel de administración (2026-12-02)
-- Solo el administrador (elmanu911@gmail.com) puede leerlo. Nadie puede escribir en él desde fuera:
-- lo rellenan triggers en la base de datos, así que no depende de lo que mande el navegador.
-- No tiene claves foráneas a propósito: la entrada se conserva aunque el evento se borre después.

create table public.activity_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid,
  user_name text,
  action text not null,
  event_id uuid,
  details jsonb not null default '{}'::jsonb,
  reconstructed boolean not null default false -- true = rehecho a partir de datos que ya existían
);
create index activity_log_at_idx on public.activity_log (at desc);
create index activity_log_user_idx on public.activity_log (user_id, at desc);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users where id = auth.uid() and lower(email) = 'elmanu911@gmail.com')
$$;
revoke execute on function public.is_admin() from anon, public;
grant execute on function public.is_admin() to authenticated;

alter table public.activity_log enable row level security;
create policy "solo admin lee el registro" on public.activity_log for select to authenticated using ((select public.is_admin()));
revoke all on public.activity_log from anon, authenticated;
grant select on public.activity_log to authenticated;

-- Apunta una acción. Nunca hace fallar la operación original.
create or replace function public.log_activity(p_user uuid, p_action text, p_event uuid, p_details jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.activity_log (user_id, user_name, action, event_id, details)
  values (p_user, (select name from public.profiles where id = p_user), p_action, p_event, coalesce(p_details, '{}'::jsonb));
exception when others then null;
end $$;

create or replace function public.event_info(p_event uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object('title', title, 'date', date, 'time', to_char(time, 'HH24:MI')) from public.events where id = p_event), '{}'::jsonb)
$$;

-- Alta de usuario, primer avatar, cambios de nombre y avatar
create or replace function public.trg_log_profiles() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(new.id, 'signup', null, '{}'::jsonb);
  else
    if old.avatar is null and new.avatar is not null then
      perform public.log_activity(new.id, 'avatar_created', null, '{}'::jsonb);
    elsif old.avatar is distinct from new.avatar then
      perform public.log_activity(new.id, 'avatar_changed', null, '{}'::jsonb);
    end if;
    if old.name is distinct from new.name then
      perform public.log_activity(new.id, 'name_changed', null, jsonb_build_object('from', old.name, 'to', new.name));
    end if;
  end if;
  return null;
end $$;
create trigger profiles_log after insert or update on public.profiles
  for each row execute function public.trg_log_profiles();

-- Inicios de sesión (Supabase actualiza last_sign_in_at en cada login)
create or replace function public.trg_log_login() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.last_sign_in_at is distinct from old.last_sign_in_at and new.last_sign_in_at is not null then
    perform public.log_activity(new.id, 'login', null, '{}'::jsonb);
  end if;
  return null;
exception when others then return null;
end $$;
create trigger users_log_login after update of last_sign_in_at on auth.users
  for each row execute function public.trg_log_login();

-- Crear, cancelar y borrar eventos
create or replace function public.trg_log_events() returns trigger
language plpgsql security definer set search_path = '' as $$
declare info jsonb;
begin
  if tg_op = 'DELETE' then
    if auth.uid() is null then return null; end if; -- limpieza automática nocturna
    info := jsonb_build_object('title', old.title, 'date', old.date, 'time', to_char(old.time, 'HH24:MI'));
    perform public.log_activity(auth.uid(), 'event_deleted', old.id, info);
    return null;
  end if;
  info := jsonb_build_object('title', new.title, 'date', new.date, 'time', to_char(new.time, 'HH24:MI'));
  if tg_op = 'INSERT' then
    perform public.log_activity(coalesce(auth.uid(), new.created_by), 'event_created', new.id, info || jsonb_build_object('notes', new.notes));
  elsif old.cancelled_at is null and new.cancelled_at is not null then
    perform public.log_activity(coalesce(auth.uid(), new.created_by), 'event_cancelled', new.id, info);
  end if;
  return null;
end $$;
create trigger events_log after insert or update or delete on public.events
  for each row execute function public.trg_log_events();

-- Respuestas: voy / puede que sí / no voy
create or replace function public.trg_log_rsvps() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    -- si el evento ya no existe es un borrado en cascada (ya queda apuntado como evento borrado)
    if auth.uid() is null or not exists (select 1 from public.events where id = old.event_id) then return null; end if;
    perform public.log_activity(old.user_id, 'rsvp_removed', old.event_id, public.event_info(old.event_id));
    return null;
  end if;
  if tg_op = 'UPDATE' and old.status = new.status then return null; end if;
  perform public.log_activity(coalesce(new.user_id, auth.uid()), 'rsvp', new.event_id,
    public.event_info(new.event_id) || jsonb_build_object('status', new.status, 'previous', case when tg_op = 'UPDATE' then old.status end));
  return null;
end $$;
create trigger rsvps_log after insert or update or delete on public.rsvps
  for each row execute function public.trg_log_rsvps();

revoke execute on function public.log_activity(uuid, text, uuid, jsonb), public.event_info(uuid),
  public.trg_log_profiles(), public.trg_log_login(), public.trg_log_events(), public.trg_log_rsvps()
  from anon, authenticated, public;

-- Reconstrucción de lo que ya había antes de crear el registro
insert into public.activity_log (at, user_id, user_name, action, event_id, details, reconstructed)
select p.created_at, p.id, p.name, 'signup', null::uuid, '{}'::jsonb, true from public.profiles p
union all
select u.last_sign_in_at, u.id, p.name, 'login', null::uuid, jsonb_build_object('note', 'último inicio de sesión'), true
  from auth.users u left join public.profiles p on p.id = u.id where u.last_sign_in_at is not null
union all
select e.created_at, e.created_by, p.name, 'event_created', e.id,
  jsonb_build_object('title', e.title, 'date', e.date, 'time', to_char(e.time, 'HH24:MI'), 'notes', e.notes), true
  from public.events e left join public.profiles p on p.id = e.created_by
union all
select e.cancelled_at, e.created_by, p.name, 'event_cancelled', e.id,
  jsonb_build_object('title', e.title, 'date', e.date, 'time', to_char(e.time, 'HH24:MI')), true
  from public.events e left join public.profiles p on p.id = e.created_by where e.cancelled_at is not null
union all
select r.updated_at, r.user_id, coalesce(p.name, r.name), 'rsvp', r.event_id,
  jsonb_build_object('title', e.title, 'date', e.date, 'time', to_char(e.time, 'HH24:MI'), 'status', r.status, 'note', 'respuesta actual'), true
  from public.rsvps r join public.events e on e.id = r.event_id left join public.profiles p on p.id = r.user_id;
