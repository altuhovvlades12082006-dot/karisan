-- Additive, service-only operations. Does not enable orders or change real prices.
begin;
alter table public.products add column if not exists promotion jsonb;

alter function public.server_save_catalog_product(jsonb) rename to server_save_catalog_product_before_promotions;
revoke all on function public.server_save_catalog_product_before_promotions(jsonb) from public,anon,authenticated,service_role;
create function public.server_save_catalog_product(payload jsonb) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare promo jsonb; result jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('catalog:'||(payload->'product'->>'id'),0));
 select promotion into promo from public.products where id=payload->'product'->>'id' for update;
 if promo is not null then
  if exists(select 1 from public.product_variants v where v.product_id=payload->'product'->>'id' and v.is_active and not exists(select 1 from jsonb_array_elements(payload->'product'->'variants') x where x->>'id'=v.id and (x->>'price')::numeric is not distinct from v.price))
   or exists(select 1 from jsonb_array_elements(payload->'product'->'variants') x where not exists(select 1 from public.product_variants v where v.product_id=payload->'product'->>'id' and v.id=x->>'id' and v.is_active))
  then raise exception 'promotion_prices_locked'; end if;
 end if;
 result:=public.server_save_catalog_product_before_promotions(payload);
 return jsonb_set(result,'{product,promotion}',coalesce(promo,'null'::jsonb),true);
end $$;

create function public.server_product_promotion(payload jsonb) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare p public.products; originals jsonb; percent integer; action text:=payload->>'action';
begin
 if coalesce(payload->>'id','') !~ '^[A-Za-z0-9_-]{1,60}$' or coalesce(action,'') not in ('start','stop') then raise exception 'invalid_promotion'; end if;
 perform pg_advisory_xact_lock(hashtextextended('catalog:'||(payload->>'id'),0));
 select * into p from public.products where id=payload->>'id' for update;
 if not found or p.version is distinct from (payload->>'version')::integer then raise exception 'catalog_conflict'; end if;
 perform 1 from public.product_variants where product_id=p.id order by id for update;
 if action='start' then
  percent:=(payload->>'percent')::integer;
  if percent is null or percent not between 1 and 90 or p.promotion is not null then raise exception 'invalid_promotion'; end if;
  select jsonb_object_agg(id,price) into originals from public.product_variants where product_id=p.id and is_active;
  if originals is null or exists(select 1 from public.product_variants where product_id=p.id and is_active and (price is null or price<=0 or round(price*(100-percent)/100,2)<=0)) then raise exception 'invalid_promotion'; end if;
  update public.product_variants set price=round(price*(100-percent)/100,2) where product_id=p.id and is_active;
  update public.products set promotion=jsonb_build_object('percent',percent,'original_prices',originals,'started_at',now()),version=version+1,updated_at=now(),base_price=(select min(price) from public.product_variants where product_id=p.id and is_active) where id=p.id;
 else
  if p.promotion is null then raise exception 'invalid_promotion'; end if;
  update public.product_variants set price=(p.promotion->'original_prices'->>id)::numeric where product_id=p.id and is_active;
  update public.products set promotion=null,version=version+1,updated_at=now(),base_price=(select min(price) from public.product_variants where product_id=p.id and is_active) where id=p.id;
 end if;
 return jsonb_build_object('ok',true);
end $$;

-- Customer identity is supplied only by the authenticated server, never the cart.
alter function public.create_storefront_order(jsonb) rename to create_storefront_order_before_accounts;
revoke all on function public.create_storefront_order_before_accounts(jsonb) from public,anon,authenticated,service_role;
create function public.create_storefront_order(payload jsonb) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare receipt jsonb; account_id uuid; verified_email text;
begin
 if payload->>'account_user_id' is not null then
  account_id:=(payload->>'account_user_id')::uuid;
  select email into verified_email from auth.users where id=account_id and email_confirmed_at is not null;
  if verified_email is null or lower(verified_email) is distinct from lower(payload->>'customer_email') then raise exception 'invalid_account'; end if;
 end if;
 receipt:=public.create_storefront_order_before_accounts(payload);
 if account_id is not null then
  update public.orders set delivery_reference=jsonb_set(coalesce(delivery_reference,'{}'),'{account_user_id}',to_jsonb(account_id::text),true) where id=(receipt->>'id')::uuid;
 end if;
 return receipt;
end $$;
revoke all on function public.server_save_catalog_product(jsonb),public.server_product_promotion(jsonb),public.create_storefront_order(jsonb) from public,anon,authenticated;
grant execute on function public.server_save_catalog_product(jsonb),public.server_product_promotion(jsonb),public.create_storefront_order(jsonb) to service_role;
commit;
