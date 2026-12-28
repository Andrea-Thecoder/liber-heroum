-- L'email sta solo in Supabase: il backend la legge dal token quando serve.
alter table app_user drop column email;
