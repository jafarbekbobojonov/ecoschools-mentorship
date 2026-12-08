-- GreenNavoiy — Ekologik ta'lim va monitoring platformasi
-- Normalized PostgreSQL / Supabase Migration Schema & Row Level Security (RLS)

create extension if not exists "pgcrypto";

-- 1. User Roles & Profiles
create type user_role as enum ('administrator', 'mentor', 'coordinator');
create type step_status as enum ('boshlanmagan', 'jarayonda', 'tekshiruvda', 'tuzatish_kerak', 'tasdiqlangan');
create type task_status as enum ('tayinlangan', 'jarayonda', 'topshirildi', 'tasdiqlangan', 'tuzatish_soraldi', 'qayta_topshirildi');

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  full_name text not null,
  role user_role not null default 'coordinator',
  phone text,
  avatar_url text,
  created_at timestamptz not null default now()
);

-- 2. Districts & Academic Years
create table if not exists districts (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  region text not null default 'Navoiy viloyati',
  created_at timestamptz not null default now()
);

create table if not exists academic_years (
  id uuid primary key default gen_random_uuid(),
  label text not null unique,
  is_active boolean not null default false,
  start_date date not null,
  end_date date not null
);

-- 3. Schools & Mentor Assignments
create table if not exists schools (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  district_id uuid not null references districts(id) on delete restrict,
  address text,
  coordinator_id uuid references profiles(id) on delete set null,
  student_count integer check (student_count is null or student_count >= 0),
  cover_image text,
  logo_short text,
  intro text,
  last_activity_at timestamptz not null default now(),
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists mentor_assignments (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references profiles(id) on delete cascade,
  district_id uuid references districts(id) on delete cascade,
  school_id uuid references schools(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (district_id is not null or school_id is not null)
);

-- 4. Portfolio Publication Settings
create table if not exists portfolio_settings (
  school_id uuid primary key references schools(id) on delete cascade,
  is_published boolean not null default false,
  show_committee boolean not null default true,
  show_audit_charts boolean not null default true,
  show_action_plans boolean not null default true,
  show_lessons boolean not null default true,
  show_activities boolean not null default true,
  show_eco_code boolean not null default true,
  show_gallery boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 5. Eco Steps, Requirements, Submissions, Reviews
create table if not exists eco_steps (
  step_number smallint primary key check (step_number between 1 and 7),
  title text not null,
  description text not null
);

create table if not exists step_requirements (
  id uuid primary key default gen_random_uuid(),
  step_number smallint not null references eco_steps(step_number) on delete cascade,
  academic_year_id uuid not null references academic_years(id) on delete cascade,
  title text not null,
  description text,
  is_required boolean not null default true,
  deadline date
);

create table if not exists step_submissions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  academic_year_id uuid not null references academic_years(id) on delete cascade,
  step_number smallint not null references eco_steps(step_number) on delete cascade,
  status step_status not null default 'boshlanmagan',
  completed_requirement_ids uuid[] not null default '{}',
  approved_requirement_ids uuid[] not null default '{}',
  notes text,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (school_id, academic_year_id, step_number)
);

create table if not exists submission_reviews (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references step_submissions(id) on delete cascade,
  author_id uuid not null references profiles(id) on delete cascade,
  decision text not null,
  comment text not null,
  created_at timestamptz not null default now()
);

-- 6. Step 1: Eco Committee & Meetings
create table if not exists committee_members (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  academic_year_id uuid not null references academic_years(id) on delete cascade,
  full_name text not null,
  grade text,
  position text not null,
  responsibilities text,
  photo_url text,
  is_public boolean not null default false,
  is_approved boolean not null default false
);

create table if not exists committee_meetings (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  academic_year_id uuid not null references academic_years(id) on delete cascade,
  title text not null,
  meeting_date date not null,
  minutes_summary text,
  election_document_url text,
  group_photo_url text,
  attendees_count integer not null default 0,
  is_public boolean not null default false
);

-- 7. Step 2: Environmental Audits, Territories & Biodiversity
create table if not exists environmental_audits (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  academic_year_id uuid not null references academic_years(id) on delete cascade,
  month_index smallint not null check (month_index between 1 and 12),
  month_label text not null,
  water_liters numeric,
  water_benchmark_liters numeric,
  electricity_kwh numeric,
  electricity_benchmark_kwh numeric,
  paper_kg numeric,
  plastic_kg numeric,
  organic_kg numeric,
  glass_kg numeric,
  metal_kg numeric,
  other_waste_kg numeric,
  pe_hours_per_grade numeric,
  sports_activities_count integer,
  student_participation_count integer,
  custom_lifestyle_note text,
  is_approved boolean not null default false,
  submitted_at timestamptz not null default now(),
  unique (school_id, academic_year_id, month_index)
);

create table if not exists school_territories (
  school_id uuid not null references schools(id) on delete cascade,
  academic_year_id uuid not null references academic_years(id) on delete cascade,
  total_area_sqm numeric,
  green_area_sqm numeric,
  building_area_sqm numeric,
  other_area_sqm numeric,
  satellite_image_url text,
  primary key (school_id, academic_year_id)
);

create table if not exists biodiversity_records (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  academic_year_id uuid not null references academic_years(id) on delete cascade,
  category text not null,
  species_name text not null,
  quantity integer not null check (quantity >= 0),
  inventory_date date not null,
  photo_url text,
  notes text,
  is_approved boolean not null default false
);

-- 8. Steps 3–7: Action Plans, Monitoring, Lessons, Activities, Eco Code
create table if not exists action_plans (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  academic_year_id uuid not null references academic_years(id) on delete cascade,
  title text not null,
  problem text not null,
  audit_category text not null,
  baseline_measurement text,
  measurable_target text,
  responsible_person text,
  start_date date,
  deadline date,
  planned_activities text,
  required_resources text,
  status text not null default 'rejalashtirilgan',
  progress_percent smallint not null default 0 check (progress_percent between 0 and 100),
  is_approved boolean not null default false
);

create table if not exists monitoring_records (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  academic_year_id uuid not null references academic_years(id) on delete cascade,
  action_plan_id uuid references action_plans(id) on delete set null,
  indicator_name text not null,
  unit text not null,
  direction text not null check (direction in ('kamaytirish', 'oshirish')),
  baseline_value numeric,
  target_value numeric,
  current_value numeric,
  before_photo_url text,
  after_photo_url text,
  evaluation_note text,
  recorded_at date not null default current_date,
  is_approved boolean not null default false
);

create table if not exists lessons (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  academic_year_id uuid not null references academic_years(id) on delete cascade,
  subject text not null,
  teacher text not null,
  grade text not null,
  title text not null,
  lesson_date date not null,
  eco_connection text,
  learning_outcomes text,
  attachment_url text,
  photo_url text,
  participating_students integer not null default 0,
  is_public boolean not null default false,
  is_approved boolean not null default false
);

create table if not exists activities (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  academic_year_id uuid not null references academic_years(id) on delete cascade,
  title text not null,
  description text not null,
  activity_date date not null,
  category text not null,
  participants_count integer not null default 0,
  partner_organizations text,
  image_url text,
  external_link text,
  supporting_doc_url text,
  is_public boolean not null default false,
  is_approved boolean not null default false
);

create table if not exists environmental_codes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  academic_year_id uuid not null references academic_years(id) on delete cascade,
  slogan text not null,
  principles text[] not null default '{}',
  commitments text[] not null default '{}',
  rules text[] not null default '{}',
  creation_process text,
  photo_url text,
  document_url text,
  is_public boolean not null default false,
  is_approved boolean not null default false,
  unique (school_id, academic_year_id)
);

-- 9. Tasks, Notifications, Resources, Announcements, Support, Attachments, Logs
create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  step_number smallint references eco_steps(step_number) on delete set null,
  deadline date not null,
  priority text not null default 'orta',
  required_evidence text,
  academic_year_id uuid not null references academic_years(id) on delete cascade,
  created_by_id uuid not null references profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists task_assignments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks(id) on delete cascade,
  school_id uuid not null references schools(id) on delete cascade,
  status task_status not null default 'tayinlangan',
  deadline_override date,
  current_text text,
  current_link_url text,
  linked_activity_id uuid references activities(id) on delete set null,
  mentor_feedback text,
  updated_at timestamptz not null default now(),
  unique (task_id, school_id)
);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid references profiles(id) on delete cascade,
  school_id uuid references schools(id) on delete cascade,
  title text not null,
  message text not null,
  category text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null,
  target_district_ids uuid[] not null default '{}',
  target_school_ids uuid[] not null default '{}',
  author_id uuid not null references profiles(id) on delete restrict,
  is_pinned boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  category text not null,
  file_type text not null,
  file_url text not null,
  step_number smallint references eco_steps(step_number) on delete set null,
  uploaded_by uuid not null references profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists support_conversations (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  subject text not null,
  status text not null default 'ochiq',
  updated_at timestamptz not null default now()
);

