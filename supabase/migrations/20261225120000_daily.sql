-- The daily flight has a leaderboard of its own: one row per player per day.
-- It also makes room for close calls in a row, which are worth up to five times
-- the points. Run it after the first three scripts, before the new game goes
-- online. It changes no flights and no names.

create table public.daily_flights (
  day date not null,
  -- The same secret as in public.flights, so it must never be readable.
  player uuid not null,
  name text not null check (char_length(name) between 2 and 16),
  points integer not null,
  metres integer not null check (metres between 1 and 1000000),
  seconds numeric(9, 2) not null check (seconds > 0),
  joined_at timestamptz not null default now(),
  flown_at timestamptz not null default now(),
  primary key (day, player),
  constraint daily_flights_points_check check (points between metres and 5000000)
);

create index daily_flights_best_first on public.daily_flights (day, points desc, flown_at);
create index daily_flights_newest on public.daily_flights (joined_at desc);

alter table public.daily_flights enable row level security;

create policy "Anyone can read the daily leaderboard"
  on public.daily_flights for select to anon, authenticated using (true);

revoke all on public.daily_flights from anon, authenticated;
grant select (day, name, points, metres, flown_at) on public.daily_flights to anon, authenticated;

create function public.submit_daily_flight(
  p_day date,
  p_player uuid,
  p_name text,
  p_points integer,
  p_metres integer,
  p_seconds numeric
) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := regexp_replace(btrim(p_name), '\s+', ' ', 'g');
  -- Days change at midnight in the Philippines.
  v_today date := (now() at time zone 'Asia/Manila')::date;
  v_points integer;
  v_flown_at timestamptz;
begin
  if v_name is null or v_name !~ '^[[:alnum:]][[:alnum:] _.''-]{1,15}$' then
    raise exception 'bad_name' using errcode = '22023';
  end if;

  -- A flight that began before midnight still counts, for the day it began.
  if p_day is null or p_player is null or p_day > v_today or p_day < v_today - 1 then
    raise exception 'day_over' using errcode = '22023';
  end if;

  -- The same limits as for the normal leaderboard.
  if p_points is null or p_metres is null or p_seconds is null
    or p_metres < 1 or p_metres > p_seconds * 130 + 10
    or p_points < p_metres or p_points > p_metres::bigint * 24 + 100 then
    raise exception 'impossible_flight' using errcode = '22023';
  end if;

  if not exists (select 1 from public.daily_flights where day = p_day and player = p_player)
    and (select count(*) from public.daily_flights where joined_at > now() - interval '1 minute') >= 40 then
    raise exception 'too_busy' using errcode = '53400';
  end if;

  insert into public.daily_flights (day, player, name, points, metres, seconds)
  values (p_day, p_player, v_name, p_points, p_metres, round(p_seconds, 2))
  -- The name can always change. The flight only changes when it is better.
  on conflict (day, player) do update set name = excluded.name;

  update public.daily_flights set
    points = p_points, metres = p_metres, seconds = round(p_seconds, 2), flown_at = now()
  where day = p_day and player = p_player and points < p_points;

  select points, flown_at into v_points, v_flown_at from public.daily_flights where day = p_day and player = p_player;

  -- Their place on the board of that day.
  return (
    select count(*) + 1 from public.daily_flights
    where day = p_day and (points > v_points or (points = v_points and flown_at < v_flown_at))
  );
end;
$$;

revoke all on function public.submit_daily_flight from public;
grant execute on function public.submit_daily_flight to anon, authenticated;

-- The normal leaderboard, with room for more points.
create or replace function public.submit_flight(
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

  -- Even with a firework, nothing flies faster than 130 metres per second. And
  -- even at double points, with every close call, nobody gets 24 points per metre.
  if p_points is null or p_metres is null or p_seconds is null
    or p_metres < 1 or p_metres > p_seconds * 130 + 10
    or p_points < p_metres or p_points > p_metres::bigint * 24 + 100 then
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
