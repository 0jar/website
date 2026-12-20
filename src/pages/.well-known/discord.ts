import { discordHash } from "@/lib/constants";

export const GET = () =>
  new Response(discordHash, {
    status: 200,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
