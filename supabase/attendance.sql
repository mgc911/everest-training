-- Página "Asistencia" (2026-12-03): cuántas veces ha ido cada usuario a un evento.
-- Solo el administrador (public.is_admin(), elmanu911@gmail.com) puede llamarla.
-- Se calcula a partir de public.activity_log, que guarda la fecha del evento en cada respuesta y no se borra
-- con la limpieza nocturna (que elimina los eventos de más de 30 días), así que el recuento del año sigue valiendo.
-- Cuenta como asistencia: la última respuesta de la persona a ese evento es "Voy" (yes), el evento no se canceló
-- ni se borró, y su fecha y hora (Europe/Madrid) ya han pasado. Los "Voy" a eventos aún por llegar del periodo
-- se devuelven aparte en "upcoming".
create or replace function public.attendance_counts(p_period text)
returns table (user_id uuid, name text, attended int, upcoming int)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  now_local timestamp := now() at time zone 'Europe/Madrid';
  d_from date;
  d_to date;
begin
  if not public.is_admin() then
    raise exception 'Solo el administrador puede ver la asistencia' using errcode = '42501';
  end if;
  d_from := case p_period
    when 'week' then date_trunc('week', now_local)::date   -- lunes
    when 'month' then date_trunc('month', now_local)::date
    when 'year' then date_trunc('year', now_local)::date
  end;
  if d_from is null then raise exception 'Periodo no válido: %', p_period; end if;
  d_to := case p_period
    when 'week' then d_from + 6
    when 'month' then (d_from + interval '1 month')::date - 1
    else (d_from + interval '1 year')::date - 1
  end;

  return query
  with last_resp as (
    select distinct on (l.user_id, l.event_id) l.user_id, l.event_id, l.action, l.details
    from public.activity_log l
    where l.action in ('rsvp', 'rsvp_removed') and l.user_id is not null and l.event_id is not null
    order by l.user_id, l.event_id, l.at desc, l.id desc
  ), gone as (
    select distinct g.event_id from public.activity_log g
    where g.action in ('event_cancelled', 'event_deleted') and g.event_id is not null
  ), going as (
    select r.user_id, (r.details->>'date')::date + coalesce((r.details->>'time')::time, time '00:00') as starts
    from last_resp r
    where r.action = 'rsvp' and r.details->>'status' = 'yes' and r.details ? 'date'
      and not exists (select 1 from gone where gone.event_id = r.event_id)
  )
  select g.user_id, coalesce(p.name, 'Usuario borrado'),
         (count(*) filter (where g.starts <= now_local))::int,
         (count(*) filter (where g.starts > now_local))::int
  from going g left join public.profiles p on p.id = g.user_id
  where g.starts::date between d_from and d_to
  group by g.user_id, p.name;
end $$;
revoke execute on function public.attendance_counts(text) from anon, public;
grant execute on function public.attendance_counts(text) to authenticated;
