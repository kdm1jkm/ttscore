create table if not exists public.events (
  event_id uuid primary key,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  revision bigint not null default 1 check (revision >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.event_access_codes (
  access_code text primary key check (access_code ~ '^[A-Za-z0-9_-]{22}$'),
  event_id uuid not null references public.events(event_id) on delete cascade,
  access_mode text not null check (access_mode in ('edit', 'view')),
  unique (event_id, access_mode)
);

create table if not exists public.competitions (
  competition_id uuid primary key,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  revision bigint not null default 1 check (revision >= 1),
  ownership_mode text not null check (
    ownership_mode in ('standalone', 'event_owned')
  ),
  owner_event_id uuid references public.events(event_id) on delete restrict,
  owner_event_view_code text check (
    owner_event_view_code is null
    or owner_event_view_code ~ '^[A-Za-z0-9_-]{22}$'
  ),
  owner_event_name_snapshot text check (
    owner_event_name_snapshot is null
    or char_length(owner_event_name_snapshot) between 1 and 80
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (ownership_mode = 'standalone'
      and owner_event_id is null
      and owner_event_view_code is null
      and owner_event_name_snapshot is null)
    or
    (ownership_mode = 'event_owned'
      and owner_event_id is not null
      and owner_event_view_code is not null
      and owner_event_name_snapshot is not null)
  )
);

create table if not exists public.competition_access_codes (
  access_code text primary key check (access_code ~ '^[A-Za-z0-9_-]{22}$'),
  competition_id uuid not null references public.competitions(competition_id) on delete cascade,
  access_mode text not null check (access_mode in ('edit', 'view')),
  unique (competition_id, access_mode)
);

alter table public.events enable row level security;
alter table public.event_access_codes enable row level security;
alter table public.competitions enable row level security;
alter table public.competition_access_codes enable row level security;
revoke all on public.events, public.event_access_codes,
  public.competitions, public.competition_access_codes from anon, authenticated;

create or replace function public.prevent_competition_owner_change()
returns trigger
language plpgsql
set search_path = pg_catalog, pg_temp
as $$
begin
  if old.ownership_mode is distinct from new.ownership_mode
    or old.owner_event_id is distinct from new.owner_event_id
    or old.owner_event_view_code is distinct from new.owner_event_view_code
    or old.owner_event_name_snapshot is distinct from new.owner_event_name_snapshot then
    raise exception 'competition ownership is immutable' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists competitions_owner_immutable on public.competitions;
create trigger competitions_owner_immutable
before update on public.competitions
for each row execute function public.prevent_competition_owner_change();

drop policy if exists "authenticated users receive room broadcasts"
on realtime.messages;
create policy "authenticated users receive room broadcasts"
on realtime.messages for select to authenticated
using (
  (
    realtime.topic() like 'room:%'
    or realtime.topic() like 'event:%'
    or realtime.topic() like 'competition:%'
  )
  and realtime.messages.extension = 'broadcast'
);

create or replace function public.create_event_with_access_codes(
  p_event_id uuid,
  p_data jsonb,
  p_edit_code text,
  p_view_code text
)
returns setof public.events
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if p_edit_code = p_view_code then
    raise exception 'Event editor and viewer codes must differ.' using errcode = '22023';
  end if;
  insert into public.events (event_id, data)
  values (p_event_id, p_data);
  insert into public.event_access_codes (access_code, event_id, access_mode)
  values
    (p_edit_code, p_event_id, 'edit'),
    (p_view_code, p_event_id, 'view');
  return query select * from public.events where event_id = p_event_id;
end;
$$;

create or replace function public.create_competition_with_access_codes(
  p_competition_id uuid,
  p_data jsonb,
  p_edit_code text,
  p_view_code text,
  p_ownership_mode text,
  p_owner_event_id uuid,
  p_owner_event_view_code text,
  p_owner_event_name_snapshot text
)
returns setof public.competitions
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if p_edit_code = p_view_code then
    raise exception 'Competition editor and viewer codes must differ.' using errcode = '22023';
  end if;
  insert into public.competitions (
    competition_id,
    data,
    ownership_mode,
    owner_event_id,
    owner_event_view_code,
    owner_event_name_snapshot
  ) values (
    p_competition_id,
    p_data,
    p_ownership_mode,
    p_owner_event_id,
    p_owner_event_view_code,
    p_owner_event_name_snapshot
  );
  insert into public.competition_access_codes (access_code, competition_id, access_mode)
  values
    (p_edit_code, p_competition_id, 'edit'),
    (p_view_code, p_competition_id, 'view');
  return query
  select * from public.competitions where competition_id = p_competition_id;
end;
$$;

create or replace function public.create_event_owned_competition(
  p_event_id uuid,
  p_event_edit_code text,
  p_expected_event_revision bigint,
  p_competition_id uuid,
  p_competition_data jsonb,
  p_competition_edit_code text,
  p_competition_view_code text,
  p_owner_event_view_code text,
  p_owner_event_name_snapshot text,
  p_competition_link jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  current_event public.events%rowtype;
  created_competition public.competitions%rowtype;
  updated_event public.events%rowtype;
  next_data jsonb;
begin
  select e.* into current_event
  from public.events e
  join public.event_access_codes code
    on code.event_id = e.event_id
   and code.access_code = p_event_edit_code
   and code.access_mode = 'edit'
  where e.event_id = p_event_id
  for update;

  if not found then
    raise exception 'event access is invalid' using errcode = '42501';
  end if;
  if current_event.revision <> p_expected_event_revision then
    return null;
  end if;
  if p_owner_event_view_code is null
    or not exists (
      select 1 from public.event_access_codes
      where event_id = p_event_id
        and access_code = p_owner_event_view_code
        and access_mode = 'view'
    ) then
    raise exception 'event view link is invalid' using errcode = '42501';
  end if;
  if p_competition_link->>'competitionId' is distinct from p_competition_id::text
    or p_competition_link->>'competitionViewCode' is distinct from p_competition_view_code
    or p_competition_link->>'competitionNameSnapshot' is distinct from p_competition_data->'competition'->>'name' then
    raise exception 'competition link metadata is invalid' using errcode = '22023';
  end if;

  insert into public.competitions (
    competition_id,
    data,
    ownership_mode,
    owner_event_id,
    owner_event_view_code,
    owner_event_name_snapshot
  ) values (
    p_competition_id,
    p_competition_data,
    'event_owned',
    p_event_id,
    p_owner_event_view_code,
    p_owner_event_name_snapshot
  ) returning * into created_competition;

  insert into public.competition_access_codes (access_code, competition_id, access_mode)
  values
    (p_competition_edit_code, p_competition_id, 'edit'),
    (p_competition_view_code, p_competition_id, 'view');

  next_data := jsonb_set(
    current_event.data,
    '{competitions}',
    coalesce(current_event.data->'competitions', '[]'::jsonb) || jsonb_build_array(p_competition_link),
    true
  );
  update public.events
  set data = next_data,
      revision = revision + 1,
      updated_at = now()
  where event_id = p_event_id
  returning * into updated_event;

  return jsonb_build_object(
    'event', to_jsonb(updated_event),
    'competition', to_jsonb(created_competition)
  );
end;
$$;

create or replace function public.replace_event_document(
  p_event_id uuid,
  p_event_code text,
  p_expected_revision bigint,
  p_data jsonb,
  p_change jsonb
)
returns setof public.events
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  current_event public.events%rowtype;
  updated_event public.events%rowtype;
  old_link jsonb;
begin
  select e.* into current_event
  from public.events e
  join public.event_access_codes code
    on code.event_id = e.event_id
   and code.access_code = p_event_code
   and code.access_mode = 'edit'
  where e.event_id = p_event_id;
  if not found then
    raise exception 'event access is invalid' using errcode = '42501';
  end if;

  for old_link in select value from jsonb_array_elements(coalesce(current_event.data->'competitions', '[]'::jsonb)) loop
    if not exists (
      select 1
      from jsonb_array_elements(coalesce(p_data->'competitions', '[]'::jsonb)) next_link
      where next_link->>'competitionId' = old_link->>'competitionId'
        and next_link->>'competitionViewCode' = old_link->>'competitionViewCode'
        and next_link->>'competitionNameSnapshot' = old_link->>'competitionNameSnapshot'
    ) then
      raise exception 'event competition membership is immutable' using errcode = '42501';
    end if;
  end loop;

  for old_link in select value from jsonb_array_elements(coalesce(p_data->'competitions', '[]'::jsonb)) loop
    if not exists (
      select 1
      from jsonb_array_elements(coalesce(current_event.data->'competitions', '[]'::jsonb)) previous_link
      where previous_link->>'competitionId' = old_link->>'competitionId'
        and previous_link->>'competitionViewCode' = old_link->>'competitionViewCode'
        and previous_link->>'competitionNameSnapshot' = old_link->>'competitionNameSnapshot'
    ) then
      raise exception 'event competition attachment is immutable' using errcode = '42501';
    end if;
  end loop;

  update public.events
  set data = p_data,
      revision = revision + 1,
      updated_at = now()
  where event_id = p_event_id
    and revision = p_expected_revision
  returning * into updated_event;
  if not found then return; end if;

  perform set_config('realtime.topic', 'event:' || p_event_code, true);
  insert into realtime.messages (id, payload, event, topic, private, extension)
  values (
    gen_random_uuid(),
    jsonb_build_object('eventCode', p_event_code, 'revision', updated_event.revision, 'change', p_change),
    'event:changed',
    'event:' || p_event_code,
    true,
    'broadcast'
  );
  return next updated_event;
end;
$$;

create or replace function public.replace_competition_document(
  p_competition_id uuid,
  p_competition_code text,
  p_expected_revision bigint,
  p_data jsonb,
  p_change jsonb
)
returns setof public.competitions
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  current_competition public.competitions%rowtype;
  updated_competition public.competitions%rowtype;
begin
  select c.* into current_competition
  from public.competitions c
  join public.competition_access_codes code
    on code.competition_id = c.competition_id
   and code.access_code = p_competition_code
   and code.access_mode = 'edit'
  where c.competition_id = p_competition_id;
  if not found then
    raise exception 'competition access is invalid' using errcode = '42501';
  end if;

  if current_competition.owner_event_id is not null
    and not exists (
      select 1
      from public.events e,
        jsonb_array_elements(coalesce(e.data->'competitions', '[]'::jsonb)) link
      where e.event_id = current_competition.owner_event_id
        and link->>'competitionId' = p_competition_id::text
        and link->>'competitionViewCode' = (
          select access_code
          from public.competition_access_codes
          where competition_id = p_competition_id
            and access_mode = 'view'
        )
    ) then
    raise exception 'competition parent membership is invalid' using errcode = '42501';
  end if;

  update public.competitions
  set data = p_data,
      revision = revision + 1,
      updated_at = now()
  where competition_id = p_competition_id
    and revision = p_expected_revision
  returning * into updated_competition;
  if not found then return; end if;

  perform set_config('realtime.topic', 'competition:' || p_competition_code, true);
  insert into realtime.messages (id, payload, event, topic, private, extension)
  values (
    gen_random_uuid(),
    jsonb_build_object('competitionCode', p_competition_code, 'revision', updated_competition.revision, 'change', p_change),
    'competition:changed',
    'competition:' || p_competition_code,
    true,
    'broadcast'
  );
  return next updated_competition;
end;
$$;

revoke all on function public.create_event_with_access_codes(uuid, jsonb, text, text)
from public, anon, authenticated;
revoke all on function public.create_competition_with_access_codes(uuid, jsonb, text, text, text, uuid, text, text)
from public, anon, authenticated;
revoke all on function public.create_event_owned_competition(uuid, text, bigint, uuid, jsonb, text, text, text, text, jsonb)
from public, anon, authenticated;
revoke all on function public.replace_event_document(uuid, text, bigint, jsonb, jsonb)
from public, anon, authenticated;
revoke all on function public.replace_competition_document(uuid, text, bigint, jsonb, jsonb)
from public, anon, authenticated;
grant execute on function public.create_event_with_access_codes(uuid, jsonb, text, text)
to service_role;
grant execute on function public.create_competition_with_access_codes(uuid, jsonb, text, text, text, uuid, text, text)
to service_role;
grant execute on function public.create_event_owned_competition(uuid, text, bigint, uuid, jsonb, text, text, text, text, jsonb)
to service_role;
grant execute on function public.replace_event_document(uuid, text, bigint, jsonb, jsonb)
to service_role;
grant execute on function public.replace_competition_document(uuid, text, bigint, jsonb, jsonb)
to service_role;
