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
  p_data jsonb
)
returns setof public.rooms
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  expected_room_code text;
  updated_room public.rooms%rowtype;
begin
  expected_room_code := p_room_id::text;
  if p_room_code is distinct from expected_room_code then
    raise exception 'room code does not match room id' using errcode = '22023';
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

  return next updated_room;
end;
$$;

revoke all on function public.replace_room_document(
  uuid, text, bigint, smallint, text, text, text, boolean, text, text, uuid, text, text, jsonb
)
from public, anon, authenticated;
grant execute on function public.replace_room_document(
  uuid, text, bigint, smallint, text, text, text, boolean, text, text, uuid, text, text, jsonb
)
to service_role;
