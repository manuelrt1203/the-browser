import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/security-headers.ts";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {source: "/:path*", headers: securityHeaders(process.env.NODE_ENV === "development")},
      {source: "/api/:path*", headers: [{key: "Cache-Control", value: "private, no-store"}]},
      {source: "/media/the-browser-pub/kit.zip", headers: [
        {key: "Content-Disposition", value: 'attachment; filename="The-Browser-kit-publicite-3D.zip"'},
      ]},
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
