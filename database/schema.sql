-- =====================================================================
-- School Management System - Supabase / PostgreSQL schema
-- Run this whole file ONCE in: Supabase Dashboard -> SQL Editor -> New query -> Run
-- It is safe to re-run (uses IF NOT EXISTS / CREATE OR REPLACE / DROP POLICY IF EXISTS).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------

-- USERS: one profile row per Supabase Auth account (passwords live in auth.users, hashed by Supabase)
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null,
  email       text not null,
  phone       text,
  role        text not null check (role in ('admin','teacher','parent','student')),
  approved    boolean not null default false,   -- admin must approve new accounts
  created_at  timestamptz not null default now()
);

-- CLASSES: class name + section + assigned teacher
create table if not exists public.classes (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,                    -- e.g. "Grade 5"
  section     text not null,                    -- e.g. "A"
  teacher_id  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (name, section)
);

-- STUDENTS: links a student to a parent account, (optional) own login, class and roll number
create table if not exists public.students (
  id             uuid primary key default gen_random_uuid(),
  profile_id     uuid unique references public.profiles(id) on delete set null,  -- student's own login (optional)
  parent_id      uuid references public.profiles(id) on delete set null,
  class_id       uuid references public.classes(id) on delete set null,
  full_name      text not null,
  roll_number    text not null,
  gender         text check (gender in ('Male','Female','Other')),
  date_of_birth  date,
  address        text,
  admission_date date not null default current_date,
  created_at     timestamptz not null default now(),
  unique (class_id, roll_number)
);
create index if not exists students_parent_idx  on public.students(parent_id);
create index if not exists students_class_idx   on public.students(class_id);

-- ATTENDANCE: one row per student per day
create table if not exists public.attendance (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.students(id) on delete cascade,
  class_id    uuid references public.classes(id) on delete set null,
  date        date not null,
  status      text not null check (status in ('Present','Absent','Late')),
  marked_by   uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (student_id, date)
);
create index if not exists attendance_class_date_idx on public.attendance(class_id, date);

