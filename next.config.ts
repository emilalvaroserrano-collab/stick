import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["kokoro-js", "ffmpeg-static"],
  outputFileTracingIncludes: {
    "/api/studio/generate": [
      "./node_modules/kokoro-js/voices/*.bin",
      "./node_modules/ffmpeg-static/ffmpeg",
    ],
  },
};

export default nextConfig;
