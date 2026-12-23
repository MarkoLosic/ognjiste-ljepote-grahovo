import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { clubEnabled, localPreview } from "@/lib/club";

export function useAdmin() {
  const { user, loading, previewActive } = useAuth();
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
    isAdmin: localPreview ? previewActive : !!userId && role.isSuccess && role.data,
    loading: loading || (!!userId && role.isPending),
  };
}

export function usePanelAccess() {
  const { user, previewActive } = useAuth();
  const { isAdmin, loading } = useAdmin();
  const editor = useQuery({
    queryKey: ["editor", user?.id],
    enabled: clubEnabled && !!user && !loading && !isAdmin,
    retry: false,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.from("club_editors").select("user_id")
        .eq("user_id", user.id).abortSignal(signal).maybeSingle();
      if (error) throw error;
      return !!data;
    },
  });
  const signedIn = localPreview ? previewActive : !!user;
  return {
    signedIn,
    isAdmin,
    canOpen: signedIn && (localPreview || isAdmin || (editor.isSuccess && editor.data)),
    loading: loading || editor.isLoading,
  };
}
