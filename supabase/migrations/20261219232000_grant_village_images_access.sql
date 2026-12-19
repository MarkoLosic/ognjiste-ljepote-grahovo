-- Let the public site read village-to-gallery mappings and admins manage them.
GRANT SELECT ON TABLE public.village_images TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.village_images TO authenticated;
