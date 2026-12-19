-- Allow authenticated requests to reach the activities table.
-- RLS policies still restrict base-table access and writes to admins.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.activities TO authenticated;
