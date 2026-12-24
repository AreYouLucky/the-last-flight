-- Makes room for the harder stages, where points count up to double and he flies
-- faster. Run it after the first two scripts, before the new game goes online.
-- It changes no flights and no names.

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
  -- even at double points, nobody gets 8 points per metre.
  if p_points is null or p_metres is null or p_seconds is null
    or p_metres < 1 or p_metres > p_seconds * 130 + 10
    or p_points < p_metres or p_points > p_metres::bigint * 8 + 100 then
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
