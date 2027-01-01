import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/login", "/reset", "/select-school", "/no-access", "/platform", "/auth/", "/invite/"],
      },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
