-- İzinleri sıfırlayıp yalnızca gerekeni verir. Verilere dokunmaz.
revoke all on profiles, activation_codes, subscriptions, admin_logs, published_picks, settled_results, bankrolls, bankroll_transactions, coupon_drafts, support_tickets, favorites, notification_prefs, notifications, api_cache, api_usage, api_locks, api_rate from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

grant select on profiles, subscriptions, admin_logs, published_picks, settled_results, bankrolls, bankroll_transactions, coupon_drafts, support_tickets, favorites, notification_prefs, notifications to authenticated;
grant insert on published_picks, settled_results, bankrolls, coupon_drafts, favorites, notification_prefs to authenticated;
grant insert (message) on support_tickets to authenticated;
grant update on bankrolls, notification_prefs to authenticated;
grant update (reply) on support_tickets to authenticated;
grant update (read_at) on notifications to authenticated;
grant delete on favorites to authenticated;
grant all on all tables in schema public to service_role;

revoke execute on function is_admin(), is_member(), redeem_code(text), create_codes(int,int), place_bet(uuid), admin_overview(), admin_action(text,text,text), take_quota(int), api_claim(text,uuid,int), handle_new_user(), apply_result(), notify_pick(), notify_result() from public, anon, authenticated;
grant execute on function is_admin(), is_member(), redeem_code(text), create_codes(int,int), place_bet(uuid), admin_overview(), admin_action(text,text,text) to authenticated;
grant execute on function take_quota(int), api_claim(text,uuid,int) to service_role;

-- Geçici tablolarla fonksiyon içindeki tabloların taklit edilmesini önler
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosecdef
  loop execute format('alter function %s set search_path = public, pg_temp', f); end loop;
end $$;
