import type { NextConfig } from "next";

// Reutilise le .env du projet : les identifiants MinIO ne sont ecrits qu'a un seul endroit
process.loadEnvFile("../.env");

const config: NextConfig = {
  agentRules: false,
  // DuckDB est un programme natif : Next.js doit l'utiliser tel quel
  serverExternalPackages: ["@duckdb/node-api"],
};

export default config;