-- FEE VOUCHERS: one voucher per student per month
create table if not exists public.fee_vouchers (
  id           uuid primary key default gen_random_uuid(),
  voucher_no   text unique not null default ('V-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))),
  student_id   uuid not null references public.students(id) on delete cascade,
  month        text not null check (month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),   -- 'YYYY-MM'
  amount       numeric(10,2) not null check (amount >= 0),
  due_date     date not null,
  status       text not null default 'Unpaid' check (status in ('Paid','Unpaid')),
  paid_at      timestamptz,
  created_at   timestamptz not null default now(),
  unique (student_id, month)
);

-- EXAM RESULTS: one row per student per exam per subject. Grade is calculated automatically.
create table if not exists public.exam_results (
  id              uuid primary key default gen_random_uuid(),
  student_id      uuid not null references public.students(id) on delete cascade,
  exam_name       text not null,                -- e.g. "Mid Term 2026"
  subject         text not null,
  marks_obtained  numeric(6,2) not null check (marks_obtained >= 0),
  total_marks     numeric(6,2) not null check (total_marks > 0),
  grade           text,                         -- filled by trigger
  entered_by      uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now(),
  check (marks_obtained <= total_marks),
  unique (student_id, exam_name, subject)
);

-- MESSAGES: parent <-> teacher chat
create table if not exists public.messages (
  id           uuid primary key default gen_random_uuid(),
  sender_id    uuid not null references public.profiles(id) on delete cascade,
  receiver_id  uuid not null references public.profiles(id) on delete cascade,
  body         text not null check (length(trim(body)) > 0 and length(body) <= 2000),
  read         boolean not null default false,
  created_at   timestamptz not null default now(),
  check (sender_id <> receiver_id)
);
create index if not exists messages_pair_idx on public.messages(sender_id, receiver_id, created_at);
create index if not exists messages_recv_idx on public.messages(receiver_id, created_at);

-- ---------------------------------------------------------------------
-- 2. FUNCTIONS & TRIGGERS
-- ---------------------------------------------------------------------

-- Grade calculation: percentage -> grade letter
create or replace function public.calc_grade(pct numeric) returns text
language sql immutable as $$
  select case
    when pct >= 90 then 'A+'
    when pct >= 80 then 'A'
    when pct >= 70 then 'B'
    when pct >= 60 then 'C'
    when pct >= 50 then 'D'
    else 'F' end;
$$;

create or replace function public.set_exam_grade() returns trigger
language plpgsql as $$
begin
  new.grade := public.calc_grade(new.marks_obtained / new.total_marks * 100);
  return new;
end $$;

drop trigger if exists trg_exam_grade on public.exam_results;
create trigger trg_exam_grade before insert or update on public.exam_results
  for each row execute function public.set_exam_grade();

-- Set paid_at automatically when a voucher is marked Paid
create or replace function public.set_paid_at() returns trigger
language plpgsql as $$
begin
  if new.status = 'Paid' and (tg_op = 'INSERT' or old.status <> 'Paid') then
    new.paid_at := now();
  elsif new.status = 'Unpaid' then
    new.paid_at := null;
  end if;
  return new;
end $$;

drop trigger if exists trg_paid_at on public.fee_vouchers;
create trigger trg_paid_at before insert or update on public.fee_vouchers
  for each row execute function public.set_paid_at();

-- Create a profile whenever someone signs up.
-- The very FIRST account ever created becomes the approved Admin; everyone else needs approval.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  wanted text := coalesce(new.raw_user_meta_data->>'role', 'parent');
  first_user boolean;
begin
  select not exists (select 1 from public.profiles) into first_user;
  if first_user then
    wanted := 'admin';
  elsif wanted not in ('teacher','parent','student') then
    wanted := 'parent';   -- nobody can self-register as admin
  end if;
  insert into public.profiles (id, full_name, email, phone, role, approved)
  values (new.id,
          coalesce(nullif(new.raw_user_meta_data->>'full_name',''), split_part(new.email,'@',1)),
          new.email,
          new.raw_user_meta_data->>'phone',
          wanted,
          first_user);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Prevent normal users from promoting themselves (changing role / approved)
create or replace function public.protect_profile_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null
     and not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and approved)
     and (new.role <> old.role or new.approved <> old.approved) then
    raise exception 'Only an admin can change role or approval status';
  end if;
  return new;
end $$;

drop trigger if exists trg_protect_profile on public.profiles;
create trigger trg_protect_profile before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- ---------------------------------------------------------------------
-- 3. HELPER FUNCTIONS FOR ROW LEVEL SECURITY
-- (security definer = they bypass RLS internally, which avoids infinite recursion)
-- ---------------------------------------------------------------------

-- Role of the current user, but only if the account is approved (otherwise NULL = no access)
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and approved
$$;

