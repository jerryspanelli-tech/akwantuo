-- Persistent, versioned PlayCanvas world saves.
-- The browser can only save/load its own state through authenticated RPCs.

create table if not exists public.player_world_saves (
  player_id uuid primary key references auth.users(id) on delete cascade,
  save_data jsonb not null check (jsonb_typeof(save_data) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.player_world_saves enable row level security;

create policy "Players can read their own world save"
on public.player_world_saves for select to authenticated
using ((select auth.uid()) = player_id);

create policy "Players can create their own world save"
on public.player_world_saves for insert to authenticated
with check ((select auth.uid()) = player_id);

create policy "Players can update their own world save"
on public.player_world_saves for update to authenticated
using ((select auth.uid()) = player_id)
with check ((select auth.uid()) = player_id);

revoke all on public.player_world_saves from anon, authenticated;
grant select, insert, update on public.player_world_saves to authenticated;

create or replace function public.akwantuo_load_world_save()
returns jsonb
language plpgsql
security invoker
as $$
declare
  v_player uuid := auth.uid();
  v_save jsonb;
begin
  if v_player is null then
    raise exception 'Sign in required';
  end if;

  select jsonb_build_object(
    'save_data', save_data,
    'updated_at', updated_at
  )
  into v_save
  from public.player_world_saves
  where player_id = v_player;

  return v_save;
end;
$$;

create or replace function public.akwantuo_save_world_save(p_save jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_player uuid := auth.uid();
  v_updated_at timestamptz;
begin
  if v_player is null then
    raise exception 'Sign in required';
  end if;

  if p_save is null or jsonb_typeof(p_save) <> 'object' then
    raise exception 'Invalid world save';
  end if;

  if octet_length(p_save::text) > 32768 then
    raise exception 'World save is too large';
  end if;

  if p_save->>'schema_version' is distinct from '1' then
    raise exception 'Unsupported world save version';
  end if;

  insert into public.player_world_saves(player_id, save_data, updated_at)
  values (v_player, p_save, now())
  on conflict (player_id) do update
    set save_data = excluded.save_data,
        updated_at = excluded.updated_at
  returning updated_at into v_updated_at;

  return jsonb_build_object('saved', true, 'updated_at', v_updated_at);
end;
$$;

revoke all on function public.akwantuo_load_world_save() from public, anon;
revoke all on function public.akwantuo_save_world_save(jsonb) from public, anon;
grant execute on function public.akwantuo_load_world_save() to authenticated;
grant execute on function public.akwantuo_save_world_save(jsonb) to authenticated;
