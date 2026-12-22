import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

export function useAdmin() {
  const { user, loading } = useAuth();
  const userId = user?.id;
  const role = useQuery({
    queryKey: ["admin-role", userId],
    enabled: !!userId,
    retry: false,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "admin")
        .abortSignal(signal)
        .maybeSingle();

      if (error) throw error;
      return !!data;
    },
  });

  return {
    isAdmin: !!userId && role.isSuccess && role.data,
    loading: loading || (!!userId && role.isPending),
  };
}
