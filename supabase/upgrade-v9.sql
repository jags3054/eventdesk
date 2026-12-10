-- =====================================================================
-- EventDesk upgrade v9: event videos on the website
-- Run once in Supabase → SQL Editor. Safe to run again.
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
