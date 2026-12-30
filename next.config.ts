import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Dossier de build séparé possible pour les essais automatiques
  distDir: process.env.LLM_RADAR_DIST ?? '.next',
};

export default config;