create table if not exists support_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references support_conversations(id) on delete cascade,
  sender_id uuid not null references profiles(id) on delete cascade,
  text text not null,
  attachment_url text,
  created_at timestamptz not null default now()
);

create table if not exists attachments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid references schools(id) on delete cascade,
  entity_type text not null,
  entity_id uuid not null,
  file_name text not null,
  storage_path text not null,
  mime_type text not null,
  size_bytes bigint not null,
  is_public boolean not null default false,
  uploaded_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists activity_logs (
  id uuid primary key default gen_random_uuid(),
  school_id uuid references schools(id) on delete cascade,
  actor_id uuid references profiles(id) on delete set null,
  action text not null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
alter table profiles enable row level security;
alter table districts enable row level security;
alter table schools enable row level security;
alter table step_submissions enable row level security;
alter table environmental_audits enable row level security;
alter table task_assignments enable row level security;
alter table attachments enable row level security;
alter table portfolio_settings enable row level security;

create or replace function current_user_role() returns user_role language sql stable security definer as $$
  select role from profiles where id = auth.uid();
$$;

create or replace function can_access_school(target_school_id uuid) returns boolean language sql stable security definer as $$
  select exists (
    select 1 from profiles p
    where p.id = auth.uid()
      and (
        p.role = 'administrator'
        or exists (select 1 from schools s where s.id = target_school_id and s.coordinator_id = auth.uid())
        or exists (
          select 1 from mentor_assignments ma
          join schools s on s.id = target_school_id
          where ma.mentor_id = auth.uid()
            and (ma.school_id = target_school_id or ma.district_id = s.district_id)
        )
      )
  );
$$;

-- Prevent users from escalating their own role
create policy "profiles_self_read" on profiles for select using (id = auth.uid() or current_user_role() in ('administrator', 'mentor'));
create policy "profiles_admin_manage" on profiles for all using (current_user_role() = 'administrator');

create policy "schools_scoped_select" on schools for select using (
  can_access_school(id)
  or exists (select 1 from portfolio_settings ps where ps.school_id = schools.id and ps.is_published = true)
);
create policy "schools_admin_write" on schools for all using (current_user_role() = 'administrator');

create policy "audits_scoped_access" on environmental_audits for all using (can_access_school(school_id));
create policy "submissions_scoped_access" on step_submissions for all using (can_access_school(school_id));
create policy "task_assignments_scoped_access" on task_assignments for all using (can_access_school(school_id));
create policy "attachments_private_unless_published" on attachments for select using (
  is_public = true or can_access_school(school_id)
);

-- Storage bucket policies (Supabase Storage)
insert into storage.buckets (id, name, public) values ('eco-files', 'eco-files', false) on conflict do nothing;
create policy "eco_files_authenticated_read" on storage.objects for select using (bucket_id = 'eco-files' and auth.role() = 'authenticated');
create policy "eco_files_authenticated_upload" on storage.objects for insert with check (bucket_id = 'eco-files' and auth.role() = 'authenticated');
