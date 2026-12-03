import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Everything except the public landing page needs a session.
// This is a UX guard only — authorization is enforced in Convex functions.
const isProtected = createRouteMatcher([
  "/board(.*)",
  "/listings(.*)",
  "/requests(.*)",
  "/incoming(.*)",
  "/admin(.*)",
  "/privacy(.*)",
]);

export default clerkMiddleware(async (auth, req) => {
  if (isProtected(req)) await auth.protect();
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
