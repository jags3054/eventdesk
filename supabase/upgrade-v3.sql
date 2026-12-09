-- =====================================================================
-- EventDesk v3 upgrade: employees can create and send quotations,
-- admin sees an activity log of the whole team.
-- Safe to run on an existing v2 database - keeps all your data.
-- Supabase Dashboard > SQL Editor > New query > paste > Run
-- =====================================================================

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
