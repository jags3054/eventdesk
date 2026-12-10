-- =====================================================================
-- EventDesk - full database schema for Supabase (fresh install)
-- Admin + employee logins, Elegance-style quotations, tasks.
--
-- Run this whole file in Supabase Dashboard > SQL Editor > New query.
-- WARNING: it removes the old EventDesk tables and their data (v1 had
-- no real data yet). Your Supabase login accounts are kept.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------- Remove v1 tables ----------
drop function if exists get_shared_quotation(uuid);
drop function if exists make_default_plan(uuid, numeric);
drop function if exists get_event_vendors(uuid);
drop function if exists get_shared_invoice(uuid);
drop function if exists get_shared_receipt(uuid);
drop function if exists get_public_site(uuid);
drop function if exists submit_enquiry(uuid, text, text, text, text, date, int, text, text);
drop function if exists site_business(uuid);
drop table if exists website_videos, website_gallery, event_schedule, payment_plan, item_groups, activity_log, checklist_items, event_costs, payments, meetings, followups,
  quotation_images, quotation_items, quotations, lead_deals, leads, package_items, packages,
  services, vendors, tasks, business_settings, members, businesses cascade;

-- =====================================================================
-- Businesses and team members
-- =====================================================================
create table businesses (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  created_at timestamptz default now()
);

create table members (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  business_id uuid not null references businesses(id) on delete cascade,
  role        text not null default 'employee' check (role in ('admin','employee')),
  name        text,
  login       text,          -- email or login ID shown in the Team page
  phone       text,
  active      boolean not null default true,
  created_at  timestamptz default now()
);

-- Which business the signed-in user belongs to
create or replace function my_business_id() returns uuid
language sql stable security definer set search_path = public as $$
  select business_id from members where user_id = auth.uid() and active
$$;

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where user_id = auth.uid() and active and role = 'admin')
$$;

-- =====================================================================
-- Business settings (letterhead, quotation defaults)
-- =====================================================================
create table business_settings (
  business_id       uuid primary key references businesses(id) on delete cascade,
  business_name     text,
  tagline           text,
  phone             text,
  email             text,
  address           text,
  gstin             text,
  facebook          text,
  instagram         text,
  services_line     text default 'Wedding • Reception • Engagement • Baby Shower • Birthday Party • Corporate Events',
  logo_url          text,
  header_image_url  text,
  footer_image_url  text,
  bank_details      text,
  terms             text,
  default_gst       numeric default 0,
  quote_prefix      text default 'QT',
  followup_days     int default 3,
  updated_at        timestamptz default now()
);

