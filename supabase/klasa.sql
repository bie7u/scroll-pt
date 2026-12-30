-- Scroll PT: tryb korepetytora (grupy, zdania od nauczyciela, zaproszenia).
-- Uruchom raz w Supabase: SQL Editor → New query → wklej → Run. Wymaga wcześniejszego schema.sql.
-- Bezpieczny do ponownego uruchomienia (create if not exists / create or replace / drop policy if exists).
--
-- Kto jest nauczycielem: tylko osoby z tabeli teachers. Dopisujesz je ręcznie w SQL Editor:
--   insert into public.teachers (user_id) select id from auth.users where email = 'nauczyciel@example.com';

create table if not exists public.teachers (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.groups (
  id         uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 60),
  code       text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),   -- kod do linku zaproszenia
  accent     text not null default 'en-GB' check (accent in ('en-GB', 'en-US')),
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id  uuid not null references public.groups(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  nick      text check (char_length(nick) <= 40),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

-- Zdanie od nauczyciela. student_id = null: dla całej grupy; inaczej tylko dla tego ucznia.
create table if not exists public.group_items (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups(id) on delete cascade,
  student_id  uuid references auth.users(id) on delete cascade,
  text        text not null check (char_length(text) between 1 and 300),
  keyword     text check (char_length(keyword) <= 80),
  translation text not null check (char_length(translation) between 1 and 300),
  audio_url   text,                                  -- nagranie lektora (Edge Function "tts"); puste = głos telefonu
  photo       jsonb check (photo is null or (jsonb_typeof(photo) = 'object' and length(photo::text) < 2000)),
                                                     -- zdjęcie w tle: {src, by, lic, url} z Wikimedia Commons; puste = zdjęcie z puli
  created_at  timestamptz not null default now()
);
-- dla bazy, w której tabela powstała przed dodaniem zdjęć
alter table public.group_items add column if not exists photo jsonb
  check (photo is null or (jsonb_typeof(photo) = 'object' and length(photo::text) < 2000));

-- Autor zdania wziętego z Tatoeby (CC BY 2.0): {by, id}; puste = zdanie nauczyciela.
alter table public.group_items add column if not exists source jsonb
  check (source is null or (jsonb_typeof(source) = 'object' and length(source::text) < 300));

-- Język ojczysty: grupy (domyślny dla nowych uczniów) i ucznia (puste = taki jak grupy). Kod ISO, np. 'it'.
alter table public.groups        add column if not exists native_lang text not null default 'pl' check (native_lang ~ '^[a-z]{2}$');
alter table public.group_members add column if not exists native_lang text check (native_lang ~ '^[a-z]{2}$');
-- Tłumaczenia zdania na języki uczniów: {"it": "...", "pl": "..."}. Uzupełnia je panel nauczyciela (tłumacz w Chrome).
-- Stara kolumna translation zostaje dla starszej wersji appki (tłumaczenie na język grupy, może być puste).
alter table public.group_items   add column if not exists translations jsonb not null default '{}'
  check (jsonb_typeof(translations) = 'object' and length(translations::text) < 20000);
alter table public.group_items   alter column translation drop not null;
update public.group_items i set translations = jsonb_build_object(g.native_lang, i.translation)
  from public.groups g where g.id = i.group_id and i.translations = '{}' and i.translation is not null;

create index if not exists group_items_group on public.group_items (group_id, created_at);

-- Funkcje pomocnicze. security definer: sprawdzają przynależność bez zapętlania reguł RLS.
create or replace function public.is_teacher() returns boolean
  language sql stable security definer set search_path = public as
$$ select exists (select 1 from teachers where user_id = auth.uid()) $$;

create or replace function public.teaches_group(gid uuid) returns boolean
  language sql stable security definer set search_path = public as
$$ select exists (select 1 from groups where id = gid and teacher_id = auth.uid()) $$;

create or replace function public.in_group(gid uuid) returns boolean
  language sql stable security definer set search_path = public as
$$ select exists (select 1 from group_members where group_id = gid and user_id = auth.uid()) $$;

create or replace function public.teaches_user(uid uuid) returns boolean
  language sql stable security definer set search_path = public as
$$ select exists (select 1 from group_members m join groups g on g.id = m.group_id
                  where m.user_id = uid and g.teacher_id = auth.uid()) $$;

-- Dołączenie do grupy kodem z linku zaproszenia (uczeń musi być zalogowany).
drop function if exists public.join_group(text, text);          -- wersja bez języka ucznia
create or replace function public.join_group(p_code text, p_nick text default null, p_lang text default null)
  returns table (id uuid, name text, accent text)
  language plpgsql security definer set search_path = public as
$$
declare g groups%rowtype;
begin
  if auth.uid() is null then raise exception 'not logged in'; end if;
  select * into g from groups where code = upper(trim(p_code));
  if not found then raise exception 'group not found'; end if;
  insert into group_members (group_id, user_id, nick, native_lang) values (g.id, auth.uid(), left(p_nick, 40), p_lang)
    on conflict (group_id, user_id) do update set nick = coalesce(excluded.nick, group_members.nick),
                                                  native_lang = coalesce(excluded.native_lang, group_members.native_lang);
  return query select g.id, g.name, g.accent;
end
$$;

revoke all on function public.join_group(text, text, text) from public, anon;
grant execute on function public.join_group(text, text, text) to authenticated;
grant execute on function public.is_teacher(), public.teaches_group(uuid), public.in_group(uuid), public.teaches_user(uuid) to authenticated;

grant select on public.teachers to authenticated;
grant select, insert, update, delete on public.groups to authenticated;
grant select, delete on public.group_members to authenticated;
grant update (native_lang) on public.group_members to authenticated;   -- nauczyciel poprawia język ucznia
grant select, insert, update, delete on public.group_items to authenticated;

alter table public.teachers      enable row level security;
alter table public.groups        enable row level security;
alter table public.group_members enable row level security;
alter table public.group_items   enable row level security;

-- teachers: każdy widzi tylko, czy sam jest nauczycielem
drop policy if exists "teachers: własny" on public.teachers;
create policy "teachers: własny" on public.teachers for select using (user_id = auth.uid());

-- groups: nauczyciel zarządza swoimi; uczeń widzi grupy, do których należy
drop policy if exists "groups: odczyt" on public.groups;
create policy "groups: odczyt" on public.groups for select using (teacher_id = auth.uid() or public.in_group(id));
drop policy if exists "groups: dodanie" on public.groups;
create policy "groups: dodanie" on public.groups for insert with check (teacher_id = auth.uid() and public.is_teacher());
drop policy if exists "groups: zmiana" on public.groups;
create policy "groups: zmiana" on public.groups for update using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());
drop policy if exists "groups: usunięcie" on public.groups;
create policy "groups: usunięcie" on public.groups for delete using (teacher_id = auth.uid());

