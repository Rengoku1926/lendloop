"use client";

import { useMutation, useQuery } from "convex/react";
import { Download, Eye, FileClock, Lock, Mail, ServerCog, Sparkles, Users } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { listVariants, PageHead } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/convex/_generated/api";
import { errorMessage, timeAgo } from "@/lib/format";

const STORED = [
  { Icon: Users, title: "Your profile", body: "Name and email from your sign-in. Your email is only used to send you notifications and is never shown to other neighbours." },
  { Icon: Eye, title: "Your listings and loans", body: "What you lend, what you borrow and the dates. Neighbours see your name on your listings, nothing else." },
  { Icon: Mail, title: "Notification log", body: "Whether each notification and reminder was delivered. n8n receives only a first name, your email, the tool name and dates." },
  { Icon: Sparkles, title: "AI helper usage", body: "When you used it and whether it worked. The text you typed and the draft it wrote are never stored." },
  { Icon: FileClock, title: "Activity trail", body: "An audit log of changes you make, such as approving a request. Admins use it to resolve disputes." },
] as const;

const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const } } };

export default function PrivacyPage() {
  const exportData = useMutation(api.users.exportMyData);
  const activity = useQuery(api.users.myActivity);
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      const data = await exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement("a"), { href: url, download: `lendloop-my-data-${data.exportedAt.slice(0, 10)}.json` });
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Your data is downloading.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHead
        title="Privacy & data"
        sub="What LendLoop keeps about you, who can see it, and a copy you can take with you."
        actions={<button className="btn btn-primary btn-sm" onClick={download} disabled={busy}><Download /> {busy ? "Preparing…" : "Export my data"}</button>}
      />

      <div className="dash">
        <motion.section className="panel glass" variants={listVariants} initial="hidden" animate="show">
          <div className="panel-head"><h2 className="panel-title"><Lock size={17} /> What we store</h2></div>
          <div className="mini-list">
            {STORED.map(({ Icon, title, body }) => (
              <motion.div key={title} variants={item} className="mini" style={{ alignItems: "flex-start" }}>
                <span className="dot-icon ok"><Icon /></span>
                <div className="mini-main">
                  <div className="mini-title">{title}</div>
                  <div className="small muted" style={{ whiteSpace: "normal" }}>{body}</div>
                </div>
              </motion.div>
            ))}
          </div>
          <div className="mini-empty" style={{ marginTop: 16 }}>
            <ServerCog /> Data lives in Convex. Webhooks to n8n are HMAC-signed and carry only the fields above.
          </div>
        </motion.section>

        <section className="panel glass">
          <div className="panel-head"><h2 className="panel-title">Your recent activity</h2></div>
          {activity === undefined ? (
            <div className="skeleton mt-16" style={{ height: 120 }} />
          ) : !activity || activity.length === 0 ? (
            <div className="mini-empty"><FileClock /> Nothing yet. Changes you make show up here.</div>
          ) : (
            <div className="mini-list">
              {activity.map((a) => (
                <div key={a._id} className="mini">
                  <div className="mini-main">
                    <div className="mini-title" style={{ fontWeight: 500 }}>{a.summary}</div>
                    <div className="mini-sub"><code>{a.action}</code></div>
                  </div>
                  <span className="tiny faint" style={{ whiteSpace: "nowrap" }}>{timeAgo(a.at)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
