-- Pin the search path for both invoker functions.
-- All relations and auth helpers are schema-qualified in the function bodies.
alter function public.akwantuo_load_world_save() set search_path = '';
alter function public.akwantuo_save_world_save(jsonb) set search_path = '';
