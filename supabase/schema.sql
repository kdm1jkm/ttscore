create table if not exists public.rooms (
  room_id uuid primary key,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  revision bigint not null default 1 check (revision >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.rooms
  add column if not exists schema_version smallint,
  add column if not exists name text,
  add column if not exists phase text,
  add column if not exists score_mode text,
  add column if not exists handicap_enabled boolean,
  add column if not exists schedule_kind text,
  add column if not exists ownership_mode text,
  add column if not exists owner_competition_id uuid,
  add column if not exists owner_competition_view_code text,
  add column if not exists owner_competition_name_snapshot text;

update public.rooms
set schema_version = coalesce(
      schema_version,
      (data ->> 'schemaVersion')::smallint
    ),
    name = coalesce(name, data #>> '{room,name}'),
    phase = coalesce(phase, data #>> '{room,phase}'),
    score_mode = coalesce(
      score_mode,
      case data #>> '{room,detailedScoreEnabled}'
        when 'true' then 'detailed'
        when 'false' then 'winner_only'
      end
    ),
    handicap_enabled = coalesce(
      handicap_enabled,
      case data #>> '{room,handicap,enabled}'
        when 'true' then true
        when 'false' then false
      end
    ),
    schedule_kind = coalesce(data ->> 'scheduleKind', 'round_robin'),
    ownership_mode = coalesce(data #>> '{ownership,ownershipMode}', 'standalone'),
    owner_competition_id = coalesce(
      owner_competition_id,
      nullif(data #>> '{ownership,ownerCompetitionId}', '')::uuid
    ),
    owner_competition_view_code = coalesce(
      owner_competition_view_code,
      nullif(data #>> '{ownership,ownerCompetitionViewCode}', '')
    ),
    owner_competition_name_snapshot = coalesce(
      owner_competition_name_snapshot,
      nullif(data #>> '{ownership,ownerCompetitionNameSnapshot}', '')
    )
where schema_version is null
   or name is null
   or phase is null
   or score_mode is null
   or handicap_enabled is null
   or schedule_kind is null
   or ownership_mode is null;

do $$
begin
  if exists (
    select 1
    from public.rooms
    where schema_version is null
       or name is null
       or phase is null
       or score_mode is null
       or handicap_enabled is null
       or schedule_kind is null
       or ownership_mode is null
  ) then
    raise exception 'rooms metadata backfill failed for a legacy document'
      using errcode = '23502';
  end if;
end;
$$;

alter table public.rooms
  alter column schema_version set not null,
  alter column name set not null,
  alter column phase set not null,
  alter column score_mode set not null,
  alter column handicap_enabled set not null,
  alter column schedule_kind set not null,
  alter column ownership_mode set not null;

alter table public.rooms
  drop constraint if exists rooms_schema_version_check,
  drop constraint if exists rooms_name_check,
  drop constraint if exists rooms_phase_check,
  drop constraint if exists rooms_score_mode_check,
  drop constraint if exists rooms_schedule_kind_check,
  drop constraint if exists rooms_ownership_check,
  drop constraint if exists rooms_owner_competition_view_code_check,
  drop constraint if exists rooms_owner_competition_name_snapshot_check;

alter table public.rooms
  add constraint rooms_schema_version_check
    check (schema_version in (1, 2, 3, 4)),
  add constraint rooms_name_check
    check (char_length(name) between 1 and 120),
  add constraint rooms_phase_check
    check (phase in ('setup', 'league', 'completed')),
  add constraint rooms_score_mode_check
    check (score_mode in ('detailed', 'winner_only')),
  add constraint rooms_schedule_kind_check
    check (schedule_kind in ('round_robin', 'single_elimination')),
  add constraint rooms_ownership_check
    check (
      (ownership_mode = 'standalone'
        and owner_competition_id is null
        and owner_competition_view_code is null
        and owner_competition_name_snapshot is null)
      or
      (ownership_mode = 'competition_owned'
        and owner_competition_id is not null
        and owner_competition_view_code is not null
        and owner_competition_name_snapshot is not null)
    ),
  add constraint rooms_owner_competition_view_code_check
    check (
      owner_competition_view_code is null
      or owner_competition_view_code ~ '^[A-Za-z0-9_-]{22}$'
    ),
  add constraint rooms_owner_competition_name_snapshot_check
    check (
      owner_competition_name_snapshot is null
      or char_length(owner_competition_name_snapshot) between 1 and 80
    );

create table if not exists public.room_access_codes (
  access_code text primary key check (access_code ~ '^[A-Za-z0-9_-]{22}$'),
  room_id uuid not null references public.rooms(room_id) on delete cascade,
  access_mode text not null check (access_mode in ('edit', 'view')),
  unique (room_id, access_mode)
);

create table if not exists public.rate_limit_buckets (
  bucket_key text primary key check (char_length(bucket_key) <= 200),
  request_count integer not null check (request_count > 0),
  reset_at timestamptz not null
);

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

alter table public.rooms
  drop constraint if exists rooms_owner_competition_id_fkey,
  add constraint rooms_owner_competition_id_fkey
    foreign key (owner_competition_id)
    references public.competitions(competition_id)
    on delete restrict;

alter table public.rooms enable row level security;
alter table public.room_access_codes enable row level security;
alter table public.rate_limit_buckets enable row level security;
alter table public.events enable row level security;
alter table public.event_access_codes enable row level security;
alter table public.competitions enable row level security;
alter table public.competition_access_codes enable row level security;
revoke all on public.rooms, public.room_access_codes, public.rate_limit_buckets from anon, authenticated;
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

create or replace function public.prevent_room_owner_change()
returns trigger
language plpgsql
set search_path = pg_catalog, pg_temp
as $$
begin
  if old.ownership_mode is distinct from new.ownership_mode
    or old.owner_competition_id is distinct from new.owner_competition_id
    or old.owner_competition_view_code is distinct from new.owner_competition_view_code
    or old.owner_competition_name_snapshot is distinct from new.owner_competition_name_snapshot then
    raise exception 'room ownership is immutable' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists rooms_owner_immutable on public.rooms;
create trigger rooms_owner_immutable
before update on public.rooms
for each row execute function public.prevent_room_owner_change();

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

drop function if exists public.replace_room_document(uuid, bigint, jsonb);
drop function if exists public.replace_room_document(
  uuid, text, bigint, jsonb, jsonb
);
drop function if exists public.replace_room_document(
  uuid, text, bigint, smallint, text, text, text, boolean, jsonb, jsonb
);
drop function if exists public.replace_room_document(
  uuid, text, bigint, smallint, text, text, text, boolean, text, text, uuid, text, text, jsonb, jsonb
);

create or replace function public.replace_room_document(
  p_room_id uuid,
  p_room_code text,
  p_expected_revision bigint,
  p_schema_version smallint,
  p_name text,
  p_phase text,
  p_score_mode text,
  p_handicap_enabled boolean,
  p_schedule_kind text,
  p_ownership_mode text,
  p_owner_competition_id uuid,
  p_owner_competition_view_code text,
  p_owner_competition_name_snapshot text,
  p_data jsonb,
  p_change jsonb
)
returns setof public.rooms
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  expected_room_code text;
  message_id uuid;
  room_topic text;
  updated_room public.rooms%rowtype;
begin
  expected_room_code := p_room_id::text;
  if p_room_code is distinct from expected_room_code then
    raise exception 'room code does not match room id' using errcode = '22023';
  end if;
  if jsonb_typeof(p_change) is distinct from 'object' then
    raise exception 'room change must be a JSON object' using errcode = '22023';
  end if;

  update public.rooms
  set schema_version = p_schema_version,
      name = p_name,
      phase = p_phase,
      score_mode = p_score_mode,
      handicap_enabled = p_handicap_enabled,
      schedule_kind = p_schedule_kind,
      ownership_mode = p_ownership_mode,
      owner_competition_id = p_owner_competition_id,
      owner_competition_view_code = p_owner_competition_view_code,
      owner_competition_name_snapshot = p_owner_competition_name_snapshot,
      data = p_data,
      revision = revision + 1,
      updated_at = now()
  where room_id = p_room_id
    and revision = p_expected_revision
  returning * into updated_room;

  if not found then
    return;
  end if;

  message_id := gen_random_uuid();
  room_topic := 'room:' || p_room_code;
  perform set_config('realtime.topic', room_topic, true);
  insert into realtime.messages (
    id,
    payload,
    event,
    topic,
    private,
    extension
  ) values (
    message_id,
    jsonb_build_object(
      'id', message_id,
      'roomCode', p_room_code,
      'revision', updated_room.revision,
      'change', p_change
    ),
    'room:changed',
    room_topic,
    true,
    'broadcast'
  );

  return next updated_room;
end;
$$;

revoke all on function public.replace_room_document(
  uuid, text, bigint, smallint, text, text, text, boolean, text, text, uuid, text, text, jsonb, jsonb
)
from public, anon, authenticated;

drop function if exists public.create_room_with_access_codes(
  uuid, jsonb, text, text
);
drop function if exists public.create_room_with_access_codes(
  uuid, smallint, text, text, text, boolean, jsonb, text, text
);
drop function if exists public.create_room_with_access_codes(
  uuid, smallint, text, text, text, boolean, text, text, uuid, text, text, jsonb, text, text
);

create or replace function public.create_room_with_access_codes(
  p_room_id uuid,
  p_schema_version smallint,
  p_name text,
  p_phase text,
  p_score_mode text,
  p_handicap_enabled boolean,
  p_schedule_kind text,
  p_ownership_mode text,
  p_owner_competition_id uuid,
  p_owner_competition_view_code text,
  p_owner_competition_name_snapshot text,
  p_data jsonb,
  p_edit_code text,
  p_view_code text
)
returns setof public.rooms
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
begin
  if p_edit_code = p_view_code then
    raise exception 'Editor and viewer codes must differ.';
  end if;

  insert into public.rooms (
    room_id,
    schema_version,
    name,
    phase,
    score_mode,
    handicap_enabled,
    schedule_kind,
    ownership_mode,
    owner_competition_id,
    owner_competition_view_code,
    owner_competition_name_snapshot,
    data
  ) values (
    p_room_id,
    p_schema_version,
    p_name,
    p_phase,
    p_score_mode,
    p_handicap_enabled,
    p_schedule_kind,
    p_ownership_mode,
    p_owner_competition_id,
    p_owner_competition_view_code,
    p_owner_competition_name_snapshot,
    p_data
  );

  insert into public.room_access_codes (access_code, room_id, access_mode)
  values
    (p_edit_code, p_room_id, 'edit'),
    (p_view_code, p_room_id, 'view');

  return query
  select * from public.rooms where room_id = p_room_id;
end;
$$;

revoke all on function public.create_room_with_access_codes(
  uuid, smallint, text, text, text, boolean, text, text, uuid, text, text, jsonb, text, text
)
from public, anon, authenticated;

create or replace function public.consume_rate_limit(
  p_bucket_key text,
  p_max integer,
  p_window_ms integer
)
returns boolean
language plpgsql
set search_path = public
as $$
declare
  current_bucket rate_limit_buckets%rowtype;
begin
  if p_max < 1 or p_window_ms < 1 then return false; end if;
  delete from rate_limit_buckets where reset_at <= now() - interval '1 minute';
  insert into rate_limit_buckets (bucket_key, request_count, reset_at)
  values (p_bucket_key, 1, now() + p_window_ms * interval '1 millisecond')
  on conflict (bucket_key) do update set
    request_count = case
      when rate_limit_buckets.reset_at <= now() then 1
      else rate_limit_buckets.request_count + 1
    end,
    reset_at = case
      when rate_limit_buckets.reset_at <= now() then excluded.reset_at
      else rate_limit_buckets.reset_at
    end
  returning * into current_bucket;
  return current_bucket.request_count <= p_max;
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer)
from public, anon, authenticated;
grant execute on function public.replace_room_document(
  uuid, text, bigint, smallint, text, text, text, boolean, text, text, uuid, text, text, jsonb, jsonb
)
to service_role;
grant execute on function public.create_room_with_access_codes(
  uuid, smallint, text, text, text, boolean, text, text, uuid, text, text, jsonb, text, text
)
to service_role;
grant execute on function public.consume_rate_limit(text, integer, integer)
to service_role;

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

create or replace function public.create_competition_runtime_rooms(
  p_competition_id uuid,
  p_competition_code text,
  p_expected_revision bigint,
  p_data jsonb,
  p_rooms jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  current_competition public.competitions%rowtype;
  updated_competition public.competitions%rowtype;
  room_input jsonb;
  inserted_room public.rooms%rowtype;
  room_rows jsonb := '[]'::jsonb;
  node_keys text[] := '{}'::text[];
  node_key text;
begin
  select c.* into current_competition
  from public.competitions c
  join public.competition_access_codes code
    on code.competition_id = c.competition_id
   and code.access_code = p_competition_code
   and code.access_mode = 'edit'
  where c.competition_id = p_competition_id
  for update;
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

  if current_competition.revision <> p_expected_revision then
    return null;
  end if;
  if jsonb_typeof(p_rooms) <> 'array' or jsonb_array_length(p_rooms) > 64 then
    raise exception 'too many competition rooms' using errcode = '22023';
  end if;

  for room_input in select value from jsonb_array_elements(p_rooms) loop
    node_key := room_input->>'nodeKey';
    if node_key is null or node_key = any(node_keys) then
      raise exception 'competition room node key is invalid' using errcode = '22023';
    end if;
    node_keys := array_append(node_keys, node_key);
    if room_input->>'ownershipMode' <> 'competition_owned'
      or room_input->>'ownerCompetitionId' <> p_competition_id::text then
      raise exception 'competition room ownership is invalid' using errcode = '42501';
    end if;

    insert into public.rooms (
      room_id, schema_version, name, phase, score_mode, handicap_enabled,
      schedule_kind, ownership_mode, owner_competition_id,
      owner_competition_view_code, owner_competition_name_snapshot, data
    ) values (
      (room_input->>'roomId')::uuid,
      (room_input->>'schemaVersion')::smallint,
      room_input->>'name',
      room_input->>'phase',
      room_input->>'scoreMode',
      (room_input->>'handicapEnabled')::boolean,
      room_input->>'scheduleKind',
      room_input->>'ownershipMode',
      (room_input->>'ownerCompetitionId')::uuid,
      room_input->>'ownerCompetitionViewCode',
      room_input->>'ownerCompetitionNameSnapshot',
      room_input->'data'
    ) returning * into inserted_room;

    insert into public.room_access_codes (access_code, room_id, access_mode)
    values
      (room_input->>'editCode', inserted_room.room_id, 'edit'),
      (room_input->>'viewCode', inserted_room.room_id, 'view');
    room_rows := room_rows || jsonb_build_array(to_jsonb(inserted_room));
  end loop;

  update public.competitions
  set data = p_data,
      revision = revision + 1,
      updated_at = now()
  where competition_id = p_competition_id
  returning * into updated_competition;

  perform set_config('realtime.topic', 'competition:' || p_competition_code, true);
  insert into realtime.messages (id, payload, event, topic, private, extension)
  values (
    gen_random_uuid(),
    jsonb_build_object(
      'competitionCode', p_competition_code,
      'revision', updated_competition.revision,
      'change', jsonb_build_object(
        'kind', 'competition.runtime-advanced',
        'status', p_data->'runtime'->>'status',
        'nodeKeys', to_jsonb(node_keys)
      )
    ),
    'competition:changed',
    'competition:' || p_competition_code,
    true,
    'broadcast'
  );
  return jsonb_build_object(
    'competition', to_jsonb(updated_competition),
    'rooms', room_rows
  );
end;
$$;

create or replace function public.publish_event_competition_summary(
  p_competition_id uuid,
  p_competition_revision bigint,
  p_data jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  event_view_code text;
  event_link jsonb;
  structure_kind text;
  phase text;
  room_counts jsonb;
  summary jsonb;
begin
  select link.value, code.access_code
  into event_link, event_view_code
  from public.events event_row
  cross join jsonb_array_elements(coalesce(event_row.data->'competitions', '[]'::jsonb)) link
  join public.event_access_codes code
    on code.event_id = event_row.event_id
   and code.access_mode = 'view'
  where link->>'competitionId' = p_competition_id::text
  limit 1;
  if not found then
    return;
  end if;

  select case
    when count(*) = 1 and min(node->>'kind') = 'round_robin' then 'round_robin'
    when count(*) = 1 and min(node->>'kind') = 'single_elimination' then 'single_elimination'
    else 'mixed'
  end
  into structure_kind
  from jsonb_array_elements(
    case
      when p_data->>'status' = 'compiled'
        then coalesce(p_data->'ir'->'nodes', '[]'::jsonb)
      else jsonb_build_array(p_data->'dsl'->'root')
    end
  ) node;

  phase := case
    when p_data->>'status' = 'draft' then 'draft'
    when p_data->'runtime'->>'status' = 'running' then 'running'
    when p_data->'runtime'->>'status' = 'completed' then 'completed'
    else 'compiled'
  end;

  select jsonb_build_object(
    'total', count(*)::integer,
    'setup', count(*) filter (where rooms.phase = 'setup')::integer,
    'active', count(*) filter (where rooms.phase = 'league')::integer,
    'completed', count(*) filter (where rooms.phase = 'completed')::integer
  )
  into room_counts
  from public.rooms
  where rooms.ownership_mode = 'competition_owned'
    and rooms.owner_competition_id = p_competition_id;

  summary := jsonb_build_object(
    'competitionId', p_competition_id,
    'competitionViewCode', event_link->>'competitionViewCode',
    'competitionNameSnapshot', event_link->>'competitionNameSnapshot',
    'order', (event_link->>'order')::integer,
    'competitionRevision', p_competition_revision,
    'structureKind', structure_kind,
    'phase', phase,
    'roomCounts', room_counts,
    'attention', case
      when phase = 'completed' then 'none'
      when phase = 'running' and (room_counts->>'total')::integer > 0 then 'waiting_for_results'
      else 'needs_setup'
    end
  );

  perform set_config('realtime.topic', 'event:' || event_view_code, true);
  insert into realtime.messages (id, payload, event, topic, private, extension)
  values (
    gen_random_uuid(),
    jsonb_build_object(
      'eventCode', event_view_code,
      'competitionId', p_competition_id,
      'competitionRevision', p_competition_revision,
      'change', jsonb_build_object(
        'kind', 'event.competition-summary-updated',
        'competitionId', p_competition_id,
        'competitionRevision', p_competition_revision,
        'summary', summary
      )
    ),
    'event:competition-summary-updated',
    'event:' || event_view_code,
    true,
    'broadcast'
  );
end;
$$;

create or replace function public.broadcast_competition_summary_after_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  perform public.publish_event_competition_summary(
    new.competition_id,
    new.revision,
    new.data
  );
  return new;
end;
$$;

drop trigger if exists competitions_summary_broadcast on public.competitions;
create trigger competitions_summary_broadcast
after update on public.competitions
for each row execute function public.broadcast_competition_summary_after_change();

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
revoke all on function public.create_competition_runtime_rooms(uuid, text, bigint, jsonb, jsonb)
from public, anon, authenticated;
revoke all on function public.publish_event_competition_summary(uuid, bigint, jsonb)
from public, anon, authenticated;
revoke all on function public.broadcast_competition_summary_after_change()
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
grant execute on function public.create_competition_runtime_rooms(uuid, text, bigint, jsonb, jsonb)
to service_role;
grant execute on function public.publish_event_competition_summary(uuid, bigint, jsonb)
to service_role;
grant execute on function public.broadcast_competition_summary_after_change()
to service_role;
