alter table public.rooms
  add column if not exists schedule_kind text,
  add column if not exists ownership_mode text,
  add column if not exists owner_competition_id uuid,
  add column if not exists owner_competition_view_code text,
  add column if not exists owner_competition_name_snapshot text;

update public.rooms
set schedule_kind = coalesce(schedule_kind, data ->> 'scheduleKind', 'round_robin'),
    ownership_mode = coalesce(ownership_mode, data #>> '{ownership,ownershipMode}', 'standalone'),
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
    );

alter table public.rooms
  alter column schedule_kind set not null,
  alter column ownership_mode set not null,
  drop constraint if exists rooms_schema_version_check,
  drop constraint if exists rooms_ownership_check,
  add constraint rooms_schema_version_check
    check (schema_version in (1, 2, 3, 4)),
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

alter table public.rooms
  add constraint rooms_owner_competition_id_fkey
    foreign key (owner_competition_id)
    references public.competitions(competition_id)
    on delete restrict;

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
    id, payload, event, topic, private, extension
  ) values (
    message_id,
    jsonb_build_object(
      'id', message_id,
      'roomCode', p_room_code,
      'revision', updated_room.revision,
      'change', p_change
    ),
    'room:changed', room_topic, true, 'broadcast'
  );
  return next updated_room;
end;
$$;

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
    room_id, schema_version, name, phase, score_mode, handicap_enabled,
    schedule_kind, ownership_mode, owner_competition_id,
    owner_competition_view_code, owner_competition_name_snapshot, data
  ) values (
    p_room_id, p_schema_version, p_name, p_phase, p_score_mode, p_handicap_enabled,
    p_schedule_kind, p_ownership_mode, p_owner_competition_id,
    p_owner_competition_view_code, p_owner_competition_name_snapshot, p_data
  );
  insert into public.room_access_codes (access_code, room_id, access_mode)
  values
    (p_edit_code, p_room_id, 'edit'),
    (p_view_code, p_room_id, 'view');
  return query select * from public.rooms where room_id = p_room_id;
end;
$$;

revoke all on function public.replace_room_document(
  uuid, text, bigint, smallint, text, text, text, boolean, text, text, uuid, text, text, jsonb, jsonb
) from public, anon, authenticated;
revoke all on function public.create_room_with_access_codes(
  uuid, smallint, text, text, text, boolean, text, text, uuid, text, text, jsonb, text, text
) from public, anon, authenticated;
grant execute on function public.replace_room_document(
  uuid, text, bigint, smallint, text, text, text, boolean, text, text, uuid, text, text, jsonb, jsonb
) to service_role;
grant execute on function public.create_room_with_access_codes(
  uuid, smallint, text, text, text, boolean, text, text, uuid, text, text, jsonb, text, text
) to service_role;
