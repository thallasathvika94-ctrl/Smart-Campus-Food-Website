
-- ============ ROLES ============
create type public.app_role as enum ('admin', 'staff', 'student');
create type public.order_status as enum ('placed', 'accepted', 'preparing', 'ready', 'completed', 'rejected', 'cancelled');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  email text not null default '',
  created_at timestamptz not null default now()
);
grant select on public.profiles to authenticated;
grant update (name) on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  role public.app_role not null default 'student'
);
create index user_roles_role_idx on public.user_roles (role);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = auth.uid() and role in ('staff', 'admin')) $$;

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
revoke execute on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated, service_role;

create policy "Read own profile, staff read all" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_staff()));
create policy "Update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Read own role, admins read all" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

-- New account: profile + role. The first account ever becomes the admin.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_role public.app_role := 'student';
begin
  perform pg_advisory_xact_lock(7426001);
  if not exists (select 1 from public.user_roles where role = 'admin') then
    v_role := 'admin';
  end if;
  insert into public.profiles (id, name, email)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(coalesce(new.email, ''), '@', 1)), coalesce(new.email, ''))
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, v_role)
  on conflict (user_id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ MENU ============
create table public.food_categories (
  id uuid primary key default gen_random_uuid(),
  category_name text not null unique,
  sort_order int not null default 0
);
grant select, insert, update, delete on public.food_categories to authenticated;
grant all on public.food_categories to service_role;
alter table public.food_categories enable row level security;
create policy "Signed-in users read categories" on public.food_categories for select to authenticated using (true);
create policy "Admins add categories" on public.food_categories for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins edit categories" on public.food_categories for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete categories" on public.food_categories for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create table public.food_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.food_categories(id) on delete restrict,
  name text not null,
  description text not null default '',
  price numeric(10,2) not null check (price > 0),
  image text,
  available boolean not null default true,
  prep_minutes int not null default 10 check (prep_minutes between 1 and 120),
  created_at timestamptz not null default now()
);
create index food_items_category_id_idx on public.food_items (category_id);
grant select, insert, update, delete on public.food_items to authenticated;
grant all on public.food_items to service_role;
alter table public.food_items enable row level security;
create policy "Signed-in users read food" on public.food_items for select to authenticated using (true);
create policy "Admins add food" on public.food_items for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins edit food" on public.food_items for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete food" on public.food_items for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- ============ ORDERS ============
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  total_amount numeric(10,2) not null check (total_amount >= 0),
  status public.order_status not null default 'placed',
  pickup_time timestamptz,
  prep_minutes int not null default 10,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_user_created_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status);
create index orders_created_idx on public.orders (created_at desc);
grant select on public.orders to authenticated;
grant all on public.orders to service_role;
alter table public.orders enable row level security;
create policy "Read own orders, staff read all" on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  food_id uuid references public.food_items(id) on delete set null,
  item_name text not null,
  quantity int not null check (quantity > 0),
  price numeric(10,2) not null
);
create index order_items_order_id_idx on public.order_items (order_id);
create index order_items_food_id_idx on public.order_items (food_id);
grant select on public.order_items to authenticated;
grant all on public.order_items to service_role;
alter table public.order_items enable row level security;
create policy "Read items of visible orders" on public.order_items for select to authenticated
  using (order_id in (select id from public.orders where user_id = (select auth.uid())) or (select public.is_staff()));

create table public.queue (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  token_number int not null,
  queue_date date not null,
  queue_status text not null default 'waiting' check (queue_status in ('waiting', 'preparing', 'ready', 'done', 'removed')),
  prep_minutes int not null default 10,
  created_at timestamptz not null default now(),
  unique (queue_date, token_number)
);
create index queue_status_created_idx on public.queue (queue_status, created_at);
grant select on public.queue to authenticated;
grant all on public.queue to service_role;
alter table public.queue enable row level security;
create policy "Signed-in users read the queue" on public.queue for select to authenticated using (true);

