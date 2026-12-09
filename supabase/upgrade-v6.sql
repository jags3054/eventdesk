-- =====================================================================
-- EventDesk v6 upgrade: payment plan (advance / instalments / balance)
-- and a fix so accepted quotations always set the event amount.
-- Safe to run - keeps all your data. Run upgrade-v3, v4, v5 first if you
-- have not run them yet.
-- =====================================================================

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
