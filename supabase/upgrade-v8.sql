-- =====================================================================
-- EventDesk v8 upgrade: public company website + enquiry form
-- Safe to run - keeps all your data. Run v3 … v7 first if you have not.
-- Supabase Dashboard > SQL Editor > New query > paste > Run
-- =====================================================================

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
