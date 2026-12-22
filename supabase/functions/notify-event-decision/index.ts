import { handleDecision } from "./handler.ts";

Deno.serve((request) => handleDecision(request, Deno.env.get.bind(Deno.env), fetch));