-- First sign-up: creates the business and makes the user its admin
create or replace function create_business(p_name text, p_owner_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare bid uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if exists (select 1 from members where user_id = auth.uid()) then
    raise exception 'This login already belongs to a business';
  end if;
  insert into businesses(name) values (p_name) returning id into bid;
  insert into members(user_id, business_id, role, name, login)
    values (auth.uid(), bid, 'admin', p_owner_name, (select email from auth.users where id = auth.uid()));
  insert into business_settings(business_id, business_name) values (bid, p_name);
  return bid;
end $$;

-- =====================================================================
-- Price list and packages (admin only)
-- =====================================================================
create table services (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null default my_business_id() references businesses(id) on delete cascade,
  name        text not null,
  category    text,           -- becomes the "Particular" column
  unit        text default 'lump sum',
  price       numeric not null default 0,
  description text,
  active      boolean default true,
  created_at  timestamptz default now()
);

create table packages (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null default my_business_id() references businesses(id) on delete cascade,
  name        text not null,
  description text,
  created_at  timestamptz default now()
);

create table package_items (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null default my_business_id() references businesses(id) on delete cascade,
  package_id  uuid not null references packages(id) on delete cascade,
  section     text,
  title       text,
  style       text default 'normal',
  details     text,
  quantity    numeric,
  rate        numeric,
  amount      numeric,
  sort        int default 0
);

-- =====================================================================
-- Enquiries / events (all team members)
-- =====================================================================
create table leads (
  id             uuid primary key default gen_random_uuid(),
  business_id    uuid not null default my_business_id() references businesses(id) on delete cascade,
  customer_name  text not null,
  phone          text,
  email          text,
  event_type     text,
  event_date     date,
  event_end_date date,
  event_time     text,
  venue          text,
  guests         int,
  budget         numeric,
  source         text,
  status         text not null default 'new'
                 check (status in ('new','quoted','negotiating','confirmed','completed','lost')),
  lost_reason    text,
  notes          text,
  created_by     uuid default auth.uid(),
  created_at     timestamptz default now(),
  updated_at     timestamptz default now()
);
create index leads_business_date on leads(business_id, event_date);

-- Final agreed amount, kept separate so employees cannot read it (admin only)
create table lead_deals (
  lead_id      uuid primary key references leads(id) on delete cascade,
  business_id  uuid not null default my_business_id() references businesses(id) on delete cascade,
  final_amount numeric,
  updated_at   timestamptz default now()
);

-- =====================================================================
-- Quotations (admin only)
-- =====================================================================
create table quotations (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null default my_business_id() references businesses(id) on delete cascade,
  lead_id      uuid not null references leads(id) on delete cascade,
  quote_number text,
  version      int default 1,
  client_title text,          -- "Waychal weds Haval"
  event_name   text,          -- "Wedding Event"
  venue        text,
  date_text    text,          -- "27th – 28th Feb. 2026"
  pax_text     text,          -- "150 – 600 Pax"
  quote_date   date default current_date,
  valid_until  date,
  discount     numeric default 0,
  gst_percent  numeric default 0,
  notes        text,
  terms        text,
  status       text not null default 'draft' check (status in ('draft','sent','accepted','rejected')),
  share_token  uuid not null default gen_random_uuid() unique,
  created_at   timestamptz default now()
);
create index quotations_lead on quotations(lead_id);

-- One line of the Description column. Lines are grouped by section (Particular).
create table quotation_items (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null default my_business_id() references businesses(id) on delete cascade,
  quotation_id uuid not null references quotations(id) on delete cascade,
  sort         int default 0,
  section      text,          -- Catering, Decoration, Light ...
  title        text,          -- the line text, e.g. "Dinner for 150pax:"
  style        text default 'normal' check (style in ('normal','bold','underline')),
  details      text,          -- extra lines under it (menu items etc.)
  quantity     numeric,
  rate         numeric,
  amount       numeric
);

-- Reference photos shown after the table (Haldi, Sangeet, Entry gate ...)
create table quotation_images (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null default my_business_id() references businesses(id) on delete cascade,
  quotation_id uuid not null references quotations(id) on delete cascade,
  caption      text,
  image_url    text not null,
  sort         int default 0
);

-- =====================================================================
-- Follow-ups, meetings, tasks (all team members)
-- =====================================================================
create table followups (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null default my_business_id() references businesses(id) on delete cascade,
  lead_id     uuid not null references leads(id) on delete cascade,
  due_date    date not null default current_date,
  note        text,
  done        boolean default false,
  done_at     timestamptz,
  created_at  timestamptz default now()
);

create table meetings (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null default my_business_id() references businesses(id) on delete cascade,
  lead_id      uuid references leads(id) on delete set null,
  title        text not null,
  meeting_date date not null,
  meeting_time text,
  location     text,
  notes        text,
  created_at   timestamptz default now()
);

create table tasks (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null default my_business_id() references businesses(id) on delete cascade,
  lead_id     uuid references leads(id) on delete cascade,
  title       text not null,
  notes       text,
  assigned_to uuid references members(user_id) on delete set null,
  due_date    date,
  done        boolean not null default false,
  done_at     timestamptz,
  done_by     uuid,
  sort        int default 0,
  created_by  uuid default auth.uid(),
  created_at  timestamptz default now()
);

-- =====================================================================
-- Money (admin only)
-- =====================================================================
create table payments (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null default my_business_id() references businesses(id) on delete cascade,
  lead_id     uuid not null references leads(id) on delete cascade,
  amount      numeric not null,
  paid_on     date default current_date,
  mode        text default 'upi',
  note        text,
  created_at  timestamptz default now()
);

create table vendors (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null default my_business_id() references businesses(id) on delete cascade,
  name        text not null,
  category    text,
  phone       text,
  email       text,
  notes       text,
  created_at  timestamptz default now()
);

create table event_costs (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null default my_business_id() references businesses(id) on delete cascade,
  lead_id     uuid not null references leads(id) on delete cascade,
  vendor_id   uuid references vendors(id) on delete set null,
  description text not null,
  amount      numeric not null default 0,
  paid_amount numeric not null default 0,
  created_at  timestamptz default now()
);

-- ---------- updated_at trigger ----------
create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger leads_updated_at before update on leads for each row execute function set_updated_at();

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table businesses enable row level security;
create policy "read own business" on businesses for select using (id = my_business_id());
create policy "admin edits business" on businesses for update using (id = my_business_id() and is_admin());

alter table members enable row level security;
create policy "read team" on members for select using (business_id = my_business_id());
-- Adding / changing members is done by the server (Team page) or create_business().

alter table business_settings enable row level security;
create policy "team reads settings" on business_settings for select using (business_id = my_business_id());
create policy "admin writes settings" on business_settings for update using (business_id = my_business_id() and is_admin());

-- Tables every team member can fully use
do $$
declare t text;
begin
  foreach t in array array['followups','meetings'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "team access" on %I for all using (business_id = my_business_id()) with check (business_id = my_business_id())', t);
  end loop;
end $$;

-- Tables only the admin can see or change (prices, revenue, costs)
do $$
declare t text;
begin
  foreach t in array array['services','packages','package_items','lead_deals','quotations',
                           'quotation_items','quotation_images','payments','event_costs'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "admin only" on %I for all using (business_id = my_business_id() and is_admin()) with check (business_id = my_business_id() and is_admin())', t);
  end loop;
end $$;

-- Enquiries: team can view, add and edit; only admin deletes
alter table leads enable row level security;
create policy "team reads leads"   on leads for select using (business_id = my_business_id());
create policy "team adds leads"    on leads for insert with check (business_id = my_business_id());
create policy "team edits leads"   on leads for update using (business_id = my_business_id()) with check (business_id = my_business_id());
create policy "admin deletes leads" on leads for delete using (business_id = my_business_id() and is_admin());

-- Vendors: team can view contacts; only admin changes them
alter table vendors enable row level security;
create policy "team reads vendors" on vendors for select using (business_id = my_business_id());
create policy "admin writes vendors" on vendors for all using (business_id = my_business_id() and is_admin()) with check (business_id = my_business_id() and is_admin());

-- Tasks: team sees all, anyone can add; employees update tasks assigned to them (or unassigned)
alter table tasks enable row level security;
create policy "team reads tasks" on tasks for select using (business_id = my_business_id());
create policy "team adds tasks"  on tasks for insert with check (business_id = my_business_id());
create policy "update own tasks" on tasks for update
  using (business_id = my_business_id() and (is_admin() or assigned_to = auth.uid() or assigned_to is null))
  with check (business_id = my_business_id());
create policy "admin deletes tasks" on tasks for delete using (business_id = my_business_id() and is_admin());

-- =====================================================================
-- Public quotation link (customer opens it without login)
-- =====================================================================
create or replace function get_shared_quotation(token uuid)
returns json language sql security definer set search_path = public as $$
  select json_build_object(
    'quotation', to_json(q),
    'items',  coalesce((select json_agg(i order by i.sort) from quotation_items i where i.quotation_id = q.id), '[]'::json),
    'images', coalesce((select json_agg(m order by m.sort) from quotation_images m where m.quotation_id = q.id), '[]'::json),
    'lead', json_build_object('customer_name', l.customer_name, 'event_type', l.event_type,
            'event_date', l.event_date, 'venue', l.venue, 'guests', l.guests),
    'business', (select to_json(b) from business_settings b where b.business_id = q.business_id)
  )
  from quotations q join leads l on l.id = q.lead_id
  where q.share_token = token
$$;

-- =====================================================================
-- File storage: letterhead / logo and quotation photos
-- =====================================================================
insert into storage.buckets (id, name, public) values ('branding', 'branding', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('quote-images', 'quote-images', true) on conflict (id) do nothing;

drop policy if exists "eventdesk admin upload" on storage.objects;
create policy "eventdesk admin upload" on storage.objects for insert to authenticated
  with check (bucket_id in ('branding','quote-images') and (storage.foldername(name))[1] = my_business_id()::text and is_admin());

drop policy if exists "eventdesk admin update" on storage.objects;
create policy "eventdesk admin update" on storage.objects for update to authenticated
  using (bucket_id in ('branding','quote-images') and (storage.foldername(name))[1] = my_business_id()::text and is_admin());

drop policy if exists "eventdesk admin delete" on storage.objects;
create policy "eventdesk admin delete" on storage.objects for delete to authenticated
  using (bucket_id in ('branding','quote-images') and (storage.foldername(name))[1] = my_business_id()::text and is_admin());

drop policy if exists "eventdesk public read" on storage.objects;
create policy "eventdesk public read" on storage.objects for select
  using (bucket_id in ('branding','quote-images'));

-- =====================================================================
-- Access grants (newer Supabase projects do not add these automatically)
-- =====================================================================
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated, service_role;

revoke all on function create_business(text, text) from public, anon;
grant execute on function create_business(text, text) to authenticated;
grant execute on function my_business_id() to authenticated, service_role;
grant execute on function is_admin() to authenticated, service_role;
revoke all on function get_shared_quotation(uuid) from public;
grant execute on function get_shared_quotation(uuid) to anon, authenticated;

-- =====================================================================
-- v3 additions (same as upgrade-v3.sql)

-- ---------- Who created / sent each quotation ----------
alter table quotations add column if not exists created_by uuid default auth.uid();
alter table quotations add column if not exists sent_by    uuid;
alter table quotations add column if not exists sent_at    timestamptz;
alter table quotations add column if not exists updated_by uuid;
alter table quotations add column if not exists updated_at timestamptz default now();

-- ---------- Quotations: whole team can create, edit and send; only admin deletes ----------
drop policy if exists "admin only" on quotations;
drop policy if exists "team reads quotations" on quotations;
drop policy if exists "team adds quotations" on quotations;
drop policy if exists "team edits quotations" on quotations;
drop policy if exists "admin deletes quotations" on quotations;
create policy "team reads quotations"  on quotations for select using (business_id = my_business_id());
create policy "team adds quotations"   on quotations for insert with check (business_id = my_business_id());
create policy "team edits quotations"  on quotations for update using (business_id = my_business_id()) with check (business_id = my_business_id());
create policy "admin deletes quotations" on quotations for delete using (business_id = my_business_id() and is_admin());

do $$
declare t text;
begin
  foreach t in array array['quotation_items','quotation_images'] loop
    execute format('drop policy if exists "admin only" on %I', t);
    execute format('drop policy if exists "team access" on %I', t);
    execute format('create policy "team access" on %I for all using (business_id = my_business_id()) with check (business_id = my_business_id())', t);
  end loop;
end $$;

-- Price list: team can read (to pick services); only admin changes it
drop policy if exists "admin only" on services;
drop policy if exists "team reads services" on services;
drop policy if exists "admin writes services" on services;
create policy "team reads services" on services for select using (business_id = my_business_id());
create policy "admin writes services" on services for all using (business_id = my_business_id() and is_admin()) with check (business_id = my_business_id() and is_admin());

-- Packages: team can read and save new ones; only admin edits or deletes
do $$
declare t text;
begin
  foreach t in array array['packages','package_items'] loop
    execute format('drop policy if exists "admin only" on %I', t);
    execute format('drop policy if exists "team reads" on %I', t);
    execute format('drop policy if exists "team adds" on %I', t);
    execute format('drop policy if exists "admin manages" on %I', t);
    execute format('create policy "team reads" on %I for select using (business_id = my_business_id())', t);
    execute format('create policy "team adds" on %I for insert with check (business_id = my_business_id())', t);
    execute format('create policy "admin manages" on %I for all using (business_id = my_business_id() and is_admin()) with check (business_id = my_business_id() and is_admin())', t);
  end loop;
end $$;

-- Quotation photos: team can upload too
drop policy if exists "eventdesk admin upload" on storage.objects;
create policy "eventdesk admin upload" on storage.objects for insert to authenticated
  with check (
    (storage.foldername(name))[1] = my_business_id()::text
    and (bucket_id = 'quote-images' or (bucket_id = 'branding' and is_admin()))
  );

-- =====================================================================
-- Activity log (admin reads it; written automatically by the database)
-- =====================================================================
create table if not exists activity_log (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references businesses(id) on delete cascade,
  user_id      uuid,
  lead_id      uuid references leads(id) on delete set null,
  quotation_id uuid references quotations(id) on delete set null,
  action       text not null,
  details      text,
  created_at   timestamptz default now()
);
create index if not exists activity_business_time on activity_log(business_id, created_at desc);

alter table activity_log enable row level security;
drop policy if exists "admin reads activity" on activity_log;
create policy "admin reads activity" on activity_log for select using (business_id = my_business_id() and is_admin());

create or replace function log_activity(p_business uuid, p_lead uuid, p_quote uuid, p_action text, p_details text)
returns void language sql security definer set search_path = public as $$
  insert into activity_log(business_id, user_id, lead_id, quotation_id, action, details)
  values (p_business, auth.uid(), p_lead, p_quote, p_action, p_details)
$$;

-- Enquiries
create or replace function trg_leads_activity() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform log_activity(new.business_id, new.id, null, 'enquiry_added', new.customer_name);
  elsif new.status is distinct from old.status then
    perform log_activity(new.business_id, new.id, null, 'status_changed', old.status || ' → ' || new.status);
  end if;
  return new;
end $$;
drop trigger if exists leads_activity on leads;
create trigger leads_activity after insert or update on leads for each row execute function trg_leads_activity();

-- Quotations: stamp who sent it / who edited it
create or replace function trg_quotations_stamp() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_by := auth.uid();
  new.updated_at := now();
  if new.status = 'sent' and old.status is distinct from 'sent' then
    new.sent_by := auth.uid();
    new.sent_at := now();
  end if;
  return new;
end $$;
drop trigger if exists quotations_stamp on quotations;
create trigger quotations_stamp before update on quotations for each row execute function trg_quotations_stamp();

-- Quotations: log, and when accepted confirm the event and set the final amount
create or replace function trg_quotations_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare sub numeric; tot numeric;
begin
  if tg_op = 'INSERT' then
    perform log_activity(new.business_id, new.lead_id, new.id, 'quotation_created',
      coalesce(new.quote_number, '') || case when new.version > 1 then ' v' || new.version else '' end);
  elsif new.status is distinct from old.status then
    perform log_activity(new.business_id, new.lead_id, new.id, 'quotation_' || new.status,
      coalesce(new.quote_number, '') || case when new.version > 1 then ' v' || new.version else '' end);
    if new.status = 'accepted' then
      update leads set status = 'confirmed' where id = new.lead_id and status in ('new','quoted','negotiating');
      select coalesce(sum(coalesce(amount, 0)), 0) into sub from quotation_items where quotation_id = new.id;
      tot := round(greatest(sub - coalesce(new.discount, 0), 0) * (1 + coalesce(new.gst_percent, 0) / 100));
      insert into lead_deals(lead_id, business_id, final_amount) values (new.lead_id, new.business_id, tot)
      on conflict (lead_id) do update set final_amount = coalesce(lead_deals.final_amount, excluded.final_amount);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists quotations_activity on quotations;
create trigger quotations_activity after insert or update on quotations for each row execute function trg_quotations_activity();

-- Tasks and follow-ups completed
create or replace function trg_done_activity() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.done and not coalesce(old.done, false) then
    if tg_table_name = 'tasks' then
      perform log_activity(new.business_id, new.lead_id, null, 'task_done', new.title);
    else
      perform log_activity(new.business_id, new.lead_id, null, 'followup_done', coalesce(new.note, ''));
    end if;
  end if;
  return new;
end $$;
drop trigger if exists tasks_activity on tasks;
create trigger tasks_activity after update on tasks for each row execute function trg_done_activity();
drop trigger if exists followups_activity on followups;
create trigger followups_activity after update on followups for each row execute function trg_done_activity();

-- Meetings and payments added
create or replace function trg_added_activity() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'meetings' then
    perform log_activity(new.business_id, new.lead_id, null, 'meeting_added', new.title || ' on ' || to_char(new.meeting_date, 'DD Mon'));
  else
    perform log_activity(new.business_id, new.lead_id, null, 'payment_received', '₹' || new.amount::text);
  end if;
  return new;
end $$;
drop trigger if exists meetings_activity on meetings;
create trigger meetings_activity after insert on meetings for each row execute function trg_added_activity();
drop trigger if exists payments_activity on payments;
create trigger payments_activity after insert on payments for each row execute function trg_added_activity();

-- ---------- Access grants ----------
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
revoke all on function log_activity(uuid, uuid, uuid, text, text) from public, anon, authenticated;

-- =====================================================================
-- v4 additions (same as upgrade-v4.sql)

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

-- =====================================================================
-- v5 additions (same as upgrade-v5.sql)
alter table business_settings alter column terms set default '1. Validity: This quotation is valid for 15 days from the date it was issued. After that, prices may change depending on vendor rates and availability.
2. Postponement: You may move the event to a new date once without extra charge, if you tell us at least 15 days before the original date and the new date is available. Any price difference on the new date applies.
3. Venue and permissions: The client must arrange venue permissions, police or society permissions, and any music or sound licences, unless this quotation says otherwise.
4. Damages: The client is responsible for any damage or loss to décor, props, equipment or rented items caused by guests.
5. Photography and promotion: We may use photos of our décor and setup on our website and social media, unless the client asks us in writing not to.
6. Final décor: Flowers, fabrics and colours may vary slightly from reference images, depending on what is in season and available.
7. Acceptance: Paying the advance means the client accepts all of these terms and conditions.';

update business_settings set terms = '1. Validity: This quotation is valid for 15 days from the date it was issued. After that, prices may change depending on vendor rates and availability.
2. Postponement: You may move the event to a new date once without extra charge, if you tell us at least 15 days before the original date and the new date is available. Any price difference on the new date applies.
3. Venue and permissions: The client must arrange venue permissions, police or society permissions, and any music or sound licences, unless this quotation says otherwise.
4. Damages: The client is responsible for any damage or loss to décor, props, equipment or rented items caused by guests.
5. Photography and promotion: We may use photos of our décor and setup on our website and social media, unless the client asks us in writing not to.
6. Final décor: Flowers, fabrics and colours may vary slightly from reference images, depending on what is in season and available.
7. Acceptance: Paying the advance means the client accepts all of these terms and conditions.'
where terms is null or trim(terms) = '';

-- =====================================================================
-- v6 additions (same as upgrade-v6.sql)

-- ---------- Payment plan: what is due and when ----------
create table if not exists payment_plan (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null default my_business_id() references businesses(id) on delete cascade,
  lead_id     uuid not null references leads(id) on delete cascade,
  label       text not null,
  due_date    date,
  amount      numeric not null default 0,
  sort        int default 0,
  created_at  timestamptz default now()
);
create index if not exists payment_plan_lead on payment_plan(lead_id, sort);

alter table payment_plan enable row level security;
drop policy if exists "admin only" on payment_plan;
create policy "admin only" on payment_plan for all
  using (business_id = my_business_id() and is_admin())
  with check (business_id = my_business_id() and is_admin());
grant select, insert, update, delete on payment_plan to authenticated, service_role;

-- Creates the standard plan for an event if it has none:
-- 50% advance now, 30% 15 days before the event, 20% on the event day.
create or replace function make_default_plan(p_lead uuid, p_total numeric) returns void
language plpgsql security definer set search_path = public as $$
declare ev date; biz uuid; a numeric; b numeric;
begin
  if p_total is null or p_total <= 0 then return; end if;
  if exists (select 1 from payment_plan where lead_id = p_lead) then return; end if;
  select event_date, business_id into ev, biz from leads where id = p_lead;
  a := round(p_total * 0.5);
  b := round(p_total * 0.3);
  insert into payment_plan(business_id, lead_id, label, due_date, amount, sort) values
    (biz, p_lead, 'Advance (50%) to confirm booking', current_date, a, 0),
    (biz, p_lead, '2nd payment (30%) before the event', case when ev is null then null else greatest(current_date, ev - 15) end, b, 1),
    (biz, p_lead, 'Balance (20%) on event day', ev, p_total - a - b, 2);
end $$;
revoke all on function make_default_plan(uuid, numeric) from public, anon;
grant execute on function make_default_plan(uuid, numeric) to authenticated;

-- ---------- Accepting a quotation: confirm event, set amount, create plan ----------
create or replace function trg_quotations_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare sub numeric; tot numeric;
begin
  if tg_op = 'INSERT' then
    perform log_activity(new.business_id, new.lead_id, new.id, 'quotation_created',
      coalesce(new.quote_number, '') || case when new.version > 1 then ' v' || new.version else '' end);
  elsif new.status is distinct from old.status then
    perform log_activity(new.business_id, new.lead_id, new.id, 'quotation_' || new.status,
      coalesce(new.quote_number, '') || case when new.version > 1 then ' v' || new.version else '' end);
    if new.status = 'accepted' then
      update leads set status = 'confirmed' where id = new.lead_id and status in ('new','quoted','negotiating');
      select coalesce(sum(coalesce(amount, 0)), 0) into sub from quotation_items where quotation_id = new.id;
      tot := round(greatest(sub - coalesce(new.discount, 0), 0) * (1 + coalesce(new.gst_percent, 0) / 100));
      insert into lead_deals(lead_id, business_id, final_amount) values (new.lead_id, new.business_id, tot)
      on conflict (lead_id) do update set final_amount = coalesce(lead_deals.final_amount, excluded.final_amount);
      perform make_default_plan(new.lead_id, (select final_amount from lead_deals where lead_id = new.lead_id));
    end if;
  end if;
  return new;
end $$;
drop trigger if exists quotations_activity on quotations;
create trigger quotations_activity after insert or update on quotations for each row execute function trg_quotations_activity();

-- ---------- Repair: quotations accepted earlier but with no event amount ----------
insert into lead_deals(lead_id, business_id, final_amount)
select distinct on (q.lead_id) q.lead_id, q.business_id,
  round(greatest(coalesce((select sum(coalesce(i.amount, 0)) from quotation_items i where i.quotation_id = q.id), 0)
        - coalesce(q.discount, 0), 0) * (1 + coalesce(q.gst_percent, 0) / 100))
from quotations q
where q.status = 'accepted'
order by q.lead_id, q.created_at desc
on conflict (lead_id) do update set final_amount = coalesce(lead_deals.final_amount, excluded.final_amount);

update leads set status = 'confirmed'
where status in ('new','quoted','negotiating')
  and id in (select lead_id from quotations where status = 'accepted');

select make_default_plan(d.lead_id, d.final_amount)
from lead_deals d join leads l on l.id = d.lead_id
where l.status in ('confirmed','completed');

-- =====================================================================
-- v7 additions (same as upgrade-v7.sql)

-- ---------- Invoice number on the accepted quotation ----------
alter table quotations add column if not exists invoice_number text;
alter table quotations add column if not exists invoice_date   date;

-- ---------- Receipt number and public link on every payment ----------
alter table payments add column if not exists receipt_number text;
alter table payments add column if not exists share_token uuid default gen_random_uuid();
update payments set share_token = gen_random_uuid() where share_token is null;
create unique index if not exists payments_share_token on payments(share_token);

-- Gives each new payment the next receipt number: RCPT-2026-0001
create or replace function trg_payment_receipt_no() returns trigger
language plpgsql security definer set search_path = public as $$
declare yr text := to_char(coalesce(new.paid_on, current_date), 'YYYY'); n int;
begin
  if new.receipt_number is null then
    select count(*) + 1 into n from payments
      where business_id = new.business_id and receipt_number like 'RCPT-' || yr || '-%';
    new.receipt_number := 'RCPT-' || yr || '-' || lpad(n::text, 4, '0');
  end if;
  return new;
end $$;
drop trigger if exists payments_receipt_no on payments;
create trigger payments_receipt_no before insert on payments for each row execute function trg_payment_receipt_no();

-- Number the payments already recorded
with numbered as (
  select id, 'RCPT-' || to_char(coalesce(paid_on, created_at::date), 'YYYY') || '-' ||
         lpad(row_number() over (partition by business_id, to_char(coalesce(paid_on, created_at::date), 'YYYY')
                                 order by coalesce(paid_on, created_at::date), created_at)::text, 4, '0') as no
  from payments where receipt_number is null
)
update payments p set receipt_number = n.no from numbered n where p.id = n.id;

-- ---------- Event day sheet: schedule of the day (whole team) ----------
create table if not exists event_schedule (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null default my_business_id() references businesses(id) on delete cascade,
  lead_id     uuid not null references leads(id) on delete cascade,
  day_date    date,
  time_text   text,           -- "7:00 AM" or "Evening"
  activity    text not null,  -- "Decorator arrives, haldi setup"
  person      text,           -- who is responsible / contact
  sort        int default 0,
  created_at  timestamptz default now()
);
create index if not exists event_schedule_lead on event_schedule(lead_id, day_date, sort);
alter table event_schedule enable row level security;
drop policy if exists "team access" on event_schedule;
create policy "team access" on event_schedule for all using (business_id = my_business_id()) with check (business_id = my_business_id());
grant select, insert, update, delete on event_schedule to authenticated, service_role;

-- Vendors booked for an event, without amounts (so employees can see who is coming)
create or replace function get_event_vendors(p_lead uuid)
returns table(name text, category text, phone text, work text)
language sql stable security definer set search_path = public as $$
  select v.name, v.category, v.phone, c.description
  from event_costs c join vendors v on v.id = c.vendor_id
  where c.lead_id = p_lead and c.business_id = my_business_id()
  order by v.category, v.name
$$;
revoke all on function get_event_vendors(uuid) from public, anon;
grant execute on function get_event_vendors(uuid) to authenticated;

-- ---------- Public invoice link (customer opens without login) ----------
create or replace function get_shared_invoice(token uuid)
returns json language sql security definer set search_path = public as $$
  select json_build_object(
    'quotation', to_json(q),
    'items', coalesce((select json_agg(i order by i.sort) from quotation_items i where i.quotation_id = q.id), '[]'::json),
    'payments', coalesce((select json_agg(json_build_object('paid_on', p.paid_on, 'amount', p.amount, 'mode', p.mode,
                 'note', p.note, 'receipt_number', p.receipt_number) order by p.paid_on, p.created_at)
                 from payments p where p.lead_id = q.lead_id), '[]'::json),
    'final_amount', (select final_amount from lead_deals d where d.lead_id = q.lead_id),
    'lead', json_build_object('customer_name', l.customer_name, 'phone', l.phone, 'email', l.email, 'event_type', l.event_type,
            'event_date', l.event_date, 'venue', l.venue, 'guests', l.guests),
    'business', (select to_json(b) from business_settings b where b.business_id = q.business_id)
  )
  from quotations q join leads l on l.id = q.lead_id
  where q.share_token = token and q.invoice_number is not null
$$;
revoke all on function get_shared_invoice(uuid) from public;
grant execute on function get_shared_invoice(uuid) to anon, authenticated;

-- ---------- Public receipt link ----------
create or replace function get_shared_receipt(token uuid)
returns json language sql security definer set search_path = public as $$
  select json_build_object(
    'payment', json_build_object('paid_on', p.paid_on, 'amount', p.amount, 'mode', p.mode, 'note', p.note,
               'receipt_number', p.receipt_number, 'created_at', p.created_at),
    'received_total', (select coalesce(sum(x.amount), 0) from payments x where x.lead_id = p.lead_id
                         and (x.paid_on, x.created_at) <= (p.paid_on, p.created_at)),
    'final_amount', (select final_amount from lead_deals d where d.lead_id = p.lead_id),
    'lead', json_build_object('customer_name', l.customer_name, 'phone', l.phone, 'event_type', l.event_type,
            'event_date', l.event_date, 'event_end_date', l.event_end_date, 'venue', l.venue),
    'client_title', (select q.client_title from quotations q where q.lead_id = p.lead_id and q.status = 'accepted'
                     order by q.created_at desc limit 1),
    'business', (select to_json(b) from business_settings b where b.business_id = p.business_id)
  )
  from payments p join leads l on l.id = p.lead_id
  where p.share_token = token
$$;
revoke all on function get_shared_receipt(uuid) from public;
grant execute on function get_shared_receipt(uuid) to anon, authenticated;

-- =====================================================================
-- v8 additions (same as upgrade-v8.sql)

-- ---------- Website texts (edited on the Website page) ----------
alter table business_settings add column if not exists site_city          text default 'Solapur';
alter table business_settings add column if not exists site_hero_title    text;
alter table business_settings add column if not exists site_hero_subtitle text;
alter table business_settings add column if not exists site_hero_image_url text;
alter table business_settings add column if not exists site_about         text;
alter table business_settings add column if not exists site_testimonials  text;   -- one per line: Name | words
alter table business_settings add column if not exists google_form_url    text;
alter table business_settings add column if not exists map_url            text;
alter table business_settings add column if not exists whatsapp_number    text;

-- ---------- Events gallery shown on the website ----------
create table if not exists website_gallery (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null default my_business_id() references businesses(id) on delete cascade,
  title       text not null,
  category    text,            -- Wedding, Haldi, Sangeet, Birthday ...
  location    text,
  description text,
  image_url   text,
  sort        int default 0,
  created_at  timestamptz default now()
);
alter table website_gallery enable row level security;
drop policy if exists "anyone reads gallery" on website_gallery;
drop policy if exists "admin writes gallery" on website_gallery;
create policy "anyone reads gallery" on website_gallery for select using (true);
create policy "admin writes gallery" on website_gallery for all
  using (business_id = my_business_id() and is_admin()) with check (business_id = my_business_id() and is_admin());
grant select on website_gallery to anon;
grant select, insert, update, delete on website_gallery to authenticated, service_role;

-- Which business the public website shows: the given id, or the first business created
create or replace function site_business(p_business uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(p_business, (select id from businesses order by created_at limit 1))
$$;

-- ---------- Everything the public website needs (no private data) ----------
create or replace function get_public_site(p_business uuid default null)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'business_id', b.business_id,
    'business_name', b.business_name, 'tagline', b.tagline, 'phone', b.phone, 'email', b.email,
    'address', b.address, 'facebook', b.facebook, 'instagram', b.instagram, 'services_line', b.services_line,
    'logo_url', b.logo_url, 'site_city', b.site_city, 'site_hero_title', b.site_hero_title,
    'site_hero_subtitle', b.site_hero_subtitle, 'site_hero_image_url', b.site_hero_image_url,
    'site_about', b.site_about, 'site_testimonials', b.site_testimonials, 'google_form_url', b.google_form_url,
    'map_url', b.map_url, 'whatsapp_number', b.whatsapp_number,
    'gallery', coalesce((select json_agg(g order by g.sort, g.created_at) from website_gallery g where g.business_id = b.business_id), '[]'::json)
  )
  from business_settings b
  where b.business_id = site_business(p_business)
$$;

-- ---------- Enquiry form on the website → new enquiry + follow-up today ----------
create or replace function submit_enquiry(
  p_business uuid, p_name text, p_phone text, p_email text, p_event_type text,
  p_event_date date, p_guests int, p_venue text, p_message text
) returns json language plpgsql security definer set search_path = public as $$
declare biz uuid := site_business(p_business); lid uuid; digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
begin
  if biz is null then raise exception 'Website is not set up yet'; end if;
  if length(trim(coalesce(p_name, ''))) < 2 then raise exception 'Please enter your name'; end if;
  if length(digits) < 10 then raise exception 'Please enter a valid phone number'; end if;
  -- simple spam guard: same phone within 2 minutes
  if exists (select 1 from leads where business_id = biz and regexp_replace(coalesce(phone, ''), '\D', '', 'g') = digits
             and created_at > now() - interval '2 minutes') then
    return json_build_object('ok', true);
  end if;
  insert into leads(business_id, customer_name, phone, email, event_type, event_date, guests, venue, source, status, notes)
  values (biz, left(trim(p_name), 120), left(trim(p_phone), 30), nullif(left(trim(coalesce(p_email, '')), 120), ''),
          nullif(left(p_event_type, 60), ''), p_event_date, p_guests, nullif(left(trim(coalesce(p_venue, '')), 200), ''),
          'Website', 'new', nullif(left(trim(coalesce(p_message, '')), 2000), ''))
  returning id into lid;
  insert into followups(business_id, lead_id, due_date, note)
  values (biz, lid, current_date, 'New website enquiry - call back');
  return json_build_object('ok', true);
end $$;

revoke all on function site_business(uuid) from public;
revoke all on function get_public_site(uuid) from public;
revoke all on function submit_enquiry(uuid, text, text, text, text, date, int, text, text) from public;
grant execute on function get_public_site(uuid) to anon, authenticated;
grant execute on function submit_enquiry(uuid, text, text, text, text, date, int, text, text) to anon, authenticated;

-- =====================================================================
-- v9: event videos on the website
-- =====================================================================

-- ---------- Videos of past events ----------
create table if not exists website_videos (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null default my_business_id() references businesses(id) on delete cascade,
  title       text not null,
  category    text,            -- Wedding, Haldi, Sangeet ...
  location    text,
  video_url   text not null,   -- uploaded file, or a YouTube / Instagram / Facebook link
  poster_url  text,            -- cover photo (optional)
  sort        int default 0,
  created_at  timestamptz default now()
);
alter table website_videos enable row level security;
drop policy if exists "anyone reads videos" on website_videos;
drop policy if exists "admin writes videos" on website_videos;
create policy "anyone reads videos" on website_videos for select using (true);
create policy "admin writes videos" on website_videos for all
  using (business_id = my_business_id() and is_admin()) with check (business_id = my_business_id() and is_admin());
grant select on website_videos to anon;
grant select, insert, update, delete on website_videos to authenticated, service_role;

-- ---------- Storage folder for uploaded videos (50 MB per file, the Supabase Free limit) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-videos', 'event-videos', true, 52428800, array['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "eventdesk admin upload" on storage.objects;
create policy "eventdesk admin upload" on storage.objects for insert to authenticated
  with check (
    (storage.foldername(name))[1] = my_business_id()::text
    and (bucket_id = 'quote-images' or (bucket_id in ('branding', 'event-videos') and is_admin()))
  );

drop policy if exists "eventdesk admin update" on storage.objects;
create policy "eventdesk admin update" on storage.objects for update to authenticated
  using (bucket_id in ('branding', 'quote-images', 'event-videos') and (storage.foldername(name))[1] = my_business_id()::text and is_admin());

drop policy if exists "eventdesk admin delete" on storage.objects;
create policy "eventdesk admin delete" on storage.objects for delete to authenticated
  using (bucket_id in ('branding', 'quote-images', 'event-videos') and (storage.foldername(name))[1] = my_business_id()::text and is_admin());

drop policy if exists "eventdesk public read" on storage.objects;
create policy "eventdesk public read" on storage.objects for select
  using (bucket_id in ('branding', 'quote-images', 'event-videos'));

-- ---------- Website data now includes the videos ----------
create or replace function get_public_site(p_business uuid default null)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'business_id', b.business_id,
    'business_name', b.business_name, 'tagline', b.tagline, 'phone', b.phone, 'email', b.email,
    'address', b.address, 'facebook', b.facebook, 'instagram', b.instagram, 'services_line', b.services_line,
    'logo_url', b.logo_url, 'site_city', b.site_city, 'site_hero_title', b.site_hero_title,
    'site_hero_subtitle', b.site_hero_subtitle, 'site_hero_image_url', b.site_hero_image_url,
    'site_about', b.site_about, 'site_testimonials', b.site_testimonials, 'google_form_url', b.google_form_url,
    'map_url', b.map_url, 'whatsapp_number', b.whatsapp_number,
    'gallery', coalesce((select json_agg(g order by g.sort, g.created_at) from website_gallery g where g.business_id = b.business_id), '[]'::json),
    'videos', coalesce((select json_agg(v order by v.sort, v.created_at) from website_videos v where v.business_id = b.business_id), '[]'::json)
  )
  from business_settings b
  where b.business_id = site_business(p_business)
$$;
revoke all on function get_public_site(uuid) from public;
grant execute on function get_public_site(uuid) to anon, authenticated;

-- =====================================================================
-- v10: event photo albums on the website
-- =====================================================================
alter table website_gallery add column if not exists photos text[] not null default '{}';
alter table website_gallery add column if not exists event_date date;

-- Older events keep their single photo as the first photo of the album
update website_gallery set photos = array[image_url]
where image_url is not null and coalesce(array_length(photos, 1), 0) = 0;

-- =====================================================================
-- v11: one photo for each service card
-- =====================================================================
alter table business_settings add column if not exists site_service_photos jsonb not null default '{}'::jsonb;

create or replace function get_public_site(p_business uuid default null)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'business_id', b.business_id,
    'business_name', b.business_name, 'tagline', b.tagline, 'phone', b.phone, 'email', b.email,
    'address', b.address, 'facebook', b.facebook, 'instagram', b.instagram, 'services_line', b.services_line,
    'logo_url', b.logo_url, 'site_city', b.site_city, 'site_hero_title', b.site_hero_title,
    'site_hero_subtitle', b.site_hero_subtitle, 'site_hero_image_url', b.site_hero_image_url,
    'site_about', b.site_about, 'site_testimonials', b.site_testimonials, 'google_form_url', b.google_form_url,
    'map_url', b.map_url, 'whatsapp_number', b.whatsapp_number,
    'site_service_photos', coalesce(b.site_service_photos, '{}'::jsonb),
    'gallery', coalesce((select json_agg(g order by g.sort, g.created_at) from website_gallery g where g.business_id = b.business_id), '[]'::json),
    'videos', coalesce((select json_agg(v order by v.sort, v.created_at) from website_videos v where v.business_id = b.business_id), '[]'::json)
  )
  from business_settings b
  where b.business_id = site_business(p_business)
$$;

revoke all on function get_public_site(uuid) from public;
grant execute on function get_public_site(uuid) to anon, authenticated;
