-- Row Level Security. Every rule below holds whatever the website's own code does.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
revoke all on public.article_cards, public.article_admin, public.category_admin, public.tag_admin, public.user_admin from anon, authenticated;

grant select on public.categories, public.tags, public.authors, public.pages, public.website_settings, public.homepage_sections,
  public.navigation_items, public.article_tags, public.article_cards to anon, authenticated;
-- Visitors get only the columns a published story shows. Internal fields stay with the newsroom.
grant select (id, title, subtitle, slug, excerpt, content, featured_image, image_alt, image_caption, gallery, category_id, subcategory_id, author_id,
  source_name, source_url, seo_title, seo_description, canonical_url, status, published_at, is_featured, is_breaking, is_editors_pick,
  reading_minutes, view_count, updated_at) on public.articles to anon;
grant select on public.articles, public.profiles, public.user_roles, public.media, public.notifications, public.activity_logs, public.article_revisions,
  public.article_views_daily, public.bookmarks, public.reading_history, public.newsletter_subscribers,
  public.article_admin, public.category_admin, public.tag_admin, public.user_admin to authenticated;

grant insert (title, subtitle, slug, excerpt, content, featured_image, image_alt, image_caption, gallery, category_id, subcategory_id, author_id, source_name, source_url,
  seo_title, seo_description, focus_keyword, canonical_url, status, published_at, is_featured, is_breaking, is_editors_pick) on public.articles to authenticated;
grant update (title, subtitle, slug, excerpt, content, featured_image, image_alt, image_caption, gallery, category_id, subcategory_id, author_id, source_name, source_url,
  seo_title, seo_description, focus_keyword, canonical_url, status, published_at, is_featured, is_breaking, is_editors_pick) on public.articles to authenticated;
grant delete on public.articles to authenticated;
grant insert, update, delete on public.categories, public.tags, public.authors, public.pages, public.navigation_items, public.homepage_sections to authenticated;
grant insert, delete on public.media to authenticated;
grant update (alt_text, caption, file_name) on public.media to authenticated;
grant update (value, updated_by, updated_at) on public.website_settings to authenticated;
grant update (full_name, avatar_url) on public.profiles to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant insert, delete on public.bookmarks to authenticated;
grant insert, update, delete on public.reading_history to authenticated;
grant delete on public.newsletter_subscribers to authenticated;

create policy "read own or managed profiles" on public.profiles for select to authenticated using
  (id = (select auth.uid()) or (select private.is_super()) or ((select private.is_editor()) and private.has_role(id)));
create policy "edit own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid()) and status = 'active') with check (id = (select auth.uid()));
create policy "read own or staff roles" on public.user_roles for select to authenticated using
  (user_id = (select auth.uid()) or (select private.is_editor()));

create policy "public reads active categories" on public.categories for select to anon using (is_active);
create policy "read categories" on public.categories for select to authenticated using (is_active or (select private.is_staff()));
create policy "editors add categories" on public.categories for insert to authenticated with check ((select private.is_editor()));
create policy "editors edit categories" on public.categories for update to authenticated using ((select private.is_editor())) with check ((select private.is_editor()));
create policy "editors delete categories" on public.categories for delete to authenticated using ((select private.is_editor()));

create policy "read tags" on public.tags for select to anon, authenticated using (true);
create policy "editors add tags" on public.tags for insert to authenticated with check ((select private.is_editor()));
create policy "editors edit tags" on public.tags for update to authenticated using ((select private.is_editor())) with check ((select private.is_editor()));
create policy "editors delete tags" on public.tags for delete to authenticated using ((select private.is_editor()));

create policy "public reads active authors" on public.authors for select to anon using (is_active);
create policy "read authors" on public.authors for select to authenticated using (is_active or (select private.is_staff()));
create policy "editors add authors" on public.authors for insert to authenticated with check ((select private.is_editor()));
create policy "editors edit authors" on public.authors for update to authenticated using ((select private.is_editor())) with check ((select private.is_editor()));
create policy "editors delete authors" on public.authors for delete to authenticated using ((select private.is_editor()));

create policy "public reads live articles" on public.articles for select to anon
  using (status in ('published', 'scheduled') and published_at <= now());
create policy "read live or permitted articles" on public.articles for select to authenticated using (
  (status in ('published', 'scheduled') and published_at <= now()) or (select private.is_editor())
  or ((select private.is_staff()) and (created_by = (select auth.uid()) or author_id = (select private.my_author_id()))));
create policy "staff create articles" on public.articles for insert to authenticated with check ((select private.is_staff()));
create policy "edit permitted articles" on public.articles for update to authenticated using (
  (select private.is_editor()) or ((select private.is_staff()) and status in ('draft', 'review', 'trash')
    and (created_by = (select auth.uid()) or author_id = (select private.my_author_id()))))
  with check ((select private.is_editor()) or ((select private.is_staff()) and status in ('draft', 'review', 'trash')));
create policy "editors delete trashed articles" on public.articles for delete to authenticated using ((select private.is_editor()) and status = 'trash');

create policy "read tags of live articles" on public.article_tags for select to anon, authenticated using
  (exists (select 1 from public.articles a where a.id = article_id));
