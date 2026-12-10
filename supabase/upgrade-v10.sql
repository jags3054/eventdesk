-- =====================================================================
-- EventDesk upgrade v10: event photo albums on the website
-- Each event in the website gallery can now hold many photos and a date.
-- Run once in Supabase → SQL Editor. Safe to run again.
-- =====================================================================
alter table website_gallery add column if not exists photos text[] not null default '{}';
alter table website_gallery add column if not exists event_date date;

-- Older events keep their single photo as the first photo of the album
update website_gallery set photos = array[image_url]
where image_url is not null and coalesce(array_length(photos, 1), 0) = 0;