create or replace function public.teaches_class(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_role() = 'teacher'
     and exists (select 1 from public.classes where id = cid and teacher_id = auth.uid())
$$;

create or replace function public.teaches_student(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_role() = 'teacher'
     and exists (select 1 from public.students s join public.classes c on c.id = s.class_id
                 where s.id = sid and c.teacher_id = auth.uid())
$$;

create or replace function public.is_parent_of(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_role() = 'parent'
     and exists (select 1 from public.students where id = sid and parent_id = auth.uid())
$$;

create or replace function public.is_student_self(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_role() = 'student'
     and exists (select 1 from public.students where id = sid and profile_id = auth.uid())
$$;

-- Can this teacher see this parent profile? (parent has a child in one of the teacher's classes)
create or replace function public.teacher_sees_parent(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_role() = 'teacher'
     and exists (select 1 from public.students s join public.classes c on c.id = s.class_id
                 where s.parent_id = pid and c.teacher_id = auth.uid())
$$;

-- ---------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY POLICIES
-- ---------------------------------------------------------------------
alter table public.profiles     enable row level security;
alter table public.classes      enable row level security;
alter table public.students     enable row level security;
alter table public.attendance   enable row level security;
alter table public.fee_vouchers enable row level security;
alter table public.exam_results enable row level security;
alter table public.messages     enable row level security;

-- PROFILES -------------------------------------------------------------
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select using (
  id = auth.uid()                                  -- my own profile (even before approval)
  or public.my_role() = 'admin'                    -- admin sees everyone
  or (public.my_role() is not null and role = 'teacher')   -- approved users can see teacher names
  or public.teacher_sees_parent(id)                -- teacher sees parents of own students
);
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists profiles_admin_all on public.profiles;
create policy profiles_admin_all on public.profiles for all using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

-- CLASSES --------------------------------------------------------------
drop policy if exists classes_select on public.classes;
create policy classes_select on public.classes for select using (public.my_role() is not null);
drop policy if exists classes_admin on public.classes;
create policy classes_admin on public.classes for all using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

-- STUDENTS -------------------------------------------------------------
drop policy if exists students_select on public.students;
create policy students_select on public.students for select using (
  public.my_role() = 'admin'
  or public.teaches_class(class_id)
  or (public.my_role() = 'parent'  and parent_id  = auth.uid())
  or (public.my_role() = 'student' and profile_id = auth.uid())
);
drop policy if exists students_admin on public.students;
create policy students_admin on public.students for all using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

-- ATTENDANCE -----------------------------------------------------------
drop policy if exists attendance_select on public.attendance;
create policy attendance_select on public.attendance for select using (
  public.my_role() = 'admin'
  or public.teaches_student(student_id)
  or public.is_parent_of(student_id)
  or public.is_student_self(student_id)
);
drop policy if exists attendance_teacher_write on public.attendance;
create policy attendance_teacher_write on public.attendance for all
  using (public.teaches_student(student_id)) with check (public.teaches_student(student_id));
drop policy if exists attendance_admin on public.attendance;
create policy attendance_admin on public.attendance for all using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

-- FEE VOUCHERS ---------------------------------------------------------
drop policy if exists fees_select on public.fee_vouchers;
create policy fees_select on public.fee_vouchers for select using (
  public.my_role() = 'admin' or public.is_parent_of(student_id) or public.is_student_self(student_id)
);
drop policy if exists fees_admin on public.fee_vouchers;
create policy fees_admin on public.fee_vouchers for all using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

-- EXAM RESULTS ---------------------------------------------------------
drop policy if exists results_select on public.exam_results;
create policy results_select on public.exam_results for select using (
  public.my_role() = 'admin'
  or public.teaches_student(student_id)
  or public.is_parent_of(student_id)
  or public.is_student_self(student_id)
);
drop policy if exists results_teacher_write on public.exam_results;
create policy results_teacher_write on public.exam_results for all
  using (public.teaches_student(student_id)) with check (public.teaches_student(student_id));
drop policy if exists results_admin on public.exam_results;
create policy results_admin on public.exam_results for all using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

-- MESSAGES (inserted by the backend server with the service key after it checks teacher/parent rules)
drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages for select using (
  public.my_role() is not null and (sender_id = auth.uid() or receiver_id = auth.uid())
);
drop policy if exists messages_mark_read on public.messages;
create policy messages_mark_read on public.messages for update using (receiver_id = auth.uid()) with check (receiver_id = auth.uid());

-- ---------------------------------------------------------------------
-- 5. ATTENDANCE PERCENTAGE VIEW (respects RLS of the caller)
-- Percentage = (Present + Late) / total marked days * 100   (Late still counts as attended)
-- ---------------------------------------------------------------------
create or replace view public.attendance_summary with (security_invoker = true) as
select
  student_id,
  count(*)                                         as total_days,
  count(*) filter (where status = 'Present')       as present_days,
  count(*) filter (where status = 'Late')          as late_days,
  count(*) filter (where status = 'Absent')        as absent_days,
  round(100.0 * count(*) filter (where status in ('Present','Late')) / nullif(count(*),0), 1) as percentage
from public.attendance
group by student_id;

-- ---------------------------------------------------------------------
-- 6. TABLE PERMISSIONS FOR SUPABASE ROLES (RLS then filters the rows)
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant select on public.attendance_summary to authenticated;
grant execute on all functions in schema public to authenticated, service_role;
