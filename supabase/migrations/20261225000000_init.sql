create extension if not exists pgcrypto with schema extensions;

create table public.dms (
  username text primary key, name text not null, admin boolean not null default false,
  active boolean not null default true, pw text not null, must boolean not null default true,
  created_at timestamptz not null default now());

create table public.stores (
  code text primary key, name text not null, email text not null default '',
  dm text references public.dms(username) on update cascade, active boolean not null default true,
  pw text not null, must boolean not null default true, created_at timestamptz not null default now());

create table public.staff (
  id text primary key, name text not null, store text not null references public.stores(code) on update cascade,
  pos text not null default 'Barista', joined text not null default '', active boolean not null default true,
  created_at timestamptz not null default now());
create index staff_store on public.staff(store);

-- doc: tên, cấu hình, đối tượng giao và danh sách câu hỏi (có đáp án đúng)
create table public.exams (
  id text primary key, status text not null check (status in ('draft','open','closed')),
  owner text not null, doc jsonb not null, created_at timestamptz not null default now());

create table public.attempts (
  id text primary key, exam text not null, staff text not null references public.staff(id), store text not null,
  start_at timestamptz not null default now(), end_at timestamptz not null, done boolean not null default false,
  ord jsonb not null, ans jsonb not null default '{}');
create unique index attempts_one_open on public.attempts(exam, staff) where not done;
create index attempts_staff on public.attempts(staff, exam);
create index attempts_pending on public.attempts(end_at) where not done;

create table public.results (
  id text primary key, attempt text not null unique references public.attempts(id), exam text not null, title text not null,
  staff text not null, name text not null, store text not null, pos text not null, score numeric not null,
  right_n int not null, total int not null, need int not null, passed boolean not null, secs int not null,
  auto boolean not null default false, at timestamptz not null default now(), items jsonb not null);
create index results_store_at on public.results(store, at desc);
create index results_staff on public.results(staff, at desc);

create table public.sessions (
  token_hash text primary key, role text not null check (role in ('staff','store','dm')), subject text not null,
  expires_at timestamptz not null);
create index sessions_subject on public.sessions(role, subject);

create table public.login_fails (key text primary key, n int not null default 0, until timestamptz not null);

-- Không có policy nào: chỉ máy chủ (service role) đọc/ghi được, trình duyệt không truy cập trực tiếp.
alter table public.dms enable row level security;
alter table public.stores enable row level security;
alter table public.staff enable row level security;
alter table public.exams enable row level security;
alter table public.attempts enable row level security;
alter table public.results enable row level security;
alter table public.sessions enable row level security;
alter table public.login_fails enable row level security;
revoke all on all tables in schema public from anon, authenticated;

create function public.set_pw(p_role text, p_id text, p_pw text, p_must boolean) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if p_role = 'store' then update public.stores set pw = extensions.crypt(p_pw, extensions.gen_salt('bf', 10)), must = p_must where code = p_id;
  else update public.dms set pw = extensions.crypt(p_pw, extensions.gen_salt('bf', 10)), must = p_must where username = p_id; end if;
end $$;

create function public.check_pw(p_role text, p_id text, p_pw text) returns boolean
language sql stable security invoker set search_path = '' as $$
  select coalesce((select extensions.crypt(p_pw, h) = h from (
    select pw h from public.stores where p_role = 'store' and code = p_id
    union all select pw from public.dms where p_role = 'dm' and username = p_id) t), false) $$;

create function public.add_fail(p_key text) returns void
language sql security invoker set search_path = '' as $$
  insert into public.login_fails as f values (p_key, 1, now() + interval '10 minutes')
  on conflict (key) do update set n = case when f.until < now() then 1 else f.n + 1 end, until = now() + interval '10 minutes' $$;

create function public.wrong_top(p_stores text[]) returns table(text text, title text, n bigint, bad bigint)
language sql stable security invoker set search_path = '' as $$
  select max(i->>'text'), max(r.title), count(*), count(*) filter (where not (i->>'ok')::boolean)
  from (select title, items from public.results where store = any(p_stores) order by at desc limit 1000) r,
       jsonb_array_elements(r.items) i
  group by i->>'q' having count(*) > 2 and count(*) filter (where not (i->>'ok')::boolean) > 0
  order by count(*) filter (where not (i->>'ok')::boolean)::numeric / count(*) desc limit 5 $$;

revoke execute on function public.set_pw(text,text,text,boolean), public.check_pw(text,text,text), public.add_fail(text), public.wrong_top(text[]) from public, anon, authenticated;
grant execute on function public.set_pw(text,text,text,boolean), public.check_pw(text,text,text), public.add_fail(text), public.wrong_top(text[]) to service_role;
grant all on all tables in schema public to service_role;

