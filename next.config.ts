import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // AGENTS.md est écrit à la main : Next n'y ajoute rien.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Dossier de build séparé possible pour les essais automatiques
  distDir: process.env.LLM_RADAR_DIST ?? '.next',
};

export default config;
