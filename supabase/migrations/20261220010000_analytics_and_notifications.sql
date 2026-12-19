ALTER TABLE public.contact_messages
ADD COLUMN IF NOT EXISTS notification_sent_at timestamptz;

CREATE TABLE public.page_views (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id uuid NOT NULL,
  path text NOT NULL CHECK (char_length(path) BETWEEN 1 AND 300),
  referrer_origin text,
  viewed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX page_views_viewed_at_idx ON public.page_views (viewed_at DESC);
CREATE INDEX page_views_session_viewed_idx ON public.page_views (session_id, viewed_at DESC);
ALTER TABLE public.page_views ENABLE ROW LEVEL SECURITY;
GRANT INSERT ON TABLE public.page_views TO anon, authenticated;
GRANT SELECT ON TABLE public.page_views TO authenticated;

CREATE POLICY "Visitors can record page views"
ON public.page_views FOR INSERT TO anon, authenticated
WITH CHECK (true);

CREATE POLICY "Admins can read page view analytics"
ON public.page_views FOR SELECT TO authenticated
USING (public.is_current_user_admin());