create table public.token_counters (
  queue_date date primary key,
  last_token int not null default 0
);
grant all on public.token_counters to service_role;
alter table public.token_counters enable row level security;

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status public.order_status not null,
  updated_at timestamptz not null default now()
);
create index order_status_history_order_idx on public.order_status_history (order_id, updated_at);
grant select on public.order_status_history to authenticated;
grant all on public.order_status_history to service_role;
alter table public.order_status_history enable row level security;
create policy "Read history of visible orders" on public.order_status_history for select to authenticated
  using (order_id in (select id from public.orders where user_id = (select auth.uid())) or (select public.is_staff()));

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  amount numeric(10,2) not null,
  payment_method text not null default 'cash' check (payment_method in ('cash', 'upi')),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'cancelled')),
  created_at timestamptz not null default now()
);
grant select on public.payments to authenticated;
grant all on public.payments to service_role;
alter table public.payments enable row level security;
create policy "Read payments of visible orders" on public.payments for select to authenticated
  using (order_id in (select id from public.orders where user_id = (select auth.uid())) or (select public.is_staff()));

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  order_id uuid not null unique references public.orders(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comments text not null default '' check (char_length(comments) <= 1000),
  created_at timestamptz not null default now()
);
create index feedback_user_idx on public.feedback (user_id);
grant select, insert on public.feedback to authenticated;
grant all on public.feedback to service_role;
alter table public.feedback enable row level security;
create policy "Read own feedback, staff read all" on public.feedback for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "Rate own completed orders" on public.feedback for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and order_id in (select id from public.orders where user_id = (select auth.uid()) and status = 'completed')
  );

-- ============ ORDER LOGIC ============
create or replace function public.place_order(p_items jsonb, p_pickup_time timestamptz, p_payment_method text)
returns uuid language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_order_id uuid;
  v_total numeric(10,2);
  v_prep int;
  v_requested int;
  v_matched int;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_token int;
begin
  if v_uid is null then raise exception 'Please sign in to order'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty';
  end if;
  if jsonb_array_length(p_items) > 50 then raise exception 'Too many items in one order'; end if;
  if p_payment_method not in ('cash', 'upi') then raise exception 'Choose how you will pay'; end if;
  if p_pickup_time is not null and (p_pickup_time < now() - interval '5 minutes' or p_pickup_time > now() + interval '1 day') then
    raise exception 'Choose a pickup time later today';
  end if;

  create temporary table _req on commit drop as
    select (e ->> 'food_id')::uuid as food_id, sum((e ->> 'quantity')::int)::int as qty
    from jsonb_array_elements(p_items) e
    group by 1;

  if exists (select 1 from _req where qty is null or qty < 1 or qty > 20) then
    raise exception 'Each item can be ordered 1 to 20 times';
  end if;

  select count(*) into v_requested from _req;
  select count(*), sum(f.price * r.qty), least(60, max(f.prep_minutes) + 2 * (sum(r.qty)::int - 1))
    into v_matched, v_total, v_prep
    from _req r join public.food_items f on f.id = r.food_id and f.available;
  if v_matched <> v_requested then
    raise exception 'Some items in your cart are no longer available';
  end if;

  insert into public.orders (user_id, total_amount, status, pickup_time, prep_minutes)
  values (v_uid, v_total, 'placed', p_pickup_time, v_prep)
  returning id into v_order_id;

  insert into public.order_items (order_id, food_id, item_name, quantity, price)
  select v_order_id, f.id, f.name, r.qty, f.price
  from _req r join public.food_items f on f.id = r.food_id;

  insert into public.token_counters (queue_date, last_token) values (v_today, 1)
  on conflict (queue_date) do update set last_token = public.token_counters.last_token + 1
  returning last_token into v_token;

  insert into public.queue (order_id, token_number, queue_date, queue_status, prep_minutes)
  values (v_order_id, v_token, v_today, 'waiting', v_prep);
  insert into public.order_status_history (order_id, status) values (v_order_id, 'placed');
  insert into public.payments (order_id, amount, payment_method, payment_status)
  values (v_order_id, v_total, p_payment_method, 'pending');

  drop table _req;
  return v_order_id;
end $$;

create or replace function public.apply_order_status(p_order_id uuid, p_status public.order_status)
returns void language plpgsql security definer set search_path = public
as $$
begin
  update public.orders set status = p_status, updated_at = now() where id = p_order_id;
  update public.queue set queue_status = case p_status
      when 'placed' then 'waiting' when 'accepted' then 'waiting'
      when 'preparing' then 'preparing' when 'ready' then 'ready'
      when 'completed' then 'done' else 'removed' end
    where order_id = p_order_id;
  insert into public.order_status_history (order_id, status) values (p_order_id, p_status);
  update public.payments set payment_status = case
      when p_status = 'completed' then 'paid'
      when p_status in ('rejected', 'cancelled') then 'cancelled'
      else payment_status end
    where order_id = p_order_id;
