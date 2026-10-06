alter table public.rooms
  drop constraint if exists rooms_schema_version_check,
  add constraint rooms_schema_version_check
    check (schema_version in (1, 2, 3, 4, 5)),
  add constraint rooms_score_state_check
    check (
      schema_version < 5 or coalesce(
        jsonb_typeof(data -> 'scoreState') = 'object'
        and jsonb_typeof(data #> '{scoreState,matches}') = 'object'
        and jsonb_typeof(data #> '{scoreState,operations}') = 'object',
        false
      )
    );
