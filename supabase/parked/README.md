# Parked SQL — written, NOT applied

SQL that is ready but serves nobody yet. Owner's rule (2026-10-28): before any migration, check
whether a surface with real users will use it; if not, it waits here. Not in `supabase/migrations/`
on purpose: nothing should treat these as pending or apply them by accident.

When the surface goes live, re-check each file against the live DB (things drift), give it a fresh
dated name, move it to `supabase/migrations/`, and apply it in the after-midnight window.

| File | What it does | Waiting for | Parked |
|---|---|---|---|
| `drop_dead_sql.sql` | Drops 20 unused functions + empty tables (car hunts, workshops, `broadcast_logs`, `dealer_products.workshop_id`). Re-verified 2026-10-28: no code or DB object uses any of it, all tables 0 rows. | Dealer dashboard in use (it unblocks a dealer's hard-delete of a car) or a DB cleanup round. | 2026-10-28 |
| `new_car_auto_cards.sql` | NEWCAR-4: a brand advisor gets every model of their brand on their page by itself: at onboarding (covers console-made accounts too) and when a model gets its first photos. Never re-adds a model the advisor took off. Then run `select _new_car_fill_seller(id) from profiles where new_car_brand in (Toyota,Honda)` once for advisors who joined before photos existed (1 Toyota advisor has 0 cards). | The owner's go-ahead (declined once, 2026-11-13). Until then signup still adds every model with photos from the browser (`SalesmanOnboarding.jsx:617`). | 2026-11-13 |
