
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
