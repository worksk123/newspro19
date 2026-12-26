-- Role helpers. They live outside the exposed API schema.
create function private.my_role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select r.role from public.user_roles r join public.profiles p on p.id = r.user_id
  where r.user_id = auth.uid() and p.status = 'active'
$$;
create function private.is_staff() returns boolean language sql stable security definer set search_path = '' as
$$ select private.my_role() is not null $$;
create function private.is_editor() returns boolean language sql stable security definer set search_path = '' as
$$ select coalesce(private.my_role() in ('super_admin', 'editor'), false) $$;
create function private.is_super() returns boolean language sql stable security definer set search_path = '' as
$$ select coalesce(private.my_role() = 'super_admin', false) $$;
create function private.is_active() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = auth.uid() and status = 'active') $$;
create function private.my_author_id() returns uuid language sql stable security definer set search_path = '' as
$$ select id from public.authors where user_id = auth.uid() $$;
create function private.has_role(p_user uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.user_roles where user_id = p_user) $$;
create function private.can_edit_article(p_article uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_editor() or exists (
    select 1 from public.articles a where a.id = p_article and private.is_staff()
      and a.status in ('draft', 'review', 'trash')
      and (a.created_by = auth.uid() or a.author_id = private.my_author_id()))
$$;
create function private.can_see_article(p_article uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_editor() or exists (
    select 1 from public.articles a where a.id = p_article and private.is_staff()
      and (a.created_by = auth.uid() or a.author_id = private.my_author_id()))
$$;
create function private.tz() returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select s.value->>'timezone' from public.website_settings s
    join pg_catalog.pg_timezone_names z on z.name = s.value->>'timezone' where s.key = 'general'), 'Asia/Kolkata')
$$;
create function private.today() returns date language sql stable security definer set search_path = '' as
$$ select (now() at time zone private.tz())::date $$;

grant usage on schema private to anon, authenticated;
revoke all on all functions in schema private from public;
grant execute on all functions in schema private to anon, authenticated, service_role;
revoke all on all tables in schema private from anon, authenticated;

