import { handleReminders } from "./handler.ts";

Deno.serve(request => handleReminders(request, key => Deno.env.get(key), fetch));
