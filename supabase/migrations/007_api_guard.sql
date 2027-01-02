-- Yalnızca ekleme yapar; mevcut verilere dokunmaz.
create table api_locks (path text primary key, until timestamptz not null);
create table api_rate (bucket text not null, slot timestamptz not null, hits int not null, primary key (bucket, slot));
alter table api_locks enable row level security;
alter table api_rate enable row level security;

/* Kullanıcı kaynaklı her API çağrısı önce buradan izin alır. */
create function api_claim(p_path text, p_user uuid, p_daily int) returns boolean
language plpgsql security definer set search_path = public as $$
declare fx bigint; d date; today date := (now() at time zone 'Europe/Istanbul')::date;
  is_paid boolean; h timestamptz := date_trunc('hour', now()); m timestamptz := date_trunc('minute', now());
begin
  if p_user is null or not exists(select 1 from profiles where id = p_user and not blocked) then return false; end if;
  is_paid := exists(select 1 from profiles where id = p_user and role = 'admin')
    or exists(select 1 from subscriptions where user_id = p_user and now() >= starts_at and now() < ends_at);

  if p_path ~ '^fixtures\?date=\d{4}-\d{2}-\d{2}&timezone=Europe/Istanbul$' then
    d := substring(p_path from '\d{4}-\d{2}-\d{2}')::date;
    if d < today - 7 or d > today + 7 then return false; end if;
  elsif p_path ~ '^(fixtures\?id=\d{1,10}&timezone=Europe/Istanbul|(injuries|odds)\?fixture=\d{1,10})$' then
    fx := substring(p_path from '\d+')::bigint;
    if p_path not like 'fixtures%' and not is_paid then return false; end if;
    -- Uydurma maç numaraları reddedilir
    if not exists(select 1 from published_picks where fixture_id = fx)
       and not exists(select 1 from api_cache where path like 'fixtures?date=%'
         and body @> jsonb_build_array(jsonb_build_object('fixture', jsonb_build_object('id', fx)))) then return false; end if;
  elsif p_path ~ '^(fixtures\?team=\d{1,10}&last=20|fixtures/headtohead\?h2h=\d{1,10}-\d{1,10}&last=10)$' then
    if not is_paid then return false; end if;
  else return false;
  end if;

  perform pg_advisory_xact_lock(hashtext('api_claim'));
  if exists(select 1 from api_locks where path = p_path and until > now()) then return false; end if;
  delete from api_rate where slot < now() - interval '2 hours';
  if coalesce((select hits from api_rate where bucket = p_user::text and slot = h), 0) >= 40 then return false; end if;
  if coalesce((select hits from api_rate where bucket = 'minute' and slot = m), 0) >= 10 then return false; end if;
  if p_daily < 1 or take_quota(p_daily) is null then return false; end if;
  insert into api_rate as r values (p_user::text, h, 1), ('minute', m, 1)
    on conflict (bucket, slot) do update set hits = r.hits + 1;
  -- 30 sn kilit: aynı anda veya hata sonrası tekrar istek gitmez
  insert into api_locks values (p_path, now() + interval '30 seconds')
    on conflict (path) do update set until = excluded.until;
  return true;
end $$;
revoke all on api_locks, api_rate from anon, authenticated;
revoke execute on function api_claim(text, uuid, int) from public, anon, authenticated;
grant execute on function api_claim(text, uuid, int) to service_role;
