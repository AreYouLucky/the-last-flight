-- Boss Rush has a leaderboard of its own, ranked by the fastest time. Beat My
-- Flight keeps the flights that players share with a link. The new powers and
-- portals are worth more, so there is also room for more points. Run it after
-- the first four scripts, before the new game goes online. It changes no
-- flights and no names.

create table public.rush_flights (
  -- The same secret as in public.flights, so it must never be readable.
  player uuid primary key,
  name text not null check (char_length(name) between 2 and 16),
  -- Only those who beat every boss are on this board.
  seconds numeric(7, 2) not null check (seconds between 60 and 3600),
  wings text not null check (wings in ('canvas', 'swallow', 'albatross')),
  joined_at timestamptz not null default now(),
  flown_at timestamptz not null default now()
);

create index rush_flights_fastest_first on public.rush_flights (seconds, flown_at);
create index rush_flights_newest on public.rush_flights (joined_at desc);

alter table public.rush_flights enable row level security;

create policy "Anyone can read the boss rush leaderboard"
  on public.rush_flights for select to anon, authenticated using (true);

revoke all on public.rush_flights from anon, authenticated;
grant select (name, seconds, wings, flown_at) on public.rush_flights to anon, authenticated;

create function public.submit_rush(
  p_player uuid,
  p_name text,
  p_seconds numeric,
  p_wings text
) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := regexp_replace(btrim(p_name), '\s+', ' ', 'g');
  v_seconds numeric;
  v_flown_at timestamptz;
begin
  if v_name is null or v_name !~ '^[[:alnum:]][[:alnum:] _.''-]{1,15}$' then
    raise exception 'bad_name' using errcode = '22023';
  end if;

  -- Nobody beats every boss within a minute.
  if p_player is null or p_seconds is null or p_seconds < 60 or p_seconds > 3600 then
    raise exception 'impossible_flight' using errcode = '22023';
  end if;

  if not exists (select 1 from public.rush_flights where player = p_player)
    and (select count(*) from public.rush_flights where joined_at > now() - interval '1 minute') >= 40 then
    raise exception 'too_busy' using errcode = '53400';
  end if;

  insert into public.rush_flights (player, name, seconds, wings)
  values (p_player, v_name, round(p_seconds, 2), p_wings)
  -- The name can always change. The time only changes when it is better.
  on conflict (player) do update set name = excluded.name;

  update public.rush_flights set seconds = round(p_seconds, 2), wings = p_wings, flown_at = now()
  where player = p_player and seconds > round(p_seconds, 2);

  select seconds, flown_at into v_seconds, v_flown_at from public.rush_flights where player = p_player;

  -- Their place on the board.
  return (
    select count(*) + 1 from public.rush_flights
    where seconds < v_seconds or (seconds = v_seconds and flown_at < v_flown_at)
  );
end;
$$;

revoke all on function public.submit_rush from public;
grant execute on function public.submit_rush to anon, authenticated;

-- Flights to race against. Nobody can list them: only who has the link can open one.
create table public.challenges (
  id text primary key,
  player uuid not null,
  name text not null check (char_length(name) between 2 and 16),
  points integer not null check (points between 1 and 5000000),
  -- The course and the path he flew, packed by the game.
  flight text not null check (char_length(flight) between 20 and 60000 and flight ~ '^[A-Za-z0-9_-]+$'),
  made_at timestamptz not null default now()
);

create index challenges_newest on public.challenges (made_at desc);
create index challenges_of_player on public.challenges (player, made_at desc);

alter table public.challenges enable row level security;
revoke all on public.challenges from anon, authenticated;

create function public.make_challenge(
  p_player uuid,
  p_name text,
  p_points integer,
  p_flight text
) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := regexp_replace(btrim(p_name), '\s+', ' ', 'g');
  v_id text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
begin
  if v_name is null or v_name !~ '^[[:alnum:]][[:alnum:] _.''-]{1,15}$' then
    raise exception 'bad_name' using errcode = '22023';
  end if;
  if p_player is null then
    raise exception 'impossible_flight' using errcode = '22023';
  end if;
  if (select count(*) from public.challenges where made_at > now() - interval '1 minute') >= 40 then
    raise exception 'too_busy' using errcode = '53400';
  end if;

  -- Keeps the table small: links work for 90 days, and each player has at most 10.
  delete from public.challenges where made_at < now() - interval '90 days';
  delete from public.challenges where id in (
    select id from public.challenges where player = p_player order by made_at desc offset 9
  );

  insert into public.challenges (id, player, name, points, flight)
  values (v_id, p_player, v_name, p_points, p_flight);
  return v_id;
end;
$$;

create function public.open_challenge(p_id text) returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object('name', name, 'points', points, 'flight', flight) from public.challenges where id = p_id;
$$;

revoke all on function public.make_challenge, public.open_challenge from public;
grant execute on function public.make_challenge, public.open_challenge to anon, authenticated;

-- The other two leaderboards, with room for more points.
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

  -- On average, nothing flies faster than 130 metres per second. And even with
  -- triple points for a warp chain, nobody gets 60 points per metre.
  if p_points is null or p_metres is null or p_seconds is null
    or p_metres < 1 or p_metres > p_seconds * 130 + 10
    or p_points < p_metres or p_points > p_metres::bigint * 60 + 400 then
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

create or replace function public.submit_daily_flight(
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
    or p_points < p_metres or p_points > p_metres::bigint * 60 + 400 then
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
