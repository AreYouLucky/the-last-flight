-- Ranks the leaderboard by points: the distance flown, plus coins, gushes of
-- wind and smashed obstacles. Run it after the first script.

alter table public.flights add column points integer;
-- Before there were points, a flight was worth its metres.
update public.flights set points = metres;
alter table public.flights
  alter column points set not null,
  add constraint flights_points_check check (points between metres and 5000000);

drop index public.flights_longest_first;
create index flights_best_first on public.flights (points desc, flown_at);

grant select (points) on public.flights to anon, authenticated;

drop function public.submit_flight(uuid, text, integer, numeric, text, text, text, text);

create function public.submit_flight(
  p_player uuid,
  p_name text,
  p_points integer,
  p_metres integer,
  p_seconds numeric,
  p_wings text,
  p_engine text,
  p_tail text,
  p_head text
) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := regexp_replace(btrim(p_name), '\s+', ' ', 'g');
  v_points integer;
  v_flown_at timestamptz;
begin
  -- Letters and numbers of any language, plus a few safe marks.
  if v_name is null or v_name !~ '^[[:alnum:]][[:alnum:] _.''-]{1,15}$' then
    raise exception 'bad_name' using errcode = '22023';
  end if;

  -- Even with a firework, nothing flies faster than 82 metres per second. And
  -- there are never enough coins around for 4 points per metre.
  if p_points is null or p_metres is null or p_seconds is null
    or p_metres < 1 or p_metres > p_seconds * 82 + 10
    or p_points < p_metres or p_points > p_metres::bigint * 4 + 100 then
    raise exception 'impossible_flight' using errcode = '22023';
  end if;

  -- Slows down anyone flooding the board with made-up players.
  if not exists (select 1 from public.flights where player = p_player)
    and (select count(*) from public.flights where joined_at > now() - interval '1 minute') >= 40 then
    raise exception 'too_busy' using errcode = '53400';
  end if;

  insert into public.flights as mine (player, name, points, metres, seconds, wings, engine, tail, head)
  values (p_player, v_name, p_points, p_metres, round(p_seconds, 2), p_wings, p_engine, p_tail, p_head)
  -- The name can always change. The flight only changes when it is better.
  on conflict (player) do update set name = excluded.name;

  update public.flights set
    points = p_points, metres = p_metres, seconds = round(p_seconds, 2),
    wings = p_wings, engine = p_engine, tail = p_tail, head = p_head, flown_at = now()
  where player = p_player and points < p_points;

  select points, flown_at into v_points, v_flown_at from public.flights where player = p_player;

  -- Their place on the board.
  return (
    select count(*) + 1 from public.flights
    where points > v_points or (points = v_points and flown_at < v_flown_at)
  );
end;
$$;

revoke all on function public.submit_flight from public;
grant execute on function public.submit_flight to anon, authenticated;
