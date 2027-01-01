-- Dealer plan car limits (owner, 2027-01-01): Starter 100, Growth 300, Pro 800.
-- plan_config is what the listing-cap triggers read; src/utils/planConfig.js is its copy for the
-- pages (/dms, /plans, dealer sign up). Group stays unlimited, seller plans are untouched.
-- Run it before releasing that code to drevo.my (00:00-09:00 MYT window).
update public.plan_config set listing_cap = 100 where plan::text = 'dealer_starter';
update public.plan_config set listing_cap = 300 where plan::text = 'dealer_growth';
update public.plan_config set listing_cap = 800 where plan::text = 'dealer_pro';