create policy "read permitted revisions" on public.article_revisions for select to authenticated using (private.can_see_article(article_id));
create policy "staff read view totals" on public.article_views_daily for select to authenticated using ((select private.is_staff()));

create policy "own bookmarks" on public.bookmarks for select to authenticated using (user_id = (select auth.uid()));
create policy "add own bookmarks" on public.bookmarks for insert to authenticated with check (user_id = (select auth.uid()) and (select private.is_active()));
create policy "remove own bookmarks" on public.bookmarks for delete to authenticated using (user_id = (select auth.uid()));
create policy "own history" on public.reading_history for select to authenticated using (user_id = (select auth.uid()));
create policy "add own history" on public.reading_history for insert to authenticated with check (user_id = (select auth.uid()) and (select private.is_active()));
create policy "update own history" on public.reading_history for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "clear own history" on public.reading_history for delete to authenticated using (user_id = (select auth.uid()));

create policy "public reads published pages" on public.pages for select to anon using (is_published);
create policy "read pages" on public.pages for select to authenticated using (is_published or (select private.is_editor()));
create policy "editors add pages" on public.pages for insert to authenticated with check ((select private.is_editor()));
create policy "editors edit pages" on public.pages for update to authenticated using ((select private.is_editor())) with check ((select private.is_editor()));
create policy "editors delete pages" on public.pages for delete to authenticated using ((select private.is_editor()));

create policy "staff read media" on public.media for select to authenticated using ((select private.is_staff()));
create policy "staff add media" on public.media for insert to authenticated with check ((select private.is_staff()) and uploaded_by = (select auth.uid()));
create policy "edit permitted media" on public.media for update to authenticated
  using ((select private.is_editor()) or ((select private.is_staff()) and uploaded_by = (select auth.uid())))
  with check ((select private.is_editor()) or uploaded_by = (select auth.uid()));
create policy "delete permitted media" on public.media for delete to authenticated
  using ((select private.is_editor()) or ((select private.is_staff()) and uploaded_by = (select auth.uid())));

create policy "public reads active menu" on public.navigation_items for select to anon using (is_active);
create policy "read menu" on public.navigation_items for select to authenticated using (is_active or (select private.is_super()));
create policy "admins add menu" on public.navigation_items for insert to authenticated with check ((select private.is_super()));
create policy "admins edit menu" on public.navigation_items for update to authenticated using ((select private.is_super())) with check ((select private.is_super()));
create policy "admins delete menu" on public.navigation_items for delete to authenticated using ((select private.is_super()));

create policy "read settings" on public.website_settings for select to anon, authenticated using (true);
create policy "admins edit settings" on public.website_settings for update to authenticated using ((select private.is_super())) with check ((select private.is_super()));

create policy "public reads enabled sections" on public.homepage_sections for select to anon using (is_enabled);
create policy "read sections" on public.homepage_sections for select to authenticated using (is_enabled or (select private.is_editor()));
create policy "editors add sections" on public.homepage_sections for insert to authenticated with check ((select private.is_editor()));
create policy "editors edit sections" on public.homepage_sections for update to authenticated using ((select private.is_editor())) with check ((select private.is_editor()));
create policy "editors delete sections" on public.homepage_sections for delete to authenticated using ((select private.is_editor()));

create policy "own notifications" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "mark own notifications" on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "editors read activity" on public.activity_logs for select to authenticated using ((select private.is_editor()));
create policy "admins read subscribers" on public.newsletter_subscribers for select to authenticated using ((select private.is_super()));
create policy "admins delete subscribers" on public.newsletter_subscribers for delete to authenticated using ((select private.is_super()));
-- article_views and article_redirects have no policies on purpose: only database functions use them.

-- Function access
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.get_site(), public.get_home(), public.get_article(text),
  public.search_articles(text, text, text, text, int, text, int, int), public.search_suggest(text),
  public.record_view(uuid, text), public.subscribe_newsletter(text), public.unsubscribe_newsletter(uuid) to anon, authenticated;
grant execute on function public.publish_due(), public.set_article_tags(uuid, text[], text[]),
  public.replace_media(uuid, text, text, text, int, int, int, text), public.set_user_role(uuid, public.app_role),
  public.set_user_status(uuid, text), public.dashboard_stats(), public.analytics(int) to authenticated;

-- Storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media', 'media', true, 8388608, array['image/webp', 'image/jpeg', 'image/png', 'image/gif']),
  ('avatars', 'avatars', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
create policy "newspro staff see media files" on storage.objects for select to authenticated using (bucket_id = 'media' and (select private.is_staff()));
create policy "newspro staff upload media files" on storage.objects for insert to authenticated with check (bucket_id = 'media' and (select private.is_staff()));
create policy "newspro delete media files" on storage.objects for delete to authenticated using
  (bucket_id = 'media' and ((select private.is_editor()) or ((select private.is_staff()) and owner_id = (select auth.uid())::text)));
create policy "newspro see own avatar" on storage.objects for select to authenticated using
  (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "newspro upload own avatar" on storage.objects for insert to authenticated with check
  (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.is_active()));
create policy "newspro delete own avatar" on storage.objects for delete to authenticated using
  (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
