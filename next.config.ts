import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /**
   * Build autocontenido para servidores Linux (systemd + Nginx) sin Docker.
   * Tras `npm run build`, ejecutar desde `.next/standalone` (ver docs/DEPLOY_LIGHTSAIL.md).
   */
  output: "standalone",
};

export default nextConfig;
