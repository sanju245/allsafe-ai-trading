import type { MetadataRoute } from "next";

const site = "https://allsafe-ai-trading.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/what-we-done", "/privacy"].map((path) => ({
    url: `${site}${path === "/" ? "" : path}`,
  }));
}
