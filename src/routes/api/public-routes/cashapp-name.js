import { createFileRoute } from "@tanstack/react-router";
import { lookupCashAppName } from "@/lib/cashapp-name.server";

const CACHE = { "cache-control": "public, s-maxage=86400" };

// Public on purpose: the pay screen looks up a $cashtag while nobody is signed in.
export const Route = createFileRoute("/api/public-routes/cashapp-name")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const result = await lookupCashAppName(new URL(request.url).searchParams.get("tag"));
        return Response.json(result, { headers: result.unavailable ? { "cache-control": "no-store" } : CACHE });
      },
    },
  },
});