# Going live, for free

The game is a set of plain files, hosted by **Vercel**. The leaderboards are three
tables in **Supabase**, and a fourth keeps the flights that players share. Both have a free plan that is enough to start with.

## 1. Supabase: the leaderboard

1. Create a project at [supabase.com](https://supabase.com). Pick the region
   closest to your players.
2. Open **SQL Editor**. Paste in and run each of these once, in this order:
   1. [`20261224000000_leaderboard.sql`](../supabase/migrations/20261224000000_leaderboard.sql)
   2. [`20261224120000_points.sql`](../supabase/migrations/20261224120000_points.sql)
   3. [`20261225000000_stages.sql`](../supabase/migrations/20261225000000_stages.sql)
   4. [`20261225120000_daily.sql`](../supabase/migrations/20261225120000_daily.sql)
   5. [`20261227000000_rush_and_races.sql`](../supabase/migrations/20261227000000_rush_and_races.sql)

   If the leaderboard is already online, run only the ones that are new, **before** the new
   game goes online. Otherwise the best scores of the later stages may be refused, and the newest leaderboards stay empty.
3. From the project's settings, copy two things:
   - the **project URL**, like `https://abcd.supabase.co`
   - the **publishable key**, which starts with `sb_publishable_`

The publishable key is made to be public. Never use the **secret** key in the game.

To try it on your computer first, copy `.env.example` to `.env.local`, fill in the
two values and run `npm run dev`.

## 2. Vercel: the game

1. Put this folder in its own GitHub repository.
2. In [Vercel](https://vercel.com), choose **Add New > Project** and import it.
   `vercel.json` holds the build settings, so leave them alone. If Vercel suggests
   **Services** because it found two apps, choose **Vite** instead: one build already
   makes both, with the game at `/` and the old 2D prototype at `/2d`.
3. Under **Environment Variables**, add:

   | Name | Value |
   | --- | --- |
   | `VITE_SUPABASE_URL` | the project URL |
   | `VITE_SUPABASE_KEY` | the publishable key |

4. Deploy. If you change these values later, deploy again: they are built into the
   game.

## Good to know

- **Supabase pauses quiet free projects** after about a week with almost no use. It
  emails you first, and you can resume from its dashboard. The game keeps working
  while it is paused; only the leaderboard stops.
- **Before earning money from the game** (ads or sales), check in Vercel's terms
  whether the free plan still allows it.
- **Scores can be faked** by someone determined, because the flight happens in the
  player's own browser. The database refuses impossible speeds, unknown equipment,
  bad names and floods of new players, but not a believable lie.
- **To remove a score**, open the `flights` table (or `daily_flights` or `rush_flights`) in Supabase and delete the row.
- There is no filter for rude names yet.
- A player's row belongs to the browser they played in. Another device, or cleared
  browser data, starts a new row.

## Changing the equipment later

If you add an item to `src/flight/equipment.ts`, the database must learn its name
too, in a new migration. `npm test` fails until it does.
