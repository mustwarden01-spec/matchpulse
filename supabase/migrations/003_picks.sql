alter table published_picks add unique (fixture_id, market, selection), add column title text not null;
create function stamp_pick() returns trigger language plpgsql as $$ begin new.published_at := now(); return new; end $$;
create trigger picks_stamp before insert on published_picks for each row execute function stamp_pick();
create policy admin_publish on published_picks for insert with check (is_admin());

create table settled_results (pick_id uuid primary key references published_picks, outcome text not null check (outcome in ('won','lost','push','void')), settled_at timestamptz not null default now());
create table bankroll_transactions (id uuid primary key default gen_random_uuid(), user_id uuid not null references bankrolls, pick_id uuid not null references published_picks, stake_kurus bigint not null check (stake_kurus > 0), profit_kurus bigint, created_at timestamptz not null default now(), settled_at timestamptz, unique (user_id, pick_id));
create table coupon_drafts (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references profiles, pick_ids uuid[] not null check (cardinality(pick_ids) between 1 and 20), created_at timestamptz not null default now());
alter table bankrolls add column daily_limit_kurus bigint check (daily_limit_kurus > 0), add column paused_until timestamptz;
alter table settled_results enable row level security;
alter table bankroll_transactions enable row level security;
alter table coupon_drafts enable row level security;
create policy read_results on settled_results for select using (is_member() or is_admin());
create policy admin_settle on settled_results for insert with check (is_admin());
create policy own_tx on bankroll_transactions for select using (user_id = auth.uid());
create policy own_coupons on coupon_drafts for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create function apply_result() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update bankroll_transactions t set settled_at = now(), profit_kurus = case new.outcome when 'won' then round(t.stake_kurus * (p.odds - 1)) when 'lost' then -t.stake_kurus else 0 end
  from published_picks p where p.id = t.pick_id and t.pick_id = new.pick_id;
  return new;
end $$;
create trigger on_result after insert on settled_results for each row execute function apply_result();

create function place_bet(p_pick uuid) returns bigint language plpgsql security definer set search_path = public as $$
declare b bankrolls; free bigint; risked bigint; s bigint;
begin
  if not is_member() then raise exception 'Üyelik gerekli'; end if;
  select * into b from bankrolls where user_id = auth.uid() for update;
  if not found or b.paused_until > now() then raise exception 'Kasa yok veya ara verildi'; end if;
  if not exists(select 1 from published_picks where id = p_pick and kickoff > now()) then raise exception 'Maç başladı'; end if;
  select b.initial_kurus + coalesce(sum(coalesce(profit_kurus, -stake_kurus)), 0),
    coalesce(sum(case when settled_at is null then stake_kurus when (settled_at at time zone 'Europe/Istanbul')::date = (now() at time zone 'Europe/Istanbul')::date then -profit_kurus else 0 end), 0)
    into free, risked from bankroll_transactions where user_id = auth.uid();
  s := floor(free * b.risk_pct / 100);
  if b.daily_limit_kurus is not null then s := least(s, b.daily_limit_kurus - greatest(risked, 0)); end if;
  if s <= 0 then raise exception 'Limit doldu'; end if;
  insert into bankroll_transactions(user_id, pick_id, stake_kurus) values (auth.uid(), p_pick, s);
  return s;
end $$;
revoke execute on function place_bet(uuid) from public, anon;
grant execute on function place_bet(uuid) to authenticated;
