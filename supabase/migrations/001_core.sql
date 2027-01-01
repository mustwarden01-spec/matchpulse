create table profiles (id uuid primary key references auth.users on delete cascade, birth_date date not null, role text not null default 'user' check (role in ('user','admin')), blocked boolean not null default false);
create table activation_codes (id uuid primary key default gen_random_uuid(), code_hash text unique not null, plan_days int not null check (plan_days in (7,30)), status text not null default 'waiting' check (status in ('waiting','sold','used','cancelled')), sale_channel text, used_by uuid references profiles, used_at timestamptz);
create table subscriptions (id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles, code_id uuid unique not null references activation_codes, starts_at timestamptz not null, ends_at timestamptz not null);
create table admin_logs (id bigint generated always as identity primary key, actor uuid not null, action text not null, detail jsonb, at timestamptz not null default now());
create table published_picks (id uuid primary key default gen_random_uuid(), fixture_id bigint not null, market text not null, selection text not null, odds numeric(7,3) not null, bookmaker text not null, probability numeric(5,4) not null, analysis_version text not null, kickoff timestamptz not null, published_at timestamptz not null default now(), check (published_at < kickoff));
create table bankrolls (user_id uuid primary key references profiles, initial_kurus bigint not null check (initial_kurus > 0), risk_pct numeric not null default 1 check (risk_pct > 0 and risk_pct <= 5));

create function is_admin() returns boolean language sql stable security definer set search_path = public as $$ select exists(select 1 from profiles where id = auth.uid() and role = 'admin' and not blocked) $$;
create function is_member() returns boolean language sql stable security definer set search_path = public as $$ select exists(select 1 from subscriptions s join profiles p on p.id = s.user_id where p.id = auth.uid() and not p.blocked and now() >= s.starts_at and now() < s.ends_at) $$;

create function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare b date := (new.raw_user_meta_data->>'birth_date')::date;
begin
  if b is null or b > ((now() at time zone 'Europe/Istanbul')::date - interval '18 years') then raise exception '18 yaş sınırı'; end if;
  insert into profiles(id, birth_date) values (new.id, b);
  return new;
end $$;
create trigger on_signup after insert on auth.users for each row execute function handle_new_user();

create function redeem_code(p_code text) returns timestamptz language plpgsql security definer set search_path = public as $$
declare c activation_codes; s timestamptz; e timestamptz;
begin
  perform 1 from profiles where id = auth.uid() and not blocked for update;
  if not found then raise exception 'Yetkisiz'; end if;
  update activation_codes set status = 'used', used_by = auth.uid(), used_at = now()
    where code_hash = encode(sha256(convert_to(upper(trim(p_code)), 'UTF8')), 'hex') and status in ('waiting','sold') returning * into c;
  if not found then raise exception 'Kod geçersiz veya kullanılmış'; end if;
  select greatest(now(), coalesce(max(ends_at), now())) into s from subscriptions where user_id = auth.uid();
  e := s + make_interval(hours => c.plan_days * 24);
  insert into subscriptions(user_id, code_id, starts_at, ends_at) values (auth.uid(), c.id, s, e);
  return e;
end $$;

create function create_codes(p_days int, p_count int) returns setof text language plpgsql security definer set search_path = public as $$
declare code text;
begin
  if not is_admin() or p_count is null or p_count not between 1 and 500 then raise exception 'Yetkisiz veya geçersiz'; end if;
  for i in 1..p_count loop
    code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16));
    insert into activation_codes(code_hash, plan_days) values (encode(sha256(convert_to(code, 'UTF8')), 'hex'), p_days);
    return next code;
  end loop;
  insert into admin_logs(actor, action, detail) values (auth.uid(), 'create_codes', jsonb_build_object('days', p_days, 'count', p_count));
end $$;

create function forbid_change() returns trigger language plpgsql as $$ begin raise exception 'Yayınlanan öneri değiştirilemez'; end $$;
create trigger picks_immutable before update or delete on published_picks for each row execute function forbid_change();

alter table profiles enable row level security;
alter table activation_codes enable row level security;
alter table subscriptions enable row level security;
alter table admin_logs enable row level security;
alter table published_picks enable row level security;
alter table bankrolls enable row level security;
create policy own_profile on profiles for select using (id = auth.uid() or is_admin());
create policy admin_codes on activation_codes for select using (is_admin());
create policy own_subs on subscriptions for select using (user_id = auth.uid() or is_admin());
create policy admin_read_logs on admin_logs for select using (is_admin());
create policy member_picks on published_picks for select using (is_member() or is_admin());
create policy own_bankroll on bankrolls for all using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke execute on function redeem_code(text), create_codes(int,int) from public, anon;
grant execute on function redeem_code(text), create_codes(int,int) to authenticated;
