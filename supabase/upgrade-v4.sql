-- =====================================================================
-- EventDesk v4 upgrade: item library for quotations
-- (Catering → High tea / Main course / Breakfast / Lunch → menu items, etc.)
-- Safe to run on an existing database - keeps all your data.
-- Supabase Dashboard > SQL Editor > New query > paste > Run
-- =====================================================================

create table if not exists item_groups (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null default my_business_id() references businesses(id) on delete cascade,
  section     text not null,               -- Catering, Decoration, Light ...
  name        text not null,               -- High tea, Breakfast, Haldi ...
  mode        text not null default 'list' check (mode in ('list','lines')),
  -- list  = one heading with the ticked items listed under it (catering menus)
  -- lines = every ticked item is its own line with its own amount (decoration)
  options     text,                        -- one item per line; "Main gate -1 | 4000" sets a default amount
  sort        int default 0,
  created_at  timestamptz default now()
);
create index if not exists item_groups_business on item_groups(business_id, section, sort);

alter table item_groups enable row level security;
drop policy if exists "team reads library" on item_groups;
drop policy if exists "admin writes library" on item_groups;
create policy "team reads library" on item_groups for select using (business_id = my_business_id());
create policy "admin writes library" on item_groups for all using (business_id = my_business_id() and is_admin()) with check (business_id = my_business_id() and is_admin());

grant select, insert, update, delete on item_groups to authenticated, service_role;
