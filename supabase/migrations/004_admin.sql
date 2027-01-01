alter table subscriptions alter column code_id drop not null;

create function admin_overview() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Yetkisiz'; end if;
  return jsonb_build_object(
    'stats', jsonb_build_object(
      'Toplam kullanıcı', (select count(*) from profiles),
      'Aktif üye', (select count(distinct user_id) from subscriptions where now() >= starts_at and now() < ends_at),
      'Süresi biten', (select count(*) from (select user_id from subscriptions group by user_id having max(ends_at) <= now()) x),
      'Bekleyen kod', (select count(*) from activation_codes where status = 'waiting'),
      'Satılan kod', (select count(*) from activation_codes where status = 'sold'),
      'Kullanılan kod', (select count(*) from activation_codes where status = 'used'),
      'İptal kod', (select count(*) from activation_codes where status = 'cancelled'),
      'Bugünkü API isteği', coalesce((select used from api_usage where day = (now() at time zone 'utc')::date), 0)),
    'users', (select coalesce(jsonb_agg(x), '[]') from (select p.id, u.email, p.blocked, (select max(ends_at) from subscriptions s where s.user_id = p.id) as ends_at from profiles p join auth.users u on u.id = p.id order by u.created_at desc limit 100) x),
    'logs', (select coalesce(jsonb_agg(l), '[]') from (select action, detail, at from admin_logs order by id desc limit 30) l));
end $$;

create function admin_action(p_action text, p_target text, p_value text default null) returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_admin() then raise exception 'Yetkisiz'; end if;
  if p_action in ('sold', 'cancelled') then
    update activation_codes set status = p_action, sale_channel = coalesce(p_value, sale_channel)
      where code_hash = encode(sha256(convert_to(upper(trim(p_target)), 'UTF8')), 'hex') and status in ('waiting', 'sold');
    p_target := 'kod';
  elsif p_action in ('block', 'unblock') then
    update profiles set blocked = (p_action = 'block') where id = p_target::uuid and role <> 'admin';
  elsif p_action in ('extend7', 'extend30') then
    insert into subscriptions(user_id, starts_at, ends_at)
      select p_target::uuid, s, s + make_interval(hours => 24 * substr(p_action, 7)::int)
      from (select greatest(now(), coalesce(max(ends_at), now())) s from subscriptions where user_id = p_target::uuid) q;
  else raise exception 'Bilinmeyen işlem';
  end if;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Kayıt bulunamadı'; end if;
  insert into admin_logs(actor, action, detail) values (auth.uid(), p_action, jsonb_build_object('target', p_target, 'value', p_value));
end $$;
revoke execute on function admin_overview(), admin_action(text, text, text) from public, anon;
grant execute on function admin_overview(), admin_action(text, text, text) to authenticated;
