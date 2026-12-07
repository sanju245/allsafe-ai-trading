import type { MetadataRoute } from "next";

const site = "https://allsafe-ai-trading.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${site}/sitemap.xml`,
  };
}
