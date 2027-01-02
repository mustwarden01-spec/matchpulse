insert into auth.users(id, raw_user_meta_data) values
 ('00000000-0000-0000-0000-000000000001', '{"birth_date":"1990-01-01"}'),
 ('00000000-0000-0000-0000-000000000002', '{"birth_date":"1990-01-01"}');
update profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000000002';
insert into api_cache(path, body) values ('fixtures?date=2000-01-01&timezone=Europe/Istanbul', '[{"fixture":{"id":55}}]');
do $$
declare u uuid := '00000000-0000-0000-0000-000000000001'; adm uuid := '00000000-0000-0000-0000-000000000002';
  today text := to_char(now() at time zone 'Europe/Istanbul', 'YYYY-MM-DD');
  day text;
begin
  day := 'fixtures?date=' || today || '&timezone=Europe/Istanbul';
  assert not api_claim(day, null, 80), 'anonim reddedilmeli';
  assert not api_claim('fixtures?date=1999-01-01&timezone=Europe/Istanbul', u, 80), 'uzak tarih';
  assert not api_claim('fixtures?id=999&timezone=Europe/Istanbul', u, 80), 'uydurma maç';
  assert not api_claim('odds?fixture=55', u, 80), 'üye olmayan oran isteyemez';
  assert not api_claim('status', adm, 80), 'listede olmayan yol';
  assert api_claim(day, u, 80), 'geçerli istek';
  assert not api_claim(day, u, 80), 'tekrar istek kilitli';
  assert api_claim('fixtures?id=55&timezone=Europe/Istanbul', u, 80), 'bilinen maç';
  assert (select used from api_usage) = 2, 'reddedilenler kota harcamaz';
  assert not api_claim('odds?fixture=55', adm, 2), 'günlük sınır';
  update api_rate set hits = 10 where bucket = 'minute';
  assert not api_claim('odds?fixture=55', adm, 80), 'dakika sınırı';
  delete from api_rate where bucket = 'minute';
  update api_rate set hits = 40 where bucket = adm::text or bucket = u::text;
  delete from api_locks;
  assert not api_claim(day, u, 80), 'kullanıcı saatlik sınırı';
  assert not has_function_privilege('anon', 'api_claim(text,uuid,int)', 'execute'), 'anon çağıramaz';
  assert not has_function_privilege('authenticated', 'api_claim(text,uuid,int)', 'execute'), 'kullanıcı çağıramaz';
end $$;
delete from api_locks; delete from api_rate; delete from api_usage;
