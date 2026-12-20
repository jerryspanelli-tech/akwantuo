-- Residential property catalogue and atomic wallet purchase flow for AKWANTUO.
-- Catalogue starts empty: no homes, prices, or world coordinates are invented.

create table if not exists public.residential_property_catalog (
  property_id text primary key
    check (char_length(property_id) between 3 and 120),
  property_name text not null
    check (char_length(property_name) between 1 and 120),
  property_type text not null
    check (property_type in ('house','apartment','villa','estate')),
  world_asset_key text not null
    check (char_length(world_asset_key) between 1 and 160),
  price_pesewas bigint not null check (price_pesewas > 0),
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists residential_property_catalog_active_idx
  on public.residential_property_catalog(active, property_name);

alter table public.residential_property_catalog enable row level security;
drop policy if exists "Players can view active residential properties"
  on public.residential_property_catalog;
create policy "Players can view active residential properties"
  on public.residential_property_catalog
  for select to authenticated using (active = true);

revoke all on public.residential_property_catalog from anon, authenticated;
grant select on public.residential_property_catalog to authenticated;

alter table public.game_transactions
  drop constraint if exists game_transactions_transaction_type_check;
alter table public.game_transactions
  add constraint game_transactions_transaction_type_check
  check (transaction_type in ('starter_grant','shop_purchase','asset_purchase','property_purchase','job_earning'));

create or replace function private.akwantuo_purchase_property(p_property_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_player uuid := auth.uid();
  v_listing public.residential_property_catalog%rowtype;
  v_balance bigint;
  v_transaction_id bigint;
begin
  if v_player is null then
    raise exception 'Sign in required';
  end if;
  if p_property_id is null or char_length(p_property_id) not between 3 and 120 then
    raise exception 'Invalid property selection';
  end if;

  select * into v_listing
  from public.residential_property_catalog
  where property_id = p_property_id and active = true
  for update;
  if not found then
    raise exception 'Property is not available';
  end if;

  if exists (
    select 1 from public.player_properties
    where property_id = v_listing.property_id
  ) then
    raise exception 'This property already has an owner';
  end if;

  select balance_pesewas into v_balance
  from public.player_wallets
  where player_id = v_player
  for update;
  if not found then
    raise exception 'Player wallet is not ready';
  end if;
  if v_balance < v_listing.price_pesewas then
    raise exception 'Insufficient funds';
  end if;

  update public.player_wallets
  set balance_pesewas = balance_pesewas - v_listing.price_pesewas,
      updated_at = now()
  where player_id = v_player;

  insert into public.game_transactions(
    player_id, transaction_type, amount_pesewas, details
  ) values (
    v_player, 'property_purchase', -v_listing.price_pesewas,
    jsonb_build_object(
      'property_id', v_listing.property_id,
      'property_name', v_listing.property_name,
      'property_type', v_listing.property_type,
      'world_asset_key', v_listing.world_asset_key,
      'currency', 'GHS'
    )
  ) returning id into v_transaction_id;

  insert into public.player_properties(
    property_id, owner_id, property_name, property_type, is_locked
  ) values (
    v_listing.property_id, v_player, v_listing.property_name,
    v_listing.property_type, true
  );

  return jsonb_build_object(
    'property_id', v_listing.property_id,
    'property_name', v_listing.property_name,
    'property_type', v_listing.property_type,
    'world_asset_key', v_listing.world_asset_key,
    'transaction_id', v_transaction_id,
    'price_pesewas', v_listing.price_pesewas,
    'balance_pesewas', v_balance - v_listing.price_pesewas,
    'is_locked', true
  );
end;
$$;

revoke all on function private.akwantuo_purchase_property(text)
  from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.akwantuo_purchase_property(text)
  to authenticated;

create or replace function public.akwantuo_purchase_property(p_property_id text)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.akwantuo_purchase_property(p_property_id);
$$;

revoke all on function public.akwantuo_purchase_property(text)
  from public, anon;
grant execute on function public.akwantuo_purchase_property(text)
  to authenticated;