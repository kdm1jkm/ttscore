drop policy "authenticated users receive room broadcasts"
on realtime.messages;
create policy "authenticated users receive room broadcasts"
on realtime.messages for select to authenticated
using (
  realtime.topic() like 'room:%'
  and realtime.messages.extension = 'broadcast'
);

drop function public.replace_room_document(uuid, bigint, jsonb);

create function public.replace_room_document(
  p_room_id uuid,
  p_room_code text,
  p_expected_revision bigint,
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

  update public.rooms
  set data = p_data,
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
  uuid, text, bigint, jsonb, jsonb
)
from public, anon, authenticated;
grant execute on function public.replace_room_document(
  uuid, text, bigint, jsonb, jsonb
)
to service_role;
