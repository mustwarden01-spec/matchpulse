-- a: üye, b: başka üye, c: yönetici
insert into auth.users(id, email, raw_user_meta_data) select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@t', '{"birth_date":"1990-01-01"}' from unnest(array['a','b','c']) x;
update profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000c';
insert into subscriptions(user_id, starts_at, ends_at) select id, now() - interval '1 day', now() + interval '1 day' from profiles where id::text ~ '[ab]$';
insert into published_picks(id, fixture_id, market, selection, odds, bookmaker, probability, analysis_version, kickoff, title)
  values ('00000000-0000-0000-0000-0000000000f1', 1, 'Match Winner', 'Home', 2, 't', 0.6, 't', now() + interval '1 day', 'A - B, L');
insert into bankrolls(user_id, initial_kurus) values ('00000000-0000-0000-0000-00000000000b', 5000);
insert into support_tickets(user_id, message) values ('00000000-0000-0000-0000-00000000000b', 'b mesajı');
insert into coupon_drafts(user_id, pick_ids) values ('00000000-0000-0000-0000-00000000000b', '{00000000-0000-0000-0000-0000000000f1}');
insert into favorites(user_id, kind, name) values ('00000000-0000-0000-0000-00000000000b', 'team', 'X');

set role authenticated;
create function pg_temp.denied(q text) returns boolean language plpgsql as $$ begin execute q; return false; exception when insufficient_privilege then return true; end $$;
set test.uid = '00000000-0000-0000-0000-00000000000a';
do $$
declare t text; n int; b constant text := '00000000-0000-0000-0000-00000000000b';
begin
  assert (select count(*) from profiles) = 1, 'yalnız kendi profili';
  assert (select count(*) from subscriptions) = 1, 'yalnız kendi üyeliği';
  foreach t in array array['bankrolls','support_tickets','coupon_drafts','favorites','notifications'] loop
    execute format('select count(*) from %I where user_id = %L', t, b) into n;
    assert n = 0, 'başkasının verisi görünüyor: ' || t;
  end loop;
  update bankrolls set risk_pct = 5 where user_id::text = b; get diagnostics n = row_count; assert n = 0, 'başkasının kasası';
  delete from favorites where user_id::text = b; get diagnostics n = row_count; assert n = 0, 'başkasının favorisi';
  foreach t in array array[
    'update profiles set role = ''admin''',
    'update subscriptions set ends_at = now() + interval ''1 year''',
    'insert into subscriptions(user_id, starts_at, ends_at) values (auth.uid(), now(), now())',
    'select * from activation_codes', 'select * from api_cache', 'delete from api_usage',
    'insert into bankroll_transactions(user_id, pick_id, stake_kurus) values (auth.uid(), gen_random_uuid(), 1)',
    'update notifications set body = ''x''',
    'insert into support_tickets(message, created_at) values (''deneme mesajı'', now())',
    format('insert into coupon_drafts(user_id, pick_ids) values (%L, ''{00000000-0000-0000-0000-0000000000f1}'')', b),
    'insert into published_picks(fixture_id) values (2)',
    'insert into settled_results values (''00000000-0000-0000-0000-0000000000f1'', ''won'')',
    'select create_codes(7, 1)', 'select admin_overview()', 'select take_quota(5)'
  ] loop
    if t like 'select admin%' or t like 'select create%' then
      begin execute t; assert false, t; exception when raise_exception then null; end;
    else assert pg_temp.denied(t), 'izin verilmemeliydi: ' || t;
    end if;
  end loop;
  -- Mevcut kullanıcı akışları çalışmalı
  insert into bankrolls(user_id, initial_kurus) values (auth.uid(), 100000);
  update bankrolls set risk_pct = 2 where user_id = auth.uid();
  insert into favorites(user_id, kind, name) values (auth.uid(), 'team', 'Y'); delete from favorites where name = 'Y';
  insert into support_tickets(message) values ('a mesajı');
  insert into coupon_drafts(pick_ids) values ('{00000000-0000-0000-0000-0000000000f1}');
  insert into notification_prefs(user_id, new_pick) values (auth.uid(), false) on conflict (user_id) do update set user_id = excluded.user_id, new_pick = excluded.new_pick;
  update notifications set read_at = now();
  assert is_member() and not is_admin();
  assert place_bet('00000000-0000-0000-0000-0000000000f1') = 2000, 'kasaya ekleme';
end $$;
set test.uid = '00000000-0000-0000-0000-00000000000c';
do $$ declare code text; begin
  assert is_admin() and admin_overview() is not null;
  assert (select count(*) from support_tickets) = 2, 'yönetici destek talepleri';
  update support_tickets set reply = 'yanıt';
  select create_codes(7, 1) into code; perform set_config('test.code', code, false);
end $$;
set test.uid = '00000000-0000-0000-0000-00000000000a';
select redeem_code(current_setting('test.code'));
set role anon; set test.uid = '';
do $$ begin
  begin perform * from favorites; assert false, 'anon okuyamaz'; exception when insufficient_privilege then null; end;
  begin perform redeem_code('x'); assert false, 'anon kod giremez'; exception when insufficient_privilege then null; end;
end $$;
reset role;