create function private.log(p_action text, p_type text, p_id text, p_label text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_name text;
begin
  -- Repeated saves of one item are kept as a single line per half hour.
  if p_action like '%.updated' then
    update public.activity_logs set created_at = now(), label = p_label
    where id = (select id from public.activity_logs where action = p_action and entity_id = p_id
      and actor_id is not distinct from v_uid and created_at > now() - interval '30 minutes' order by id desc limit 1);
    if found then return; end if;
  end if;
  select coalesce(nullif(full_name, ''), email) into v_name from public.profiles where id = v_uid;
  insert into public.activity_logs (actor_id, actor_name, action, entity_type, entity_id, label)
  values (case when v_name is null then null else v_uid end, coalesce(v_name, 'System'), p_action, p_type, p_id, left(p_label, 300));
end $$;

create function private.notify(p_user uuid, p_title text, p_body text, p_link text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, title, body, link)
  select p_user, p_title, left(p_body, 300), p_link where p_user is not null and p_user is distinct from auth.uid()
$$;
revoke all on function private.log(text, text, text, text), private.notify(uuid, text, text, text) from public, anon, authenticated;

-- Accounts ------------------------------------------------------------------
create function private.on_auth_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.profiles (id, email, full_name)
    values (new.id, coalesce(new.email, ''), left(trim(coalesce(new.raw_user_meta_data->>'full_name', '')), 120))
    on conflict (id) do nothing;
  else
    update public.profiles set email = coalesce(new.email, '') where id = new.id;
  end if;
  return new;
end $$;
create trigger newspro_user_created after insert on auth.users for each row execute function private.on_auth_user();
create trigger newspro_user_email after update of email on auth.users for each row execute function private.on_auth_user();

create function private.touch() returns trigger language plpgsql set search_path = '' as
$$ begin new.updated_at := now(); return new; end $$;
create trigger touch before update on public.profiles for each row execute function private.touch();
create trigger touch before update on public.categories for each row execute function private.touch();
create trigger touch before update on public.authors for each row execute function private.touch();
create trigger touch before update on public.pages for each row execute function private.touch();

create function private.check_category() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.parent_id is not null then
    if exists (select 1 from public.categories where id = new.parent_id and parent_id is not null) then
      raise exception 'A subcategory cannot contain another subcategory' using errcode = '23514';
    end if;
    if exists (select 1 from public.categories where parent_id = new.id) then
      raise exception 'Move this category''s subcategories first' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
create trigger check_parent before insert or update of parent_id on public.categories for each row execute function private.check_category();

-- Articles --------------------------------------------------------------------
create function private.article_before() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_role public.app_role := private.my_role(); v_base text; v_n int := 1; v_words int;
begin
  if tg_op = 'UPDATE' and new.view_count is distinct from old.view_count then return new; end if;

  if auth.uid() is not null then
    if tg_op = 'INSERT' then new.created_by := auth.uid(); else new.created_by := old.created_by; end if;
    new.updated_by := auth.uid();
    if v_role = 'author' then
      if new.status not in ('draft', 'review', 'trash') then
        raise exception 'Authors submit articles for review; an editor publishes them' using errcode = '42501';
      end if;
      if tg_op = 'INSERT' then
        new.author_id := private.my_author_id();
        new.is_featured := false; new.is_breaking := false; new.is_editors_pick := false;
      else
        new.author_id := old.author_id; new.is_featured := old.is_featured;
        new.is_breaking := old.is_breaking; new.is_editors_pick := old.is_editors_pick;
      end if;
    end if;
  end if;

  if new.status = 'published' and new.published_at is null then new.published_at := now(); end if;
  if new.status = 'scheduled' and new.published_at is null then
    raise exception 'Choose a date and time to schedule this article' using errcode = '23514';
  end if;
  if new.status in ('published', 'scheduled') then
    if trim(new.title) = '' then raise exception 'Add a headline before publishing' using errcode = '23514'; end if;
    new.status := case when new.published_at > now() then 'scheduled' else 'published' end::public.article_status;
  end if;

  if new.subcategory_id is not null and not exists
    (select 1 from public.categories where id = new.subcategory_id and parent_id = new.category_id) then
    new.subcategory_id := null;
  end if;

  if tg_op = 'INSERT' or new.slug is distinct from old.slug then
    v_base := new.slug;
    while exists (select 1 from public.articles where slug = new.slug and id <> new.id) loop
      v_n := v_n + 1; new.slug := v_base || '-' || v_n;
    end loop;
  end if;

  if tg_op = 'INSERT' or new.content is distinct from old.content or new.title is distinct from old.title
     or new.subtitle is distinct from old.subtitle or new.excerpt is distinct from old.excerpt then
    select coalesce(string_agg(t #>> '{}', ' '), '') into new.content_text
      from jsonb_path_query(new.content, 'strict $.**.text ? (@.type() == "string")') t;
    v_words := coalesce(array_length(regexp_split_to_array(trim(new.content_text), '\s+'), 1), 0);
    new.reading_minutes := greatest(1, ceil(v_words / 220.0)::int);
    new.search_vector := setweight(to_tsvector('simple', new.title), 'A')
      || setweight(to_tsvector('simple', new.subtitle || ' ' || new.excerpt), 'B')
      || setweight(to_tsvector('simple', left(new.content_text, 200000)), 'C');
  end if;

  if tg_op = 'UPDATE' then new.version := old.version + 1; new.updated_at := now(); end if;
  return new;
end $$;
create trigger article_before before insert or update on public.articles for each row execute function private.article_before();

create function private.article_after() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_link text; v_last timestamptz; r record;
begin
  if tg_op = 'DELETE' then
    perform private.log('article.deleted', 'article', old.id::text, old.title);
    return old;
  end if;
  if tg_op = 'UPDATE' and new.view_count is distinct from old.view_count then return new; end if;
  v_link := '/admin/articles/' || new.id;

  if tg_op = 'INSERT' then
    perform private.log('article.created', 'article', new.id::text, new.title);
  elsif new.status is distinct from old.status then
    perform private.log('article.' || case
      when new.status = 'published' then 'published' when new.status = 'scheduled' then 'scheduled'
      when new.status = 'review' then 'submitted' when new.status = 'trash' then 'trashed'
      when old.status = 'trash' then 'restored' when old.status in ('published', 'scheduled') then 'unpublished'
      else 'moved to draft' end, 'article', new.id::text, new.title);
  else
    perform private.log('article.updated', 'article', new.id::text, new.title);
  end if;

  if tg_op = 'UPDATE' and new.slug is distinct from old.slug and old.published_at is not null then
    delete from public.article_redirects where old_slug = new.slug;
    insert into public.article_redirects (old_slug, article_id) values (old.slug, new.id)
    on conflict (old_slug) do update set article_id = excluded.article_id;
  end if;

  if new.status = 'review' and (tg_op = 'INSERT' or old.status <> 'review') then
    for r in select user_id from public.user_roles where role in ('editor', 'super_admin') loop
      perform private.notify(r.user_id, 'Article waiting for review', new.title, v_link);
    end loop;
  end if;
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    perform private.notify(new.created_by, 'Your article is published', new.title, v_link);
  end if;

  select max(created_at) into v_last from public.article_revisions where article_id = new.id;
  if tg_op = 'INSERT' or ((new.title, new.subtitle, new.excerpt, new.content) is distinct from (old.title, old.subtitle, old.excerpt, old.content)
      and (v_last is null or v_last < now() - interval '5 minutes' or new.status in ('published', 'scheduled')))
      or new.status is distinct from old.status then
    insert into public.article_revisions (article_id, title, subtitle, excerpt, content, status, created_by)
    values (new.id, new.title, new.subtitle, new.excerpt, new.content, new.status, auth.uid());
    delete from public.article_revisions where article_id = new.id and id not in
      (select id from public.article_revisions where article_id = new.id order by created_at desc limit 30);
  end if;
  return new;
end $$;
create trigger article_after after insert or update or delete on public.articles for each row execute function private.article_after();

-- Generic audit for the other managed tables ----------------------------------
create function private.audit() returns trigger language plpgsql security definer set search_path = '' as $$
declare v jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  perform private.log(tg_argv[0] || '.' || case tg_op when 'INSERT' then 'created' when 'UPDATE' then 'updated' else 'deleted' end,
    tg_argv[0], coalesce(v->>'id', v->>'key', ''), coalesce(v->>'name', v->>'title', v->>'label', v->>'heading', v->>'key', v->>'file_name', ''));
  return null;
end $$;
create trigger audit after insert or update or delete on public.categories for each row execute function private.audit('category');
create trigger audit after insert or update or delete on public.authors for each row execute function private.audit('author');
create trigger audit after insert or update or delete on public.pages for each row execute function private.audit('page');
create trigger audit after insert or update or delete on public.navigation_items for each row execute function private.audit('menu item');
create trigger audit after insert or update or delete on public.homepage_sections for each row execute function private.audit('homepage section');
create trigger audit after update on public.website_settings for each row execute function private.audit('settings');
create trigger audit after delete on public.media for each row execute function private.audit('image');
create trigger audit after delete on public.tags for each row execute function private.audit('tag');

-- Public read models -----------------------------------------------------------
create view public.article_cards with (security_invoker = true) as
select a.id, a.slug, a.title, a.subtitle, a.excerpt, a.featured_image, a.image_alt, a.published_at, a.updated_at,
  a.reading_minutes, a.view_count, a.is_featured, a.is_breaking, a.is_editors_pick, a.category_id, a.subcategory_id, a.author_id,
  c.name as category_name, c.slug as category_slug, u.name as author_name, u.slug as author_slug
from public.articles a
left join public.categories c on c.id = a.category_id and c.is_active
left join public.authors u on u.id = a.author_id and u.is_active
where a.status in ('published', 'scheduled') and a.published_at <= now();

create view public.article_admin with (security_invoker = true) as
select a.id, a.slug, a.title, a.featured_image, a.status, a.published_at, a.updated_at, a.created_at, a.view_count,
  a.is_featured, a.is_breaking, a.is_editors_pick, a.category_id, a.author_id, a.created_by,
  c.name as category_name, u.name as author_name
from public.articles a
left join public.categories c on c.id = a.category_id
left join public.authors u on u.id = a.author_id;

create view public.category_admin with (security_invoker = true) as
select c.*, (select count(*) from public.articles a where (a.category_id = c.id or a.subcategory_id = c.id) and a.status <> 'trash') as article_count
from public.categories c;
create view public.tag_admin with (security_invoker = true) as
select t.*, (select count(*) from public.article_tags x where x.tag_id = t.id) as article_count from public.tags t;
create view public.user_admin with (security_invoker = true) as
select p.id, p.full_name, p.email, p.avatar_url, p.status, p.created_at, r.role from public.profiles p
left join public.user_roles r on r.user_id = p.id;

create function public.get_site() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'settings', (select jsonb_object_agg(key, value) from public.website_settings),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'parent_id', parent_id, 'name', name, 'slug', slug) order by sort_order, name), '[]')
      from public.categories where is_active),
    'navigation', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'location', n.location, 'group', n.group_label, 'label', n.label,
        'href', case n.kind when 'page' then '/' || p.slug when 'category' then '/category/' || c.slug else n.url end) order by n.sort_order), '[]')
      from public.navigation_items n left join public.pages p on p.id = n.page_id left join public.categories c on c.id = n.category_id
      where n.is_active and (n.kind <> 'page' or p.is_published) and (n.kind <> 'category' or c.is_active)),
    'breaking', (select coalesce(jsonb_agg(to_jsonb(b)), '[]') from (select title, slug, published_at from public.article_cards
      where is_breaking and published_at > now() - interval '3 days' order by published_at desc limit 8) b))
