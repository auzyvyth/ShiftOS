-- TRACK-GAPS (owner, 2026-12-30: "Fix both"): /for-salesmen sends 'landing_whatsapp_click' when someone
-- inside TikTok / Instagram / Facebook taps its WhatsApp button. The type was in neither /api/track's list
-- (lib/analyticsEvent.js) nor this CHECK, so no tap was ever stored. No other change.
-- NOT APPLIED: waits for the owner's word, 00:00-09:00 MYT, nobody live. Safe before or after the code ships:
-- until it runs, the API's insert is refused and logged, and nothing on the page changes.
begin;

alter table public.analytics_events drop constraint if exists analytics_events_event_type_check;
alter table public.analytics_events add constraint analytics_events_event_type_check
  check (event_type = any (array[
    'link_visit','car_view','whatsapp_click','call_click','page_view','page_exit','store_visit',
    'calculator_view','card_click','booking_click','share','minipage_view','minipage_card_click',
    'pwa_installed','landing_page_view','landing_page_exit','enquiry','listing_view','search_run',
    'listing_impressions','signin_prompt','signin_done','car_saved','engaged','machine',
    'landing_whatsapp_click'
  ]));

commit;

-- Verify after applying (read-only):
--   select pg_get_constraintdef(oid) from pg_constraint where conname = 'analytics_events_event_type_check';
