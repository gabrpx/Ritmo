-- Ritmo 0001 — backend completo (Supabase/Postgres)
-- Regras: dinheiro em centavos inteiros; RLS em TODAS as tabelas;
-- compartilhado = membro da casa; privado = só o dono; sem preço estimado.
-- Sync por polling: updated_at + version em cada linha sincronizável,
-- deleted_at (soft delete) para a exclusão propagar no pull.
-- payload jsonb guarda o objeto completo do app (sync sem perda);
-- colunas normalizadas servem para consulta/relatório.
create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  email text,
  avatar_url text,
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Nossa casa',
  created_by uuid not null references auth.users(id),
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create table public.household_invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  code_hash text not null unique,
  expires_at timestamptz not null,
  used_by uuid references auth.users(id),
  used_at timestamptz,
  revoked_at timestamptz,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.catalog_products (
  id text primary key,
  name text not null,
  category text not null,
  icon text not null,
  default_unit text not null,
  synonyms text[] not null default '{}'
);

create table public.reminders (
  id uuid primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  kind text not null check (kind in ('task','event')),
  title text not null,
  note text,
  assignee_id uuid references auth.users(id),
  assignee_label text,
  due_date date,
  due_time time,
  remind_before text,
  recurrence_rule text,
  priority int not null default 0,
  place text,
  list_name text,
  status text not null default 'open' check (status in ('open','done','cancelled')),
  completed_by uuid references auth.users(id),
  completed_at timestamptz,
  payload jsonb not null default '{}',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version int not null default 1
);

create table public.reminder_subtasks (
  id uuid primary key,
  reminder_id uuid not null references public.reminders(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  done boolean not null default false,
  position int not null default 0,
  updated_at timestamptz not null default now()
);

create table public.shopping_lists (
  id uuid primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  list_key text,
  archived_at timestamptz,
  payload jsonb not null default '{}',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version int not null default 1
);

create table public.shopping_items (
  id uuid primary key,
  list_id uuid references public.shopping_lists(id) on delete set null,
  list_key text not null default 'mercado',
  household_id uuid not null references public.households(id) on delete cascade,
  product_id text references public.catalog_products(id),
  custom_name text not null,
  category text,
  quantity numeric not null default 1,
  unit text not null default 'un',
  note text,
  status text not null default 'missing' check (status in ('missing','in_cart','bought','kept')),
  added_by uuid references auth.users(id),
  added_by_label text,
  checked_by uuid references auth.users(id),
  checked_at timestamptz,
  payload jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version int not null default 1
  -- SEM coluna de preço estimado. Por desenho.
);

create table public.receipts (
  id uuid primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  list_key text,
  access_key text unique,
  store_name text,
  purchased_at timestamptz,
  total_cents int not null,
  discount_cents int not null default 0,
  payment_method text,
  photo_path text,
  status text not null default 'pending_review' check (status in ('pending_review','confirmed','rejected')),
  confirmed_by uuid references auth.users(id),
  confirmed_at timestamptz,
  payload jsonb not null default '{}',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version int not null default 1
);

create table public.receipt_items (
  id uuid primary key default gen_random_uuid(),
  receipt_id uuid not null references public.receipts(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  raw_name text not null,
  product_id text references public.catalog_products(id),
  match_confidence numeric,
  quantity numeric not null,
  unit text not null,
  unit_price_cents int not null,
  total_cents int not null
);

create table public.expenses (
  id uuid primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  receipt_id uuid references public.receipts(id),
  description text not null,
  amount_cents int not null,
  category text not null default 'mercado',
  visibility text not null default 'shared' check (visibility in ('shared','private')),
  owner_id uuid references auth.users(id),
  occurred_at timestamptz not null default now(),
  payload jsonb not null default '{}',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version int not null default 1,
  check (visibility = 'shared' or owner_id is not null)
);

create table public.price_history (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  product_id text references public.catalog_products(id),
  product_name text,
  store_name text,
  unit text not null,
  unit_price_cents int not null,
  purchased_at timestamptz not null default now(),
  receipt_id uuid references public.receipts(id)
);

create table public.device_push_tokens (
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null,
  platform text not null check (platform in ('ios','android','web')),
  updated_at timestamptz not null default now(),
  primary key (user_id, token)
);

create table public.notification_prefs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  quiet_start time,
  quiet_end time,
  categories jsonb not null default '{}'
);

-- Índices para o polling (household + updated_at > watermark)
create index reminders_sync_idx on public.reminders (household_id, updated_at);
create index shopping_items_sync_idx on public.shopping_items (household_id, updated_at);
create index shopping_lists_sync_idx on public.shopping_lists (household_id, updated_at);
create index receipts_sync_idx on public.receipts (household_id, updated_at);
create index expenses_sync_idx on public.expenses (household_id, updated_at);
create index members_user_idx on public.household_members (user_id);
create index invites_household_idx on public.household_invites (household_id);

-- updated_at + version automáticos
create or replace function public.touch_row() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then new.version := old.version + 1; end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','households','reminders','shopping_lists','shopping_items','receipts','expenses']
  loop
    execute format('create trigger %I_touch before insert or update on public.%I for each row execute function public.touch_row()', t, t);
  end loop;
end $$;

-- Helpers de RLS (security definer evita recursão de policy)
create or replace function public.is_household_member(h uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.household_members m
                 where m.household_id = h and m.user_id = auth.uid());
$$;

create or replace function public.is_household_owner(h uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.household_members m
                 where m.household_id = h and m.user_id = auth.uid() and m.role = 'owner');
$$;

-- RPCs: criar casa, gerar convite (uso único, expira, revogável), aceitar convite
create or replace function public.create_household(household_name text default 'Nossa casa')
returns uuid language plpgsql security definer set search_path = public as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  insert into public.households (name, created_by) values (household_name, auth.uid()) returning id into hid;
  insert into public.household_members (household_id, user_id, role) values (hid, auth.uid(), 'owner');
  return hid;
end $$;

create or replace function public.create_invite(h uuid, valid_hours int default 72)
returns text language plpgsql security definer set search_path = public as $$
declare code text;
begin
  if not public.is_household_owner(h) then raise exception 'only the owner can invite'; end if;
  code := upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8));
  insert into public.household_invites (household_id, code_hash, expires_at, created_by)
  values (h, encode(digest(code, 'sha256'), 'hex'), now() + make_interval(hours => valid_hours), auth.uid());
  return code;
