-- Reports and Contact us messages store the page they came from. Students
-- can insert these rows themselves, and staff open the path from the admin
-- pages, so it must be an in-app path ("/..."), never another site
-- ("https://…", "//…", "/\…"). The app checks it again with safeNextPath().
--
-- NOT VALID: applies to every new or changed row; existing rows are left as
-- they are (run `alter table … validate constraint …` once they all pass).

alter table public.reports
  add constraint reports_page_path_in_app check (page_path ~ '^/([^/\\]|$)') not valid;

alter table public.feedback_messages
  add constraint feedback_page_path_in_app check (page_path is null or page_path ~ '^/([^/\\]|$)') not valid;
