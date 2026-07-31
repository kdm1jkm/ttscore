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

  for old_link in
    select value from jsonb_array_elements(coalesce(current_event.data->'competitions', '[]'::jsonb))
  loop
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

  for old_link in
    select value from jsonb_array_elements(coalesce(p_data->'competitions', '[]'::jsonb))
  loop
    if not exists (
      select 1
      from jsonb_array_elements(coalesce(current_event.data->'competitions', '[]'::jsonb)) previous_link
      where previous_link->>'competitionId' = old_link->>'competitionId'
        and previous_link->>'competitionViewCode' = old_link->>'competitionViewCode'
        and previous_link->>'competitionNameSnapshot' = old_link->>'competitionNameSnapshot'
    ) then
      raise exception 'event competition membership is immutable' using errcode = '42501';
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

  return jsonb_build_object(
    'competition', to_jsonb(updated_competition),
    'rooms', room_rows
  );
end;
$$;

drop trigger if exists competitions_summary_broadcast on public.competitions;
drop function if exists public.broadcast_competition_summary_after_change();
drop function if exists public.publish_event_competition_summary(uuid, bigint, jsonb);
