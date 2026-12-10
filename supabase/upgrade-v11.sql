-- =====================================================================
-- EventDesk upgrade v11: one photo for each service card ("What we celebrate")
-- Run once in Supabase → SQL Editor (after v10). Safe to run again.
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