end $$;

create or replace function public.accept_invite(code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare inv public.household_invites%rowtype;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into inv from public.household_invites
   where code_hash = encode(digest(upper(trim(code)), 'sha256'), 'hex')
   for update;
  if not found then raise exception 'invite not found'; end if;
  if inv.revoked_at is not null then raise exception 'invite revoked'; end if;
  if inv.used_at is not null then raise exception 'invite already used'; end if;
  if inv.expires_at < now() then raise exception 'invite expired'; end if;
  insert into public.household_members (household_id, user_id, role)
  values (inv.household_id, auth.uid(), 'member')
  on conflict (household_id, user_id) do nothing;
  update public.household_invites set used_by = auth.uid(), used_at = now() where id = inv.id;
  return inv.household_id;
end $$;

create or replace function public.revoke_invite(invite_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.household_invites set revoked_at = now()
   where id = invite_id and public.is_household_owner(household_id) and used_at is null;
  if not found then raise exception 'invite not found or not owner'; end if;
end $$;

-- RLS em tudo
alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_invites enable row level security;
alter table public.catalog_products enable row level security;
alter table public.reminders enable row level security;
alter table public.reminder_subtasks enable row level security;
alter table public.shopping_lists enable row level security;
alter table public.shopping_items enable row level security;
alter table public.receipts enable row level security;
alter table public.receipt_items enable row level security;
alter table public.expenses enable row level security;
alter table public.price_history enable row level security;
alter table public.device_push_tokens enable row level security;
alter table public.notification_prefs enable row level security;

create policy profiles_self on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_co_members on public.profiles for select to authenticated
  using (exists (select 1 from public.household_members a
                 join public.household_members b on a.household_id = b.household_id
                 where a.user_id = auth.uid() and b.user_id = profiles.id));

create policy households_select on public.households for select to authenticated
  using (public.is_household_member(id));
create policy households_update on public.households for update to authenticated
  using (public.is_household_owner(id)) with check (public.is_household_owner(id));
create policy households_delete on public.households for delete to authenticated
  using (public.is_household_owner(id));
-- criação só via RPC create_household (sem policy de insert direto)

create policy members_select on public.household_members for select to authenticated
  using (user_id = auth.uid() or public.is_household_member(household_id));
create policy members_delete on public.household_members for delete to authenticated
  using (user_id = auth.uid() or public.is_household_owner(household_id));
-- entrada só via RPC accept_invite/create_household

create policy invites_owner_all on public.household_invites for all to authenticated
  using (public.is_household_owner(household_id))
  with check (public.is_household_owner(household_id));

create policy catalog_read on public.catalog_products for select to authenticated using (true);

create policy reminders_member on public.reminders for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
create policy subtasks_member on public.reminder_subtasks for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
create policy lists_member on public.shopping_lists for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
create policy items_member on public.shopping_items for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
create policy receipts_member on public.receipts for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
create policy receipt_items_member on public.receipt_items for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
create policy price_history_member on public.price_history for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

-- despesa: compartilhada = casa; privada = só o dono (nem agregado vaza)
create policy expenses_access on public.expenses for all to authenticated
  using ((visibility = 'shared' and public.is_household_member(household_id)) or owner_id = auth.uid())
  with check ((visibility = 'shared' and public.is_household_member(household_id)) or owner_id = auth.uid());

create policy push_tokens_own on public.device_push_tokens for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notif_prefs_own on public.notification_prefs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Storage privado para fotos de nota: caminho <household_id>/<arquivo>
insert into storage.buckets (id, name, public) values ('receipts', 'receipts', false)
on conflict (id) do nothing;
create policy receipts_storage_select on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and public.is_household_member((storage.foldername(name))[1]::uuid));
create policy receipts_storage_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and public.is_household_member((storage.foldername(name))[1]::uuid));
create policy receipts_storage_delete on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and public.is_household_member((storage.foldername(name))[1]::uuid));

