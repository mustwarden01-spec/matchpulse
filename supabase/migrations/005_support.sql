create table support_tickets (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references profiles on delete cascade, message text not null check (char_length(message) between 5 and 2000), reply text check (char_length(reply) <= 2000), created_at timestamptz not null default now());
alter table support_tickets enable row level security;
create policy read_tickets on support_tickets for select using (user_id = auth.uid() or is_admin());
create policy add_ticket on support_tickets for insert with check (user_id = auth.uid() and reply is null);
create policy reply_ticket on support_tickets for update using (is_admin()) with check (is_admin());