$$;

-- Most viewed over a number of days; 0 means all time.
create function private.top_articles(p_days int, p_limit int) returns setof public.article_cards
language sql stable security definer set search_path = '' as $$
  select c.* from public.article_cards c join (
    select id as article_id, view_count as v from public.articles where p_days = 0 and view_count > 0
    union all
    select article_id, sum(views) from public.article_views_daily where p_days > 0 and day > private.today() - p_days group by article_id
  ) s on s.article_id = c.id order by s.v desc, c.published_at desc limit p_limit
$$;
revoke all on function private.top_articles(int, int) from public;

create function public.get_home() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare s record; v_items jsonb; v_out jsonb := '[]'; v_lead uuid[] := '{}'; v_cat jsonb;
begin
  for s in select * from public.homepage_sections where is_enabled order by sort_order, created_at loop
    v_items := '[]'; v_cat := null;
    if s.kind = 'featured' then
      select coalesce(jsonb_agg(to_jsonb(x) order by x.rk, x.published_at desc), '[]'), coalesce(array_agg(x.id), '{}') into v_items, v_lead from (
        select c.*, case when c.id = any(s.article_ids) then array_position(s.article_ids, c.id) when c.is_featured then 1000 else 2000 end rk
        from public.article_cards c order by rk, c.published_at desc limit s.article_limit) x;
    elsif s.kind = 'latest' then
      select coalesce(jsonb_agg(to_jsonb(x) order by x.published_at desc), '[]') into v_items from (
        select * from public.article_cards where id <> all(v_lead) order by published_at desc limit s.article_limit) x;
    elsif s.kind = 'editors_picks' then
      select coalesce(jsonb_agg(to_jsonb(x) order by x.rk, x.published_at desc), '[]') into v_items from (
        select c.*, case when c.id = any(s.article_ids) then array_position(s.article_ids, c.id) else 1000 end rk
        from public.article_cards c where c.is_editors_pick or c.id = any(s.article_ids) order by rk, c.published_at desc limit s.article_limit) x;
    elsif s.kind = 'category' then
      select jsonb_build_object('name', name, 'slug', slug) into v_cat from public.categories where id = s.category_id and is_active;
      if v_cat is null then continue; end if;
      select coalesce(jsonb_agg(to_jsonb(x) order by x.published_at desc), '[]') into v_items from (
        select * from public.article_cards where category_id = s.category_id or subcategory_id = s.category_id
        order by published_at desc limit s.article_limit) x;
    elsif s.kind in ('trending', 'most_read', 'popular') then
      select coalesce(jsonb_agg(to_jsonb(x)), '[]') into v_items from
        private.top_articles(case s.kind when 'trending' then 2 when 'most_read' then 7 else 0 end, s.article_limit) x;
    end if;
    v_out := v_out || jsonb_build_object('id', s.id, 'kind', s.kind, 'heading', s.heading, 'layout', s.layout, 'category', v_cat, 'articles', v_items);
  end loop;
  return v_out;
