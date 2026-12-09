-- =====================================================================
-- EventDesk v7 upgrade: invoices, payment receipts, event day sheet
-- Safe to run - keeps all your data. Run v3 … v6 first if you have not.
-- Supabase Dashboard > SQL Editor > New query > paste > Run
-- =====================================================================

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
