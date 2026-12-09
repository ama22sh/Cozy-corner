// Railway deployment for the API server (Railway's "infrastructure as code").
//   railway config plan    preview changes
//   railway config apply   apply them to the Railway project
// Secrets (DATABASE_URL, DATABASE_URL_UNPOOLED) are set in Railway, never here:
// variables are left unmanaged so this file never overwrites them.
import { defineRailway, github, project, service } from "railway/iac";

// This repository manages only its own resources in the environment.
// See https://docs.railway.com/infrastructure-as-code#multi-repo-projects
export const partial = "api";

export default defineRailway(() => {
  const api = service("api", {
    // Every push to main that touches the server redeploys it.
    source: github("ama22sh/Cozy-corner", { branch: "main" }),
    build: {
      builder: "RAILPACK",
      buildEnvironment: "V3",
      buildCommand: "pnpm --filter @workspace/api-server run build",
      // Game-only changes don't redeploy the server.
      watchPatterns: [
        "artifacts/api-server/**",
        "lib/db/**",
        "lib/api-zod/**",
        "package.json",
        "pnpm-lock.yaml",
        "pnpm-workspace.yaml",
        ".railway/**",
      ],
    },
    // Database migrations run before each new version goes live; if they fail, the old version keeps running.
    preDeploy: "pnpm --filter @workspace/db run migrate",
    start: "node --enable-source-maps artifacts/api-server/dist/index.mjs",
    healthcheck: "/api/healthz",
    healthcheckTimeout: 60,
    // US East (Virginia), next to the Neon database (aws-us-east-1).
    replicas: { iad: 1 },
  });

  return project("cozy-corner", {
    variables: { managed: false },
    resources: [api],
  });
});