-- group_members: uczeń widzi swoje członkostwa, nauczyciel swoich uczniów; dopisanie tylko przez join_group
drop policy if exists "members: odczyt" on public.group_members;
create policy "members: odczyt" on public.group_members for select using (user_id = auth.uid() or public.teaches_group(group_id));
drop policy if exists "members: usunięcie" on public.group_members;
create policy "members: usunięcie" on public.group_members for delete using (user_id = auth.uid() or public.teaches_group(group_id));

drop policy if exists "members: język" on public.group_members;
create policy "members: język" on public.group_members for update using (public.teaches_group(group_id)) with check (public.teaches_group(group_id));

-- group_items: nauczyciel grupy wszystko; uczeń czyta zdania grupy i te przypisane do niego
drop policy if exists "items: odczyt" on public.group_items;
create policy "items: odczyt" on public.group_items for select using (
  public.teaches_group(group_id) or (public.in_group(group_id) and (student_id is null or student_id = auth.uid())));
drop policy if exists "items: dodanie" on public.group_items;
create policy "items: dodanie" on public.group_items for insert with check (
  public.teaches_group(group_id) and (student_id is null or exists (
    select 1 from public.group_members m where m.group_id = group_items.group_id and m.user_id = group_items.student_id)));
drop policy if exists "items: zmiana" on public.group_items;
create policy "items: zmiana" on public.group_items for update using (public.teaches_group(group_id)) with check (public.teaches_group(group_id));
drop policy if exists "items: usunięcie" on public.group_items;
create policy "items: usunięcie" on public.group_items for delete using (public.teaches_group(group_id));

-- progress: nauczyciel może czytać postęp swoich uczniów (tylko odczyt)
drop policy if exists "progress: odczyt przez nauczyciela" on public.progress;
create policy "progress: odczyt przez nauczyciela" on public.progress for select using (public.teaches_user(user_id));

-- Nagrania lektora: publiczny kubełek (pliki zapisuje tylko Edge Function "tts" kluczem serwisowym)
insert into storage.buckets (id, name, public) values ('tts', 'tts', true) on conflict (id) do nothing;

notify pgrst, 'reload schema';
