import { type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ClubContext } from "@/hooks/useClub";
import { supabase } from "@/integrations/supabase/client";
import { validTrack } from "@/lib/trails";
import { clubEnabled } from "@/lib/club";

export function ClubProvider({ children }: { children: ReactNode }) {
  const { data } = useQuery({
    queryKey: ["club", "published"],
    enabled: clubEnabled,
    refetchInterval: 60000,
    retry: false,
    staleTime: 30000,
    queryFn: async ({ signal }) => {
      // Public RPC also excludes drafts when an administrator visits the site.
      const { data, error } = await supabase.rpc("published_content").abortSignal(signal);
      if (error) throw error;
      return data.filter(item => item.kind !== "trail" || (item.publish_at && validTrack(item.details?.track)));
    },
  });
  return <ClubContext.Provider value={data ?? []}>{children}</ClubContext.Provider>;
}
