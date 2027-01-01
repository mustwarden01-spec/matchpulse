create table api_cache (path text primary key, body jsonb not null, fetched_at timestamptz not null default now());
create table api_usage (day date primary key, used int not null);
alter table api_cache enable row level security;
alter table api_usage enable row level security;
-- Sayaç UTC gününe göredir. Sınır dolduysa null döner.
create function take_quota(p_limit int) returns int language sql security definer set search_path = public as $$
  insert into api_usage as u (day, used) values ((now() at time zone 'utc')::date, 1)
  on conflict (day) do update set used = u.used + 1 where u.used < p_limit
  returning used
$$;
revoke execute on function take_quota(int) from public, anon, authenticated;
grant execute on function take_quota(int) to service_role;
