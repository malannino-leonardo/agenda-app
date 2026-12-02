-- F5: the per-minute insert limit counts rows by created_at, which a client could back-date.
-- Force the server clock before counting. Applies to tasks, clients, projects and calendars.
create or replace function public.guard_user_insert()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
    v_per_minute integer;
    v_total integer;
    v_recent integer;
    v_count integer;
begin
    -- Only throttle end users; migrations / service role (no JWT subject) are exempt
    if auth.uid() is null then return new; end if;

    new.created_at := now();

    v_per_minute := tg_argv[0]::integer;
    v_total := tg_argv[1]::integer;

    execute format(
        'select count(*) from public.%I where user_id = $1 and created_at > now() - interval ''1 minute''',
        tg_table_name
    ) into v_recent using new.user_id;
    if v_recent >= v_per_minute then raise exception 'rate_limited'; end if;

    execute format('select count(*) from public.%I where user_id = $1', tg_table_name)
        into v_count using new.user_id;
    if v_count >= v_total then raise exception 'quota_exceeded'; end if;

    return new;
end;
$$;

revoke execute on function public.guard_user_insert() from public, anon, authenticated;
