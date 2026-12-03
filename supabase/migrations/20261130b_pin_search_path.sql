-- Advisor: function_search_path_mutable on two functions. Pin the schema lookup
-- order; neither body needs anything outside pg_catalog + public.
alter function public.guard_social_columns() set search_path = pg_catalog, public;
alter function public.storefront_layout_ok(jsonb) set search_path = pg_catalog, public;
