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

revoke all on function public.publish_event_competition_summary(uuid, bigint, jsonb)
from public, anon, authenticated;
revoke all on function public.broadcast_competition_summary_after_change()
from public, anon, authenticated;
grant execute on function public.publish_event_competition_summary(uuid, bigint, jsonb)
to service_role;
grant execute on function public.broadcast_competition_summary_after_change()
to service_role;
