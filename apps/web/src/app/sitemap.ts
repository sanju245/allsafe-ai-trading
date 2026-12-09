import type { MetadataRoute } from "next";

const site = "https://allsafe-ai-trading.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/what-we-done", "/privacy", "/nifty-50-bank-nifty-charts", "/candlestick-chart-guide", "/ipo-gmp"].map((path) => ({
    url: `${site}${path === "/" ? "" : path}`,
  }));
}
