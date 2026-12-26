-- New default palette: news red, black and white. A palette chosen in the admin panel is left alone.
update public.website_settings
set value = value || '{"primary":"#C1121F","secondary":"#15171C","accent":"#C1121F"}'::jsonb, updated_at = now()
where key = 'theme' and value->>'primary' = '#0B4A3F' and value->>'accent' = '#F2A900';
