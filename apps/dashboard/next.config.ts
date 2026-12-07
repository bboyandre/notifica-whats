import type { NextConfig } from "next";

// O navegador só fala com o dashboard; /api é repassado à API. Assim o cookie
// de sessão é do mesmo domínio, mesmo com dashboard e API hospedados à parte.
const apiUrl = process.env.API_URL ?? "http://localhost:3001";

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/:path*` }];
  },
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
