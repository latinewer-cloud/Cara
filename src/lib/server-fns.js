import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getCashAppPage = createServerFn({ method: "GET" }).handler(async () => {
  const { default: html } = await import("@/lib/page.server");
  return html;
});

export const lookupCashAppNameFn = createServerFn({ method: "GET" })
  .validator(z.object({ tag: z.string().max(40) }))
  .handler(async ({ data }) => {
    const { lookupCashAppName } = await import("@/lib/cashapp-name.server");
    return lookupCashAppName(data.tag);
  });