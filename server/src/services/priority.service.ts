import type { UserDocument } from "../models/User.js";
import { analyzeEmail } from "./ai.service.js";
import { listEmails } from "./gmail.service.js";

export async function getPriorityInbox(user: UserDocument) {
  const recent = await listEmails(user, { mailbox: "inbox", maxResults: 25 });
  const analyzed = await Promise.all(
    recent.emails.map(async (email) => ({
      email,
      analysis: await analyzeEmail(email)
    }))
  );

  return analyzed
    .sort((a, b) => b.analysis.priority - a.analysis.priority)
    .map((item) => ({
      ...item.email,
      priority: item.analysis.priority,
      urgent: item.analysis.urgent,
      category: item.analysis.category,
      safeToDelete: item.analysis.safeToDelete,
      deletionReason: item.analysis.deletionReason
    }));
}
