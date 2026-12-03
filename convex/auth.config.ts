import type { AuthConfig } from "convex/server";

export default {
  providers: [
    {
      // Clerk → JWT Templates → "convex" → Issuer
      domain: process.env.CLERK_JWT_ISSUER_DOMAIN!,
      applicationID: "convex",
    },
  ],
} satisfies AuthConfig;
