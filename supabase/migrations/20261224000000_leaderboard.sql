-- The leaderboard: one row per player, holding their longest flight.
--
-- Players never touch the table directly. They can read the public columns, and
-- the only way to write is submit_flight(), which checks what it is given.

create table public.flights (
  -- A secret made on the player's device. It is what lets them, and nobody else,
  -- improve their own row, so it must never be readable.
  player uuid primary key,
  name text not null check (char_length(name) between 2 and 16),
  metres integer not null check (metres between 1 and 1000000),
  seconds numeric(9, 2) not null check (seconds > 0),
  wings text not null check (wings in ('canvas', 'swallow', 'albatross')),
  engine text not null check (engine in ('clockwork', 'kettle', 'propeller')),
  tail text not null check (tail in ('feathers', 'rudder', 'kite')),
  head text not null check (head in ('goggles', 'lamp', 'rainhat')),
  joined_at timestamptz not null default now(),
  flown_at timestamptz not null default now()
);

create index flights_longest_first on public.flights (metres desc, flown_at);
create index flights_newest_players on public.flights (joined_at desc);

alter table public.flights enable row level security;

create policy "Anyone can read the leaderboard"
  on public.flights for select to anon, authenticated using (true);

-- Supabase may grant everything on new tables. Take it back, then allow only
-- reading, and only the columns that are meant to be public.
revoke all on public.flights from anon, authenticated;
grant select (name, metres, wings, engine, tail, head, flown_at) on public.flights to anon, authenticated;

create function public.submit_flight(
  p_player uuid,
  p_name text,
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
  v_metres integer;
  v_flown_at timestamptz;
begin
  -- Letters and numbers of any language, plus a few safe marks.
  if v_name is null or v_name !~ '^[[:alnum:]][[:alnum:] _.''-]{1,15}$' then
    raise exception 'bad_name' using errcode = '22023';
  end if;

  -- Nothing in the game flies faster than 51 metres per second.
  if p_metres is null or p_seconds is null or p_metres < 1 or p_metres > p_seconds * 51 + 10 then
    raise exception 'impossible_flight' using errcode = '22023';
  end if;

  -- Slows down anyone flooding the board with made-up players.
  if not exists (select 1 from public.flights where player = p_player)
    and (select count(*) from public.flights where joined_at > now() - interval '1 minute') >= 40 then
    raise exception 'too_busy' using errcode = '53400';
  end if;

  insert into public.flights as mine (player, name, metres, seconds, wings, engine, tail, head)
  values (p_player, v_name, p_metres, round(p_seconds, 2), p_wings, p_engine, p_tail, p_head)
  on conflict (player) do update set
    -- The name can always change. The flight only changes when it is longer.
    name = excluded.name,
    metres = greatest(mine.metres, excluded.metres),
    seconds = case when excluded.metres > mine.metres then excluded.seconds else mine.seconds end,
    wings = case when excluded.metres > mine.metres then excluded.wings else mine.wings end,
    engine = case when excluded.metres > mine.metres then excluded.engine else mine.engine end,
    tail = case when excluded.metres > mine.metres then excluded.tail else mine.tail end,
    head = case when excluded.metres > mine.metres then excluded.head else mine.head end,
    flown_at = case when excluded.metres > mine.metres then now() else mine.flown_at end
  returning mine.metres, mine.flown_at into v_metres, v_flown_at;

  -- Their place on the board.
  return (
    select count(*) + 1 from public.flights
    where metres > v_metres or (metres = v_metres and flown_at < v_flown_at)
  );
end;
$$;

revoke all on function public.submit_flight from public;
grant execute on function public.submit_flight to anon, authenticated;
