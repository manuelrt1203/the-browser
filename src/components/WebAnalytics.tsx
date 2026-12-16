"use client";

import { Analytics } from "@vercel/analytics/next";
import { analyticsPageView } from "@/lib/analytics-privacy";

export function WebAnalytics() {
  if (process.env.NODE_ENV !== "production") return null;
  return <Analytics beforeSend={analyticsPageView} />;
}