end $$;
revoke execute on function public.apply_order_status(uuid, public.order_status) from public, anon, authenticated;

create or replace function public.update_order_status(p_order_id uuid, p_status public.order_status)
returns void language plpgsql security definer set search_path = public
as $$
declare v_current public.order_status;
begin
  if not public.is_staff() then raise exception 'Only canteen staff can update orders'; end if;
  select status into v_current from public.orders where id = p_order_id for update;
  if v_current is null then raise exception 'Order not found'; end if;
  if not (
    (v_current = 'placed' and p_status in ('accepted', 'rejected'))
    or (v_current = 'accepted' and p_status in ('preparing', 'rejected'))
    or (v_current = 'preparing' and p_status = 'ready')
    or (v_current = 'ready' and p_status = 'completed')
  ) then
    raise exception 'This order cannot move from % to %', v_current, p_status;
  end if;
  perform public.apply_order_status(p_order_id, p_status);
end $$;

create or replace function public.cancel_order(p_order_id uuid)
returns void language plpgsql security definer set search_path = public
as $$
declare v_current public.order_status; v_owner uuid;
begin
  select status, user_id into v_current, v_owner from public.orders where id = p_order_id for update;
  if v_current is null or v_owner <> auth.uid() then raise exception 'Order not found'; end if;
  if v_current <> 'placed' then
    raise exception 'This order has already been accepted and can no longer be cancelled';
  end if;
  perform public.apply_order_status(p_order_id, 'cancelled');
end $$;

create or replace function public.set_food_availability(p_food_id uuid, p_available boolean)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_staff() then raise exception 'Only canteen staff can change availability'; end if;
  update public.food_items set available = p_available where id = p_food_id;
end $$;

create or replace function public.set_user_role(p_user_id uuid, p_role public.app_role)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Only admins can change roles'; end if;
  if p_user_id = auth.uid() then raise exception 'You cannot change your own role'; end if;
  insert into public.user_roles (user_id, role) values (p_user_id, p_role)
  on conflict (user_id) do update set role = excluded.role;
end $$;