end $$;

create function public.get_article(p_slug text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare a public.articles; v_new text;
begin
  select * into a from public.articles where slug = p_slug and status in ('published', 'scheduled') and published_at <= now();
  if not found then
    select c.slug into v_new from public.article_redirects r join public.article_cards c on c.id = r.article_id where r.old_slug = p_slug;
    return case when v_new is null then null else jsonb_build_object('redirect', v_new) end;
  end if;
  return (select to_jsonb(c) from public.article_cards c where c.id = a.id) || jsonb_build_object(
    'content', a.content, 'image_caption', a.image_caption, 'gallery', a.gallery, 'source_name', a.source_name, 'source_url', a.source_url,
    'seo_title', a.seo_title, 'seo_description', a.seo_description, 'canonical_url', a.canonical_url, 'focus_keyword', a.focus_keyword,
    'subcategory', (select jsonb_build_object('name', name, 'slug', slug) from public.categories where id = a.subcategory_id and is_active),
    'author', (select jsonb_build_object('name', name, 'slug', slug, 'designation', designation, 'bio', bio, 'photo_url', photo_url) from public.authors where id = a.author_id and is_active),
    'tags', (select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'slug', t.slug) order by t.name), '[]') from public.article_tags x join public.tags t on t.id = x.tag_id where x.article_id = a.id),
    'prev', (select jsonb_build_object('title', title, 'slug', slug) from public.article_cards where (published_at, id) < (a.published_at, a.id) order by published_at desc, id desc limit 1),
    'next', (select jsonb_build_object('title', title, 'slug', slug) from public.article_cards where (published_at, id) > (a.published_at, a.id) order by published_at, id limit 1),
    'related', (select coalesce(jsonb_agg(to_jsonb(r) - 'score' order by r.score desc, r.published_at desc), '[]') from (
        select c.*, (select count(*) from public.article_tags x join public.article_tags y on y.tag_id = x.tag_id where x.article_id = a.id and y.article_id = c.id) * 3
          + case when c.subcategory_id = a.subcategory_id then 2 else 0 end + case when c.category_id = a.category_id then 1 else 0 end as score
        from (select * from public.article_cards where id <> a.id and (category_id = a.category_id or id in (
            select y.article_id from public.article_tags x join public.article_tags y on y.tag_id = x.tag_id where x.article_id = a.id))
          order by published_at desc limit 60) c
        order by score desc, c.published_at desc limit 4) r),
    'latest', (select coalesce(jsonb_agg(to_jsonb(l)), '[]') from (select * from public.article_cards where id <> a.id order by published_at desc limit 5) l),
    'popular', (select coalesce(jsonb_agg(to_jsonb(p)), '[]') from private.top_articles(7, 6) p where p.id <> a.id));
