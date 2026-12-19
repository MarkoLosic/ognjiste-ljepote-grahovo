-- Public pages need activity content, while uploaded_by remains private.
-- Grant anonymous readers access only to the columns used on the public site.
GRANT SELECT (id, created_at, title, description, image_url)
ON TABLE public.activities
TO anon;
