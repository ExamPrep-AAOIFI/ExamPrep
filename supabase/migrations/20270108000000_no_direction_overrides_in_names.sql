-- Display names and team names may not contain the Unicode direction
-- overrides and isolates (U+202A–U+202E, U+2066–U+2069): they make a name
-- show reversed or disguise it in lists (friends, league, challenges). The
-- app removes them with cleanName() before saving; this is the backstop for
-- writes straight to the API. Arabic names are unaffected.
--
-- NOT VALID: checked for every new or changed row; existing rows are left
-- as they are.

alter table public.profiles
  add constraint profiles_display_name_no_bidi_overrides
  check (display_name is null or display_name !~ '[\u202A-\u202E\u2066-\u2069]') not valid;

alter table public.teams
  add constraint teams_name_no_bidi_overrides
  check (name !~ '[\u202A-\u202E\u2066-\u2069]') not valid;
