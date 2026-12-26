import nodemailer from "nodemailer";

export interface SelectionNotice {
  selectedKind: "trainer" | "player";
  selectedName: string;
  selectedDetails: string;
  recipientEmail: string | null;
  userName: string;
  userEmail: string | null;
  userPhone: string | null;
  userLocation: string | null;
}

function requiredSetting(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not configured.`);
  return value;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

function createSmtpTransporter() {
  const host = requiredSetting("SMTP_HOST");
  const port = Number(requiredSetting("SMTP_PORT"));
  const user = requiredSetting("SMTP_USER");
  const pass = requiredSetting("SMTP_PASS");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("SMTP_PORT must be a valid port number.");
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE?.toLowerCase() === "true",
    auth: { user, pass },
  });
}

export async function sendSelectionNotice(notice: SelectionNotice): Promise<void> {
  const from = requiredSetting("SMTP_FROM");

  // Test mode is the safe default: selection messages can only reach the configured test inbox.
  const testMode = process.env.SELECTION_TEST_MODE?.trim().toLowerCase() !== "false";
  const to = testMode
    ? requiredSetting("SELECTION_TEST_RECIPIENT")
    : notice.recipientEmail?.trim();
  if (!to) throw new Error("No email address is available for this profile.");

  const kindLabel = notice.selectedKind === "trainer" ? "training" : "playing";
  const subject = `A player selected you for ${kindLabel}`;
  const fields = [
    ["Name", notice.userName],
    ["Email", notice.userEmail || "Not provided"],
    ["Phone", notice.userPhone || "Not provided"],
    ["Location", notice.userLocation || "Not provided"],
    [notice.selectedKind === "trainer" ? "Training focus" : "Sport", notice.selectedDetails],
  ] as const;
  const text = [
    `Hello ${notice.selectedName},`,
    "",
    notice.selectedKind === "trainer"
      ? "A player selected you as their trainer. Here are their details:"
      : "A player selected you as a play partner. Here are their details:",
    "",
    ...fields.map(([label, value]) => `${label}: ${value}`),
    "",
    "You can follow up with them to arrange the next steps.",
  ].join("\n");
  const html = `<p>Hello ${escapeHtml(notice.selectedName)},</p><p>${notice.selectedKind === "trainer" ? "A player selected you as their trainer." : "A player selected you as a play partner."} Here are their details:</p><table>${fields.map(([label, value]) => `<tr><th align="left" style="padding:4px 12px 4px 0">${escapeHtml(label)}</th><td style="padding:4px 0">${escapeHtml(value)}</td></tr>`).join("")}</table><p>You can follow up with them to arrange the next steps.</p>`;

  const transporter = createSmtpTransporter();

  await transporter.sendMail({
    from,
    to,
    replyTo: notice.userEmail || undefined,
    subject,
    text,
    html,
  });
}

export interface ContactMessageNotice {
  fromName: string;
  fromEmail: string;
  subjectLabel: string;
  message: string;
}

/**
 * Delivers a Contact Us form submission to the support inbox.
 * Recipient resolution: SUPPORT_EMAIL, then the existing
 * SELECTION_TEST_RECIPIENT (test inbox), then SMTP_FROM.
 */
export async function sendContactMessage(notice: ContactMessageNotice): Promise<void> {
  const from = requiredSetting("SMTP_FROM");
  const to =
    process.env.SUPPORT_EMAIL?.trim() ||
    process.env.SELECTION_TEST_RECIPIENT?.trim() ||
    from;

  const subject = `[Let's Play] ${notice.subjectLabel} — message from ${notice.fromName}`;
  const text = [
    `New Contact Us message`,
    ``,
    `Name: ${notice.fromName}`,
    `Email: ${notice.fromEmail}`,
    `Subject: ${notice.subjectLabel}`,
    ``,
    notice.message,
    ``,
    `Reply to this email to answer ${notice.fromName}.`,
  ].join("\n");
  const html = `<p><strong>New Contact Us message</strong></p><table>${[
    ["Name", notice.fromName],
    ["Email", notice.fromEmail],
    ["Subject", notice.subjectLabel],
  ]
    .map(([label, value]) => `<tr><th align="left" style="padding:4px 12px 4px 0">${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`)
    .join("")}</table><p style="white-space:pre-line">${escapeHtml(notice.message)}</p><p>Reply to this email to answer ${escapeHtml(notice.fromName)}.</p>`;

  const transporter = createSmtpTransporter();
  await transporter.sendMail({
    from,
    to,
    replyTo: notice.fromEmail,
    subject,
    text,
    html,
  });
}
