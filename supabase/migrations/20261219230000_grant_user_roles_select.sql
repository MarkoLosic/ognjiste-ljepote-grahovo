-- The admin UI must be able to read the signed-in user's own role.
-- Row-level security still limits the visible rows to that user's own roles.
GRANT SELECT ON TABLE public.user_roles TO authenticated;
