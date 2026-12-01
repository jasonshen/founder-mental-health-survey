import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // /results/2026 was public before content moved region-first under
      // /us/2026/. Permanent, and it must stay — the URL is in the wild.
      { source: "/results/2026", destination: "/us/2026/results", permanent: true },
      // Convenience entry points so the bare paths resolve to the current study.
      { source: "/findings", destination: "/us/2026/findings", permanent: false },
      { source: "/findings/:slug", destination: "/us/2026/findings/:slug", permanent: false },
    ];
  },
};

export default nextConfig;
