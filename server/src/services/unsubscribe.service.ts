import type { EmailDetail } from "./gmail.service.js";

export function buildUnsubscribeAssistant(email: EmailDetail) {
  const headerLinks = parseListUnsubscribe(email.listUnsubscribe);
  const bodyHints = parseBodyLinks(email.body);

  return {
    messageId: email.id,
    sender: email.from,
    subject: email.subject,
    availableActions: headerLinks,
    bodyHints,
    recommendation:
      headerLinks.length > 0
        ? "Use the HTTP unsubscribe link from the List-Unsubscribe header when available. Mailto unsubscribe can be opened manually."
        : "No standard List-Unsubscribe header was found. Review body links before unsubscribing."
  };
}

function parseListUnsubscribe(header: string) {
  const matches = header.match(/<([^>]+)>/g) ?? [];
  return matches.map((match) => {
    const value = match.slice(1, -1);
    return {
      type: value.startsWith("mailto:") ? "mailto" : "url",
      value
    };
  });
}

function parseBodyLinks(body: string) {
  const matches = body.match(/https?:\/\/[^\s")']*unsubscribe[^\s")']*/gi) ?? [];
  return [...new Set(matches)].slice(0, 5);
}
