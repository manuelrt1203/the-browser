import type { BeforeSendEvent } from "@vercel/analytics/next";

/** Count pages without order references, search terms or URL fragments. */
export function analyticsPageView(event: BeforeSendEvent): BeforeSendEvent | null {
  if (event.type !== "pageview") return null;
  try {
    const url = new URL(event.url);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    url.search = "";
    url.hash = "";
    url.username = "";
    url.password = "";
    return { type: "pageview", url: url.toString() };
  } catch {
    return null;
  }
}
