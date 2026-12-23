import { createContext, useContext } from "react";
import type { Entry } from "@/lib/club";

export const ClubContext = createContext<Entry[]>([]);
export function useClub() {
  return useContext(ClubContext);
}

export function usePublishedTrails() {
  return useClub().filter(item => item.kind === "trail");
}
