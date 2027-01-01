create table favorites (user_id uuid not null default auth.uid() references profiles on delete cascade, kind text not null check (kind in ('team','league')), name text not null check (char_length(name) <= 100), primary key (user_id, kind, name));
create table notification_prefs (user_id uuid primary key default auth.uid() references profiles on delete cascade, new_pick boolean not null default true, result boolean not null default true);
create table notifications (id bigint generated always as identity primary key, user_id uuid not null references profiles on delete cascade, body text not null, created_at timestamptz not null default now(), read_at timestamptz);
alter table favorites enable row level security;
alter table notification_prefs enable row level security;
alter table notifications enable row level security;
create policy own_fav on favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_prefs on notification_prefs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy read_notes on notifications for select using (user_id = auth.uid());
create policy mark_notes on notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create function notify_pick() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into notifications(user_id, body)
    select distinct s.user_id, 'Yeni öneri: ' || new.title from subscriptions s
    left join notification_prefs n on n.user_id = s.user_id
    where now() >= s.starts_at and now() < s.ends_at and coalesce(n.new_pick, true);
  return new;
end $$;
create trigger pick_notify after insert on published_picks for each row execute function notify_pick();

create function notify_result() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into notifications(user_id, body)
    select t.user_id, 'Sonuçlandı: ' || p.title || ', ' || p.selection || ' (' || case new.outcome when 'won' then 'kazandı' when 'lost' then 'kaybetti' when 'push' then 'iade' else 'iptal' end || ')'
    from bankroll_transactions t join published_picks p on p.id = t.pick_id
    left join notification_prefs n on n.user_id = t.user_id
    where t.pick_id = new.pick_id and coalesce(n.result, true);
  return new;
end $$;
create trigger result_notify after insert on settled_results for each row execute function notify_result();
