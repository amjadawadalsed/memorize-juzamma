-- رحلتي مع جزء عمّ: تحديث المزامنة (يُشغَّل مرة واحدة بعد schema.sql، ولا يحذف بيانات)
begin;
create table if not exists public.xp_events(
  id uuid primary key,
  player_id uuid not null references public.players(id) on delete cascade,
  delta int not null check (delta between 1 and 40),
  at timestamptz not null);
create index if not exists xp_events_player_at on public.xp_events(player_id, at);
alter table public.xp_events enable row level security;
revoke all on public.xp_events from anon, authenticated;

-- نقاط لا تُحسب مرتين، وبحد 300 في اليوم
create or replace function public.add_xp_event(p_id uuid, p_delta int, p_at timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); t timestamptz := least(p_at, now()); used int;
begin
  if me is null then raise exception 'auth required'; end if;
  if p_delta is null or p_delta < 1 or p_delta > 40 or t is null then raise exception 'bad event'; end if;
  if t < now() - interval '30 days' then return; end if;
  perform 1 from players where id = me for update;
  if not found then raise exception 'profile required'; end if;
  select coalesce(sum(e.delta),0) into used from xp_events e
   where e.player_id = me and (e.at at time zone 'utc')::date = (t at time zone 'utc')::date;
  if used + p_delta > 300 then return; end if;
  insert into xp_events(id, player_id, delta, at) values (p_id, me, p_delta, t) on conflict (id) do nothing;
  if not found then return; end if;
  update players set xp_total = xp_total + p_delta where id = me;
  if date_trunc('week', t at time zone 'utc')::date = cur_week() then
    perform settle_last_week();
    perform join_league();
    update league_members set week_xp = week_xp + p_delta where player_id = me and week = cur_week();
  end if;
end $$;

revoke all on function public.add_xp_event(uuid,int,timestamptz) from public, anon;
grant execute on function public.add_xp_event(uuid,int,timestamptz) to authenticated;
-- الدالة القديمة تسمح بإضافة نقاط بلا حد
revoke execute on function public.add_week_xp(int) from authenticated;

alter table public.players drop constraint if exists state_size;
alter table public.players add constraint state_size check (state is null or pg_column_size(state) < 200000) not valid;
commit;
