-- Run this entire script in Supabase SQL Editor.
-- Each gym owner's data is isolated using Row Level Security (RLS).

create table if not exists public.gym_members (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  email text,
  membership_type text not null default 'Monthly',
  monthly_fee numeric(10,2) not null default 0 check (monthly_fee >= 0),
  joined_on date not null default current_date,
  status text not null default 'Active' check (status in ('Active','Inactive')),
  created_at timestamptz not null default now()
);

create table if not exists public.gym_payments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  member_id uuid not null references public.gym_members(id) on delete cascade,
  amount numeric(10,2) not null check (amount > 0),
  paid_on date not null default current_date,
  month_for text not null,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.gym_attendance (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  member_id uuid not null references public.gym_members(id) on delete cascade,
  attendance_date date not null default current_date,
  created_at timestamptz not null default now(),
  unique (owner_id, member_id, attendance_date)
);

create table if not exists public.gym_workout_plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  member_id uuid references public.gym_members(id) on delete set null,
  title text not null,
  details text not null default '',
  created_at timestamptz not null default now()
);

alter table public.gym_members enable row level security;
alter table public.gym_payments enable row level security;
alter table public.gym_attendance enable row level security;
alter table public.gym_workout_plans enable row level security;

drop policy if exists "Owners manage own members" on public.gym_members;
create policy "Owners manage own members" on public.gym_members
for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "Owners manage own payments" on public.gym_payments;
create policy "Owners manage own payments" on public.gym_payments
for all to authenticated using (owner_id = auth.uid()) with check (
  owner_id = auth.uid() and exists (
    select 1 from public.gym_members m
    where m.id = member_id and m.owner_id = auth.uid()
  )
);

drop policy if exists "Owners manage own attendance" on public.gym_attendance;
create policy "Owners manage own attendance" on public.gym_attendance
for all to authenticated using (owner_id = auth.uid()) with check (
  owner_id = auth.uid() and exists (
    select 1 from public.gym_members m
    where m.id = member_id and m.owner_id = auth.uid()
  )
);

drop policy if exists "Owners manage own workout plans" on public.gym_workout_plans;
create policy "Owners manage own workout plans" on public.gym_workout_plans
for all to authenticated using (owner_id = auth.uid()) with check (
  owner_id = auth.uid() and (
    member_id is null or exists (
      select 1 from public.gym_members m
      where m.id = member_id and m.owner_id = auth.uid()
    )
  )
);

create index if not exists gym_members_owner_idx on public.gym_members(owner_id);
create index if not exists gym_payments_owner_month_idx on public.gym_payments(owner_id, month_for);
create index if not exists gym_attendance_owner_date_idx on public.gym_attendance(owner_id, attendance_date);