-- ============ REPORTS (admin only, run with the caller's own access) ============
create or replace function public.admin_dashboard_stats()
returns json language plpgsql stable set search_path = public
as $$
declare v_today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Admins only'; end if;
  return json_build_object(
    'total_orders', (select count(*) from public.orders),
    'todays_revenue', (select coalesce(sum(total_amount), 0) from public.orders
        where status = 'completed' and (created_at at time zone 'Asia/Kolkata')::date = v_today),
    'total_students', (select count(*) from public.user_roles where role = 'student'),
    'total_staff', (select count(*) from public.user_roles where role = 'staff'),
    'total_food_items', (select count(*) from public.food_items),
    'pending_orders', (select count(*) from public.orders where status in ('placed', 'accepted', 'preparing', 'ready')),
    'completed_orders', (select count(*) from public.orders where status = 'completed')
  );
end $$;

create or replace function public.sales_by_period(p_period text, p_count int)
returns table (bucket date, revenue numeric, orders bigint)
language plpgsql stable set search_path = public
as $$
declare v_today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Admins only'; end if;
  if p_period not in ('day', 'week', 'month') then raise exception 'Unknown period'; end if;
  p_count := greatest(1, least(p_count, 60));
  return query
    with buckets as (
      select (date_trunc(p_period, v_today::timestamp) - (n || ' ' || p_period)::interval)::date as b
      from generate_series(0, p_count - 1) n
    )
    select b.b, coalesce(sum(o.total_amount), 0)::numeric, count(o.id)
    from buckets b
    left join public.orders o
      on o.status = 'completed'
      and date_trunc(p_period, (o.created_at at time zone 'Asia/Kolkata'))::date = b.b
    group by b.b order by b.b;
end $$;

create or replace function public.popular_items(p_limit int)
returns table (item_name text, quantity bigint, revenue numeric)
language plpgsql stable set search_path = public
as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Admins only'; end if;
  return query
    select oi.item_name, sum(oi.quantity)::bigint, sum(oi.quantity * oi.price)::numeric
    from public.order_items oi join public.orders o on o.id = oi.order_id
    where o.status not in ('rejected', 'cancelled')
    group by oi.item_name order by 2 desc, 1 limit greatest(1, least(p_limit, 50));
end $$;

create or replace function public.order_status_counts()
returns table (status public.order_status, total bigint)
language plpgsql stable set search_path = public
as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Admins only'; end if;
  return query select o.status, count(*) from public.orders o group by o.status;
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.place_order(jsonb, timestamptz, text)',
    'public.update_order_status(uuid, public.order_status)',
    'public.cancel_order(uuid)',
    'public.set_food_availability(uuid, boolean)',
    'public.set_user_role(uuid, public.app_role)',
    'public.admin_dashboard_stats()',
    'public.sales_by_period(text, int)',
    'public.popular_items(int)',
    'public.order_status_counts()'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;

-- ============ LIVE UPDATES ============
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.queue;

-- ============ FOOD PHOTOS (admin uploads) ============
create policy "Admins read food photos" on storage.objects for select to authenticated
  using (bucket_id = 'food-images' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins upload food photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'food-images' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins replace food photos" on storage.objects for update to authenticated
  using (bucket_id = 'food-images' and (select public.has_role((select auth.uid()), 'admin')))
  with check (bucket_id = 'food-images' and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete food photos" on storage.objects for delete to authenticated
  using (bucket_id = 'food-images' and (select public.has_role((select auth.uid()), 'admin')));

-- ============ SAMPLE MENU ============
insert into public.food_categories (id, category_name, sort_order) values
  ('00000000-0000-0000-0000-0000000000a1', 'Rice & Biryani', 1),
  ('00000000-0000-0000-0000-0000000000a2', 'South Indian', 2),
  ('00000000-0000-0000-0000-0000000000a3', 'Fast Food', 3),
  ('00000000-0000-0000-0000-0000000000a4', 'Snacks', 4),
  ('00000000-0000-0000-0000-0000000000a5', 'Beverages', 5);

insert into public.food_items (category_id, name, description, price, image, prep_minutes) values
  ('00000000-0000-0000-0000-0000000000a1', 'Veg Biryani', 'Fragrant basmati rice with garden vegetables, fried onions and a side of raita.', 80, '/__l5e/assets-v1/VEGB/veg-biryani.jpg', 12),
  ('00000000-0000-0000-0000-0000000000a1', 'Chicken Biryani', 'Slow-cooked saffron rice with tender chicken, served with raita.', 120, '/__l5e/assets-v1/CHKB/chicken-biryani.jpg', 15),
  ('00000000-0000-0000-0000-0000000000a1', 'Fried Rice', 'Indo-Chinese style rice tossed with crunchy vegetables and spring onion.', 90, '/__l5e/assets-v1/FRIED/fried-rice.jpg', 10),
  ('00000000-0000-0000-0000-0000000000a2', 'Masala Dosa', 'Crisp golden dosa filled with spiced potato, with chutney and sambar.', 60, '/__l5e/assets-v1/DOSA/masala-dosa.jpg', 8),
  ('00000000-0000-0000-0000-0000000000a3', 'Veg Sandwich', 'Grilled sandwich with cucumber, tomato and green chutney.', 50, '/__l5e/assets-v1/SAND/veg-sandwich.jpg', 6),
  ('00000000-0000-0000-0000-0000000000a3', 'Burger', 'Crispy veg patty with lettuce, tomato and cheese in a sesame bun.', 70, '/__l5e/assets-v1/BURG/burger.jpg', 8),
  ('00000000-0000-0000-0000-0000000000a3', 'Pizza', 'Personal cheese pizza topped with capsicum, onion and sweetcorn.', 100, '/__l5e/assets-v1/PIZZA/pizza.jpg', 14),
  ('00000000-0000-0000-0000-0000000000a4', 'Samosa', 'Two crisp samosas with mint and tamarind chutney.', 20, '/__l5e/assets-v1/SAMO/samosa.jpg', 3),
  ('00000000-0000-0000-0000-0000000000a5', 'Tea', 'Hot masala chai, brewed fresh.', 15, '/__l5e/assets-v1/TEA/tea.jpg', 2),
  ('00000000-0000-0000-0000-0000000000a5', 'Coffee', 'Frothy South Indian filter coffee.', 25, '/__l5e/assets-v1/COFFEE/coffee.jpg', 3);