-- Seed do catálogo genérico sem marca (247 produtos)
insert into public.catalog_products (id,name,category,icon,default_unit,synonyms) values
('alface','Alface','Hortifruti','leaf','kg','{}'),
('banana','Banana','Hortifruti','leaf','kg','{}'),
('batata','Batata','Hortifruti','leaf','kg','{}'),
('batata-doce','Batata-doce','Hortifruti','leaf','kg','{}'),
('beterraba','Beterraba','Hortifruti','leaf','kg','{}'),
('cebola','Cebola','Hortifruti','leaf','kg','{}'),
('cenoura','Cenoura','Hortifruti','leaf','kg','{}'),
('chuchu','Chuchu','Hortifruti','leaf','kg','{}'),
('couve','Couve','Hortifruti','leaf','kg','{}'),
('gengibre','Gengibre','Hortifruti','leaf','kg','{}'),
('laranja','Laranja','Hortifruti','leaf','kg','{}'),
('limao','Limão','Hortifruti','leaf','kg','{}'),
('maca','Maçã','Hortifruti','leaf','kg','{}'),
('mamao','Mamão','Hortifruti','leaf','kg','{}'),
('manga','Manga','Hortifruti','leaf','kg','{}'),
('melancia','Melancia','Hortifruti','leaf','kg','{}'),
('morango','Morango','Hortifruti','leaf','kg','{}'),
('pepino','Pepino','Hortifruti','leaf','kg','{}'),
('pimentao','Pimentão','Hortifruti','leaf','kg','{}'),
('repolho','Repolho','Hortifruti','leaf','kg','{}'),
('rucula','Rúcula','Hortifruti','leaf','kg','{}'),
('tomate','Tomate','Hortifruti','leaf','kg','{}'),
('uva','Uva','Hortifruti','leaf','kg','{}'),
('abacaxi','Abacaxi','Hortifruti','leaf','kg','{}'),
('abobora','Abóbora','Hortifruti','leaf','kg','{}'),
('alho','Alho','Hortifruti','leaf','kg','{}'),
('coentro','Coentro','Hortifruti','leaf','kg','{}'),
('cebolinha','Cebolinha','Hortifruti','leaf','kg','{}'),
('abacate','Abacate','Hortifruti','leaf','kg','{}'),
('pera','Pera','Hortifruti','leaf','kg','{}'),
('kiwi','Kiwi','Hortifruti','leaf','kg','{}'),
('maracuja','Maracujá','Hortifruti','leaf','kg','{}'),
('goiaba','Goiaba','Hortifruti','leaf','kg','{}'),
('berinjela','Berinjela','Hortifruti','leaf','kg','{}'),
('abobrinha','Abobrinha','Hortifruti','leaf','kg','{}'),
('vagem','Vagem','Hortifruti','leaf','kg','{}'),
('milho-verde','Milho verde','Hortifruti','leaf','kg','{}'),
('mandioca','Mandioca','Hortifruti','leaf','kg','{}'),
('inhame','Inhame','Hortifruti','leaf','kg','{}'),
('quiabo','Quiabo','Hortifruti','leaf','kg','{}'),
('alface-americana','Alface americana','Hortifruti','leaf','kg','{}'),
('tomate-cereja','Tomate cereja','Hortifruti','leaf','kg','{}'),
('arroz','Arroz','Mercearia','package','un','{}'),
('arroz-integral','Arroz integral','Mercearia','package','un','{}'),
('feijao-carioca','Feijão carioca','Mercearia','package','un','{}'),
('feijao-preto','Feijão preto','Mercearia','package','un','{}'),
('macarrao','Macarrão','Mercearia','package','un','{}'),
('macarrao-parafuso','Macarrão parafuso','Mercearia','package','un','{}'),
('farinha-de-trigo','Farinha de trigo','Mercearia','package','un','{}'),
('farinha-de-mandioca','Farinha de mandioca','Mercearia','package','un','{}'),
('fuba','Fubá','Mercearia','package','un','{}'),
('acucar','Açúcar','Mercearia','package','un','{}'),
('acucar-mascavo','Açúcar mascavo','Mercearia','package','un','{}'),
('sal','Sal','Mercearia','package','un','{}'),
('cafe','Café','Mercearia','package','un','{}'),
('cha','Chá','Mercearia','package','un','{}'),
('oleo-de-soja','Óleo de soja','Mercearia','package','un','{}'),
('azeite','Azeite','Mercearia','package','un','{}'),
('vinagre','Vinagre','Mercearia','package','un','{}'),
('molho-de-tomate','Molho de tomate','Mercearia','package','un','{}'),
('extrato-de-tomate','Extrato de tomate','Mercearia','package','un','{}'),
('milho-em-lata','Milho em lata','Mercearia','package','un','{}'),
('ervilha-em-lata','Ervilha em lata','Mercearia','package','un','{}'),
('atum-em-lata','Atum em lata','Mercearia','package','un','{}'),
('sardinha-em-lata','Sardinha em lata','Mercearia','package','un','{}'),
('aveia','Aveia','Mercearia','package','un','{}'),
('granola','Granola','Mercearia','package','un','{}'),
('biscoito','Biscoito','Mercearia','package','un','{}'),
('bolacha','Bolacha','Mercearia','package','un','{}'),
('torrada','Torrada','Mercearia','package','un','{}'),
('pao-de-forma','Pão de forma','Mercearia','package','un','{}'),
('leite-em-po','Leite em pó','Mercearia','package','un','{}'),
('achocolatado','Achocolatado','Mercearia','package','un','{}'),
('mel','Mel','Mercearia','package','un','{}'),
('geleia','Geleia','Mercearia','package','un','{}'),
('amendoim','Amendoim','Mercearia','package','un','{}'),
('castanha','Castanha','Mercearia','package','un','{}'),
('pipoca','Pipoca','Mercearia','package','un','{}'),
('fermento','Fermento','Mercearia','package','un','{}'),
('bicarbonato','Bicarbonato','Mercearia','package','un','{}'),
('tempero-pronto','Tempero pronto','Mercearia','package','un','{}'),
('colorau','Colorau','Mercearia','package','un','{}'),
('acafrao','Açafrão','Mercearia','package','un','{}'),
('paprica','Páprica','Mercearia','package','un','{}'),
('oregano','Orégano','Mercearia','package','un','{}'),
('pimenta-do-reino','Pimenta-do-reino','Mercearia','package','un','{}'),
('canela','Canela','Mercearia','package','un','{}'),
('coco-ralado','Coco ralado','Mercearia','package','un','{}'),
('leite-condensado','Leite condensado','Mercearia','package','un','{}'),
('creme-de-leite','Creme de leite','Mercearia','package','un','{}'),
('maionese','Maionese','Mercearia','package','un','{}'),
('ketchup','Ketchup','Mercearia','package','un','{}'),
('mostarda','Mostarda','Mercearia','package','un','{}'),
('leite','Leite','Frios e laticínios','milk','un','{}'),
('leite-desnatado','Leite desnatado','Frios e laticínios','milk','un','{}'),
('iogurte-natural','Iogurte natural','Frios e laticínios','milk','un','{}'),
('iogurte-grego','Iogurte grego','Frios e laticínios','milk','un','{}'),
('queijo-mucarela','Queijo muçarela','Frios e laticínios','milk','un','{}'),
('queijo-coalho','Queijo coalho','Frios e laticínios','milk','un','{}'),
('queijo-parmesao','Queijo parmesão','Frios e laticínios','milk','un','{}'),
('requeijao','Requeijão','Frios e laticínios','milk','un','{}'),
('manteiga','Manteiga','Frios e laticínios','milk','un','{}'),
('margarina','Margarina','Frios e laticínios','milk','un','{}'),
('ovos','Ovos','Frios e laticínios','milk','un','{}'),
('presunto','Presunto','Frios e laticínios','milk','un','{}'),
('peito-de-peru','Peito de peru','Frios e laticínios','milk','un','{}'),
('mortadela','Mortadela','Frios e laticínios','milk','un','{}'),
('bacon','Bacon','Frios e laticínios','milk','un','{}'),
('linguica','Linguiça','Frios e laticínios','milk','un','{}'),
('salsicha','Salsicha','Frios e laticínios','milk','un','{}'),
('frango-inteiro','Frango inteiro','Frios e laticínios','milk','un','{}'),
('peito-de-frango','Peito de frango','Frios e laticínios','milk','un','{}'),
('coxa-de-frango','Coxa de frango','Frios e laticínios','milk','un','{}'),
('carne-moida','Carne moída','Frios e laticínios','milk','un','{}'),
('carne-para-bife','Carne para bife','Frios e laticínios','milk','un','{}'),
('carne-para-panela','Carne para panela','Frios e laticínios','milk','un','{}'),
('costela','Costela','Frios e laticínios','milk','un','{}'),
('peixe','Peixe','Frios e laticínios','milk','un','{}'),
('camarao','Camarão','Frios e laticínios','milk','un','{}'),
('hamburguer','Hambúrguer','Frios e laticínios','milk','un','{}'),
('nuggets','Nuggets','Frios e laticínios','milk','un','{}'),
('pizza-congelada','Pizza congelada','Frios e laticínios','milk','un','{}'),
('batata-congelada','Batata congelada','Frios e laticínios','milk','un','{}'),
('polpa-de-fruta','Polpa de fruta','Frios e laticínios','milk','un','{}'),
('sorvete','Sorvete','Frios e laticínios','milk','un','{}'),
('pao-frances','Pão francês','Padaria','croissant','un','{}'),
('pao-de-queijo','Pão de queijo','Padaria','croissant','un','{}'),
('bolo','Bolo','Padaria','croissant','un','{}'),
('croissant','Croissant','Padaria','croissant','un','{}'),
('sonho','Sonho','Padaria','croissant','un','{}'),
('biscoito-de-polvilho','Biscoito de polvilho','Padaria','croissant','un','{}'),
('rosquinha','Rosquinha','Padaria','croissant','un','{}'),
('pao-integral','Pão integral','Padaria','croissant','un','{}'),
('brioche','Brioche','Padaria','croissant','un','{}'),
('tapioca','Tapioca','Padaria','croissant','un','{}'),
('cuscuz-de-milho','Cuscuz de milho','Padaria','croissant','un','{}'),
('beiju','Beiju','Padaria','croissant','un','{}'),
('agua-mineral','Água mineral','Bebidas','cup-soda','un','{}'),
('agua-com-gas','Água com gás','Bebidas','cup-soda','un','{}'),
('suco-de-laranja','Suco de laranja','Bebidas','cup-soda','un','{}'),
('suco-de-uva','Suco de uva','Bebidas','cup-soda','un','{}'),
('refrigerante','Refrigerante','Bebidas','cup-soda','un','{}'),
('refrigerante-zero','Refrigerante zero','Bebidas','cup-soda','un','{}'),
('energetico','Energético','Bebidas','cup-soda','un','{}'),
('agua-de-coco','Água de coco','Bebidas','cup-soda','un','{}'),
('cha-gelado','Chá gelado','Bebidas','cup-soda','un','{}'),
('cerveja','Cerveja','Bebidas','cup-soda','un','{}'),
('vinho','Vinho','Bebidas','cup-soda','un','{}'),
('espumante','Espumante','Bebidas','cup-soda','un','{}'),
('polpa-para-suco','Polpa para suco','Bebidas','cup-soda','un','{}'),
('xarope','Xarope','Bebidas','cup-soda','un','{}'),
('detergente','Detergente','Limpeza','spray-can','un','{}'),
('sabao-em-po','Sabão em pó','Limpeza','spray-can','un','{}'),
('sabao-liquido','Sabão líquido','Limpeza','spray-can','un','{}'),
('amaciante','Amaciante','Limpeza','spray-can','un','{}'),
('agua-sanitaria','Água sanitária','Limpeza','spray-can','un','{}'),
('desinfetante','Desinfetante','Limpeza','spray-can','un','{}'),
('limpador-multiuso','Limpador multiuso','Limpeza','spray-can','un','{}'),
('limpa-vidros','Limpa-vidros','Limpeza','spray-can','un','{}'),
('esponja','Esponja','Limpeza','spray-can','un','{}'),
('pano-de-chao','Pano de chão','Limpeza','spray-can','un','{}'),
('pano-de-prato','Pano de prato','Limpeza','spray-can','un','{}'),
('saco-de-lixo','Saco de lixo','Limpeza','spray-can','un','{}'),
('papel-toalha','Papel toalha','Limpeza','spray-can','un','{}'),
('alcool','Álcool','Limpeza','spray-can','un','{}'),
('alcool-em-gel','Álcool em gel','Limpeza','spray-can','un','{}'),
('sabao-em-barra','Sabão em barra','Limpeza','spray-can','un','{}'),
('tira-manchas','Tira-manchas','Limpeza','spray-can','un','{}'),
('inseticida','Inseticida','Limpeza','spray-can','un','{}'),
('vela','Vela','Limpeza','spray-can','un','{}'),
('fosforo','Fósforo','Limpeza','spray-can','un','{}'),
('isqueiro','Isqueiro','Limpeza','spray-can','un','{}'),
('pilha','Pilha','Limpeza','spray-can','un','{}'),
('lampada','Lâmpada','Limpeza','spray-can','un','{}'),
('papel-higienico','Papel higiênico','Higiene e beleza','sparkles','un','{}'),
('sabonete','Sabonete','Higiene e beleza','sparkles','un','{}'),
('shampoo','Shampoo','Higiene e beleza','sparkles','un','{}'),
('condicionador','Condicionador','Higiene e beleza','sparkles','un','{}'),
('creme-dental','Creme dental','Higiene e beleza','sparkles','un','{}'),
('escova-de-dentes','Escova de dentes','Higiene e beleza','sparkles','un','{}'),
('fio-dental','Fio dental','Higiene e beleza','sparkles','un','{}'),
('desodorante','Desodorante','Higiene e beleza','sparkles','un','{}'),
('protetor-solar','Protetor solar','Higiene e beleza','sparkles','un','{}'),
('hidratante','Hidratante','Higiene e beleza','sparkles','un','{}'),
('algodao','Algodão','Higiene e beleza','sparkles','un','{}'),
('cotonete','Cotonete','Higiene e beleza','sparkles','un','{}'),
('absorvente','Absorvente','Higiene e beleza','sparkles','un','{}'),
('lenco-umedecido','Lenço umedecido','Higiene e beleza','sparkles','un','{}'),
('barbeador','Barbeador','Higiene e beleza','sparkles','un','{}'),
('creme-de-barbear','Creme de barbear','Higiene e beleza','sparkles','un','{}'),
('perfume','Perfume','Higiene e beleza','sparkles','un','{}'),
('esmalte','Esmalte','Higiene e beleza','sparkles','un','{}'),
('removedor-de-esmalte','Removedor de esmalte','Higiene e beleza','sparkles','un','{}'),
('fralda','Fralda','Higiene e beleza','sparkles','un','{}'),
('pomada-para-assadura','Pomada para assadura','Higiene e beleza','sparkles','un','{}'),
('vassoura','Vassoura','Casa e utilidades','home','un','{}'),
('rodo','Rodo','Casa e utilidades','home','un','{}'),
('pa-de-lixo','Pá de lixo','Casa e utilidades','home','un','{}'),
('pegador-de-roupa','Pegador de roupa','Casa e utilidades','home','un','{}'),
('varal','Varal','Casa e utilidades','home','un','{}'),
('balde','Balde','Casa e utilidades','home','un','{}'),
('bacia','Bacia','Casa e utilidades','home','un','{}'),
('pote-hermetico','Pote hermético','Casa e utilidades','home','un','{}'),
('papel-aluminio','Papel alumínio','Casa e utilidades','home','un','{}'),
('filme-plastico','Filme plástico','Casa e utilidades','home','un','{}'),
('guardanapo','Guardanapo','Casa e utilidades','home','un','{}'),
('copo-descartavel','Copo descartável','Casa e utilidades','home','un','{}'),
('prato-descartavel','Prato descartável','Casa e utilidades','home','un','{}'),
('talher-descartavel','Talher descartável','Casa e utilidades','home','un','{}'),
('toalha-de-banho','Toalha de banho','Casa e utilidades','home','un','{}'),
('lencol','Lençol','Casa e utilidades','home','un','{}'),
('fronha','Fronha','Casa e utilidades','home','un','{}'),
('travesseiro','Travesseiro','Casa e utilidades','home','un','{}'),
('cobertor','Cobertor','Casa e utilidades','home','un','{}'),
('tapete','Tapete','Casa e utilidades','home','un','{}'),
('cortina','Cortina','Casa e utilidades','home','un','{}'),
('panela','Panela','Casa e utilidades','home','un','{}'),
('frigideira','Frigideira','Casa e utilidades','home','un','{}'),
('forma-de-bolo','Forma de bolo','Casa e utilidades','home','un','{}'),
('faca','Faca','Casa e utilidades','home','un','{}'),
('tabua-de-corte','Tábua de corte','Casa e utilidades','home','un','{}'),
('garrafa-termica','Garrafa térmica','Casa e utilidades','home','un','{}'),
('jarra','Jarra','Casa e utilidades','home','un','{}'),
('caneca','Caneca','Casa e utilidades','home','un','{}'),
('prato','Prato','Casa e utilidades','home','un','{}'),
('copo-de-vidro','Copo de vidro','Casa e utilidades','home','un','{}'),
('racao-para-cachorro','Ração para cachorro','Pet','paw-print','un','{}'),
('racao-para-gato','Ração para gato','Pet','paw-print','un','{}'),
('areia-para-gato','Areia para gato','Pet','paw-print','un','{}'),
('petisco-para-cachorro','Petisco para cachorro','Pet','paw-print','un','{}'),
('petisco-para-gato','Petisco para gato','Pet','paw-print','un','{}'),
('shampoo-pet','Shampoo pet','Pet','paw-print','un','{}'),
('coleira','Coleira','Pet','paw-print','un','{}'),
('guia','Guia','Pet','paw-print','un','{}'),
('saco-higienico-pet','Saco higiênico pet','Pet','paw-print','un','{}'),
('analgesico','Analgésico','Farmácia','pill','un','{}'),
('antitermico','Antitérmico','Farmácia','pill','un','{}'),
('anti-inflamatorio','Anti-inflamatório','Farmácia','pill','un','{}'),
('antialergico','Antialérgico','Farmácia','pill','un','{}'),
('vitamina','Vitamina','Farmácia','pill','un','{}'),
('termometro','Termômetro','Farmácia','pill','un','{}'),
('curativo','Curativo','Farmácia','pill','un','{}'),
('gaze','Gaze','Farmácia','pill','un','{}'),
('esparadrapo','Esparadrapo','Farmácia','pill','un','{}'),
('soro-fisiologico','Soro fisiológico','Farmácia','pill','un','{}'),
('repelente','Repelente','Farmácia','pill','un','{}'),
('protetor-labial','Protetor labial','Farmácia','pill','un','{}')
on conflict (id) do update set name=excluded.name, category=excluded.category, icon=excluded.icon, default_unit=excluded.default_unit, synonyms=excluded.synonyms;
