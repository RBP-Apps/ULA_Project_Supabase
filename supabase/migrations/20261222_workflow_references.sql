-- REVIEW REQUIRED: permanent beneficiary workflow references.
-- This migration is intentionally supplied for approval and is not executed by the app.
-- It preserves existing IDs and relationships; it only adds a stable case reference.

begin;

create sequence if not exists public.beneficiary_reference_seq;

alter table public.beneficiaries
  add column if not exists reference_no text;

create or replace function public.next_beneficiary_reference()
returns text
language plpgsql
volatile
as $$
begin
  return 'ULA-' || to_char(current_date, 'YYYY') || '-' || lpad(nextval('public.beneficiary_reference_seq')::text, 6, '0');
end;
$$;

-- Backfill existing records without modifying their IDs, linked lots, documents,
-- activities, dispatches, work orders, or payments.
update public.beneficiaries
set reference_no = public.next_beneficiary_reference()
where nullif(trim(reference_no), '') is null;

alter table public.beneficiaries
  alter column reference_no set default public.next_beneficiary_reference(),
  alter column reference_no set not null;

create unique index if not exists beneficiaries_reference_no_key
  on public.beneficiaries (reference_no);

-- A reference is never editable after assignment, including through API upserts.
create or replace function public.prevent_beneficiary_reference_change()
returns trigger
language plpgsql
as $$
begin
  if new.reference_no is distinct from old.reference_no then
    raise exception 'reference_no is immutable once assigned';
  end if;
  return new;
end;
$$;

drop trigger if exists beneficiaries_reference_no_immutable on public.beneficiaries;
create trigger beneficiaries_reference_no_immutable
before update on public.beneficiaries
for each row execute function public.prevent_beneficiary_reference_change();

commit;
