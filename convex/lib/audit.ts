import type { Doc } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

type Target = Doc<"auditLog">["targetType"];

/**
 * Append one audit entry. Called from inside the mutation that made the change,
 * so the entry commits (or rolls back) atomically with it.
 * Summaries are written by the server. The only user text they carry is a tool name;
 * never descriptions, notes or emails.
 */
export async function audit(
  ctx: Pick<MutationCtx, "db">,
  actor: Doc<"users"> | null,
  action: string,
  targetType: Target,
  targetId: string | undefined,
  summary: string,
) {
  await ctx.db.insert("auditLog", {
    actorId: actor?._id,
    actor: actor ? (actor.role === "admin" ? "admin" : "user") : "system",
    action,
    targetType,
    targetId,
    summary,
    at: Date.now(),
  });
}