end $$;

create function private.like_escape(p text) returns text language sql immutable set search_path = '' as
$$ select replace(replace(replace(p, '\', '\\'), '%', '\%'), '_', '\_') $$;

create function public.search_articles(p_q text default '', p_category text default null, p_tag text default null, p_author text default null,
  p_days int default null, p_sort text default 'relevance', p_limit int default 12, p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_q text := left(trim(coalesce(p_q, '')), 120); v_ts tsquery; v_like text; v_out jsonb;
begin
  if v_q <> '' then
    select to_tsquery('simple', string_agg('''' || replace(w, '''', '''''') || ''':*', ' & ')) into v_ts
      from regexp_split_to_table(regexp_replace(v_q, '[\\!&|():*<>"'']', ' ', 'g'), '\s+') w where w <> '';
    v_like := '%' || private.like_escape(v_q) || '%';
  end if;
  with m as (
    select c.*, case when v_q = '' then 0 else coalesce(ts_rank(a.search_vector, v_ts), 0) + case when a.title ilike v_like then 1 else 0 end end as rank
    from public.article_cards c join public.articles a on a.id = c.id
    where (v_q = '' or a.search_vector @@ v_ts or a.title ilike v_like or c.category_name ilike v_like
        or exists (select 1 from public.article_tags x join public.tags t on t.id = x.tag_id where x.article_id = a.id and t.name ilike v_like))
      and (p_category is null or exists (select 1 from public.categories k where k.slug = p_category and k.is_active and k.id in (c.category_id, c.subcategory_id)))
      and (p_tag is null or exists (select 1 from public.article_tags x join public.tags t on t.id = x.tag_id where x.article_id = a.id and t.slug = p_tag))
      and (p_author is null or c.author_slug = p_author)
      and (p_days is null or c.published_at > now() - make_interval(days => p_days))
  ), pg as (
    select *, row_number() over (order by case when p_sort = 'relevance' then rank end desc nulls last,
      case when p_sort = 'views' then view_count end desc nulls last, case when p_sort = 'oldest' then published_at end asc nulls last, published_at desc) rn
    from m
  )
  select jsonb_build_object('total', (select count(*) from m), 'items', coalesce((select jsonb_agg(to_jsonb(p) - 'rank' - 'rn' order by rn) from pg p
    where rn > greatest(p_offset, 0) and rn <= greatest(p_offset, 0) + least(greatest(p_limit, 1), 50)), '[]')) into v_out;
  return v_out;
end $$;

create function public.search_suggest(p_q text) returns jsonb language sql stable security definer set search_path = '' as $$
  with k as (select '%' || private.like_escape(left(trim(p_q), 80)) || '%' as l)
  select case when char_length(trim(p_q)) < 2 then '[]'::jsonb else coalesce((select jsonb_agg(to_jsonb(s)) from (
    (select 'category' as kind, name as label, '/category/' || slug as href from public.categories, k where is_active and name ilike l limit 2)
    union all (select 'tag', name, '/tag/' || slug from public.tags, k where name ilike l limit 2)
    union all (select 'article', title, '/news/' || slug from public.article_cards, k where title ilike l order by published_at desc limit 6)) s), '[]') end
$$;

-- View counting. The browser calls this directly, so the network address comes
-- from the API gateway and not from anything the page sends.
create function private.hit(p_key text, p_limit int, p_seconds int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  insert into private.rate_hits as r (key, window_start, hits) values (p_key, now(), 1)
  on conflict (key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_seconds) then now() else r.window_start end
  returning hits into v;
  return v <= p_limit;
end $$;
create function private.network_hash() returns text language plpgsql security definer set search_path = '' as $$
declare h jsonb := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb; v_salt text; v_day date := private.today();
begin
  select salt into v_salt from private.daily_salts where day = v_day;
  if v_salt is null then
    insert into private.daily_salts values (v_day, gen_random_uuid()::text || gen_random_uuid()::text) on conflict do nothing;
    select salt into v_salt from private.daily_salts where day = v_day;
  end if;
  return encode(sha256(convert_to(v_salt || coalesce(h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1), ''), 'UTF8')), 'hex');
end $$;
revoke all on function private.hit(text, int, int), private.network_hash() from public;

create function public.record_view(p_article uuid, p_client text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare h jsonb := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb;
  v_ua text := coalesce(h->>'user-agent', ''); v_net text; v_visitor text;
begin
  if v_ua = '' or v_ua ~* '(bot|crawl|spider|slurp|preview|headless|lighthouse|curl|wget|python)' then return false; end if;
  if not exists (select 1 from public.article_cards where id = p_article) then return false; end if;
  v_net := private.network_hash();
  v_visitor := encode(sha256(convert_to(v_net || v_ua || left(coalesce(p_client, ''), 64), 'UTF8')), 'hex');
  if exists (select 1 from public.article_views where article_id = p_article and visitor_hash = v_visitor and viewed_at > now() - interval '6 hours') then return false; end if;
  -- One network cannot inflate a story by clearing its browser storage.
  if (select count(*) from public.article_views where article_id = p_article and network_hash = v_net and viewed_at > now() - interval '6 hours') >= 25 then return false; end if;
  if (select count(*) from public.article_views where network_hash = v_net and viewed_at > now() - interval '1 minute') >= 40 then return false; end if;
  insert into public.article_views (article_id, visitor_hash, network_hash) values (p_article, v_visitor, v_net);
  insert into public.article_views_daily as d (article_id, day, views) values (p_article, private.today(), 1)
    on conflict (article_id, day) do update set views = d.views + 1;
  update public.articles set view_count = view_count + 1 where id = p_article;
  return true;
end $$;

create function public.subscribe_newsletter(p_email text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_email text := lower(trim(p_email));
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 254 then return 'invalid'; end if;
  if not private.hit('news:' || private.network_hash(), 5, 3600) then return 'limited'; end if;
  insert into public.newsletter_subscribers (email) values (v_email) on conflict (email) do update set status = 'subscribed';
  return 'ok';
end $$;
create function public.unsubscribe_newsletter(p_token uuid) returns boolean language plpgsql volatile security definer set search_path = '' as $$
begin update public.newsletter_subscribers set status = 'unsubscribed' where token = p_token; return found; end $$;

-- Newsroom operations -------------------------------------------------------------
create function public.publish_due() returns int language plpgsql volatile security definer set search_path = '' as $$
declare n int; begin
  if auth.uid() is not null and not private.is_staff() then return 0; end if;
  update public.articles set status = 'published' where status = 'scheduled' and published_at <= now();
  get diagnostics n = row_count; return n; end $$;

create function public.set_article_tags(p_article uuid, p_names text[], p_slugs text[]) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare i int; v_id uuid; v_ids uuid[] := '{}';
begin
  if not private.can_edit_article(p_article) then raise exception 'You cannot edit this article' using errcode = '42501'; end if;
  for i in 1..least(coalesce(array_length(p_names, 1), 0), 20) loop
    if trim(p_names[i]) = '' then continue; end if;
    select id into v_id from public.tags where lower(name) = lower(trim(p_names[i])) or slug = p_slugs[i] limit 1;
    if v_id is null then insert into public.tags (name, slug) values (trim(p_names[i]), p_slugs[i]) returning id into v_id; end if;
    v_ids := v_ids || v_id; v_id := null;
  end loop;
  delete from public.article_tags where article_id = p_article and tag_id <> all(v_ids);
  insert into public.article_tags select p_article, x from unnest(v_ids) x on conflict do nothing;
end $$;

create function public.replace_media(p_id uuid, p_path text, p_url text, p_mime text, p_width int, p_height int, p_size int, p_name text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare m public.media;
begin
  if not private.is_editor() then raise exception 'Only editors can replace images' using errcode = '42501'; end if;
  select * into m from public.media where id = p_id for update;
  if not found then raise exception 'Image not found' using errcode = 'P0002'; end if;
  if p_url !~ '^https?://[^"\\\s]+$' then raise exception 'Invalid image address' using errcode = '23514'; end if;
  update public.media set path = p_path, url = p_url, mime_type = p_mime, width = p_width, height = p_height, size_bytes = p_size, file_name = p_name where id = p_id;
  update public.articles set featured_image = p_url where featured_image = m.url;
  update public.articles set content = replace(content::text, m.url, p_url)::jsonb where content::text like '%' || m.url || '%';
  update public.articles set gallery = replace(gallery::text, m.url, p_url)::jsonb where gallery::text like '%' || m.url || '%';
  update public.pages set content = replace(content::text, m.url, p_url)::jsonb where content::text like '%' || m.url || '%';
  update public.categories set image_url = p_url where image_url = m.url;
  update public.authors set photo_url = p_url where photo_url = m.url;
  update public.website_settings set value = replace(value::text, m.url, p_url)::jsonb where value::text like '%' || m.url || '%';
  return m.path;
end $$;

create function public.set_user_role(p_user uuid, p_role public.app_role) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_old public.app_role; v_name text;
begin
  if not private.is_super() then raise exception 'Only a Super Admin can change roles' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(19001);
  select role into v_old from public.user_roles where user_id = p_user;
  if v_old = 'super_admin' and p_role is distinct from 'super_admin' and (select count(*) from public.user_roles where role = 'super_admin') <= 1 then
    raise exception 'The website must keep at least one Super Admin' using errcode = '23514';
  end if;
  select coalesce(nullif(full_name, ''), email) into v_name from public.profiles where id = p_user;
  if v_name is null then raise exception 'User not found' using errcode = 'P0002'; end if;
  if p_role is null then delete from public.user_roles where user_id = p_user;
  else insert into public.user_roles (user_id, role, granted_by) values (p_user, p_role, auth.uid())
    on conflict (user_id) do update set role = excluded.role, granted_by = excluded.granted_by; end if;
  perform private.log('role.changed', 'user', p_user::text, v_name || ' → ' || coalesce(replace(p_role::text, '_', ' '), 'reader'));
  perform private.notify(p_user, 'Your role changed', 'You are now: ' || coalesce(replace(p_role::text, '_', ' '), 'reader'), '/admin');
end $$;

create function public.set_user_status(p_user uuid, p_status text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_name text; r record;
begin
  if not private.is_super() then raise exception 'Only a Super Admin can block users' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'You cannot block your own account' using errcode = '23514'; end if;
  update public.profiles set status = p_status where id = p_user returning coalesce(nullif(full_name, ''), email) into v_name;
  if v_name is null then raise exception 'User not found' using errcode = 'P0002'; end if;
  update auth.users set banned_until = case when p_status = 'blocked' then now() + interval '100 years' end where id = p_user;
  if p_status = 'blocked' then delete from auth.sessions where user_id = p_user; end if;
  perform private.log(case when p_status = 'blocked' then 'user.blocked' else 'user.unblocked' end, 'user', p_user::text, v_name);
  for r in select user_id from public.user_roles where role = 'super_admin' loop
    perform private.notify(r.user_id, case when p_status = 'blocked' then 'User blocked' else 'User unblocked' end, v_name, '/admin/users/' || p_user);
  end loop;
end $$;

-- First administrator. Runs only from the SQL editor, and only while no Super Admin exists.
create function public.bootstrap_super_admin(p_email text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid;
begin
  if exists (select 1 from public.user_roles where role = 'super_admin') then raise exception 'A Super Admin already exists. Use Admin > User Roles.'; end if;
  select id into v_id from public.profiles where lower(email) = lower(trim(p_email));
  if v_id is null then raise exception 'No account uses %. Register on the website first.', p_email; end if;
  insert into public.user_roles (user_id, role) values (v_id, 'super_admin') on conflict (user_id) do update set role = 'super_admin';
  perform private.log('role.changed', 'user', v_id::text, 'First Super Admin created');
  return 'Super Admin created for ' || p_email;
end $$;

create function public.dashboard_stats() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare t date := private.today();
begin
  if not private.is_staff() then raise exception 'Not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'total', (select count(*) from public.articles where status <> 'trash'),
    'published', (select count(*) from public.article_cards),
    'draft', (select count(*) from public.articles where status = 'draft'),
    'review', (select count(*) from public.articles where status = 'review'),
    'scheduled', (select count(*) from public.articles where status = 'scheduled' and published_at > now()),
    'views_total', (select coalesce(sum(view_count), 0) from public.articles),
    'views_today', (select coalesce(sum(views), 0) from public.article_views_daily where day = t),
    'views_week', (select coalesce(sum(views), 0) from public.article_views_daily where day >= date_trunc('week', t)::date),
    'views_month', (select coalesce(sum(views), 0) from public.article_views_daily where day >= date_trunc('month', t)::date),
    'users', (select count(*) from public.profiles),
    'authors', (select count(*) from public.authors where is_active),
    'recent', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from (select id, slug, title, published_at, view_count, category_name, featured_image from public.article_cards order by published_at desc limit 6) r));
end $$;

create function public.analytics(p_days int default 30) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare t date := private.today(); d int := least(greatest(p_days, 7), 365);
begin
  if not private.is_staff() then raise exception 'Not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'daily', (select jsonb_agg(jsonb_build_object('label', g::date, 'views', coalesce(v.n, 0)) order by g) from generate_series(t - (d - 1), t, interval '1 day') g
      left join (select day, sum(views) n from public.article_views_daily group by day) v on v.day = g::date),
    'weekly', (select jsonb_agg(jsonb_build_object('label', g::date, 'views', coalesce(v.n, 0)) order by g) from generate_series(date_trunc('week', t) - interval '11 weeks', date_trunc('week', t), interval '1 week') g
      left join (select date_trunc('week', day)::date w, sum(views) n from public.article_views_daily group by 1) v on v.w = g::date),
    'monthly', (select jsonb_agg(jsonb_build_object('label', g::date, 'views', coalesce(v.n, 0)) order by g) from generate_series(date_trunc('month', t) - interval '11 months', date_trunc('month', t), interval '1 month') g
      left join (select date_trunc('month', day)::date w, sum(views) n from public.article_views_daily group by 1) v on v.w = g::date),
    'categories', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select coalesce(c.name, 'No category') as label, sum(v.views) as views from public.article_views_daily v
      join public.articles a on a.id = v.article_id left join public.categories c on c.id = a.category_id where v.day > t - d group by 1 order by 2 desc limit 12) x),
    'articles', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select a.id, a.title as label, sum(v.views) as views from public.article_views_daily v
      join public.articles a on a.id = v.article_id where v.day > t - d group by a.id order by 3 desc limit 10) x));
end $$;

create function private.purge() returns void language sql security definer set search_path = '' as $$
  delete from public.article_views where viewed_at < now() - interval '2 days';
  delete from private.daily_salts where day < private.today() - 1;
  delete from private.rate_hits where window_start < now() - interval '1 day';
  delete from public.notifications where created_at < now() - interval '90 days';
$$;
revoke all on function private.purge() from public;
