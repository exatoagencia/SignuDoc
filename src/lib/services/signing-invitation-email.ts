import { type Branding } from "../branding.ts";
import { formatDeadline } from "../envelope-deadline.ts";
import { escapeHtml } from "../utils/html.ts";
import { withUserEmailLegalFooter } from "./email-legal-footer.ts";
import { type TransactionalEmailMessage } from "./email.ts";

type SigningInvitationEmailInput = {
  branding: Branding;
  envelopeTitle: string;
  /** The envelope's deadline, when it has one. */
  expiresAt?: number | null;
  /**
   * Sent in Part 11 mode: the signer opens it with their own account, so
   * the email must not say no account is needed.
   */
  part11?: boolean;
  /** An approver is asked to approve, not to sign. A signer by default. */
  role?: "approver" | "signer";
  senderName: string;
  /**
   * Another signer of the envelope has the same email address, such as a
   * couple with one inbox. The email then names who it is for, in its
   * subject and its text, so each person opens their own link.
   */
  sharedAddress?: boolean;
  signerEmail: string;
  signerName: string;
  signingUrl: string;
};

/** "This request expires on …", or nothing for an envelope with no deadline. */
export function buildDeadlineLine(
  expiresAt: number | null | undefined,
): string | null {
  return typeof expiresAt === "number"
    ? `Este pedido expira em ${formatDeadline(expiresAt)}.`
    : null;
}

/** What the person is asked to do, in the invitation and the reminders. */
export function describeRequestedAction(
  role: "approver" | "signer" = "signer",
) {
  return role === "approver"
    ? {
        accountLine: "aprovar",
        linkText: "Revisar e aprovar ou rejeitar o documento",
        noun: "aprovação",
        verb: "aprovar",
      }
    : {
        accountLine: "assinar",
        linkText: "Revisar e assinar o documento",
        noun: "assinatura",
        verb: "assinar",
      };
}

/**
 * The line about accounts. An ordinary envelope needs none. A Part 11
 * envelope is opened with the signer's own account (docs/part11, SIG-01).
 */
export function buildAccountLine(
  productName: string,
  accountLine: string,
  part11 = false,
): string {
  return part11
    ? `Serão pedidos o e-mail e a senha da sua própria conta no ${productName} para ${accountLine}.`
    : `Você não precisa de conta no ${productName} para ${accountLine}.`;
}

/**
 * A subject that starts with the person's name when their address is
 * shared with another signer, so each finds their own email in the inbox.
 */
export function subjectForSigner(
  subject: string,
  signerName: string,
  sharedAddress = false,
): string {
  return sharedAddress ? `Para ${signerName}: ${subject}` : subject;
}

/** Tells people who share an address which link is whose, or nothing. */
export function buildSharedAddressLine(
  signerName: string,
  sharedAddress = false,
): string | null {
  return sharedAddress
    ? `Este link é só para ${signerName}. Quem mais usa este e-mail recebe o próprio link.`
    : null;
}

export function buildSigningInvitationEmail(
  input: SigningInvitationEmailInput,
): TransactionalEmailMessage {
  const { productName } = input.branding;
  const action = describeRequestedAction(input.role);
  const subject = subjectForSigner(
    `${input.senderName} pediu sua ${action.noun} em "${input.envelopeTitle}"`,
    input.signerName,
    input.sharedAddress,
  );
  const sharedAddressLine = buildSharedAddressLine(
    input.signerName,
    input.sharedAddress,
  );
  const deadlineLine = buildDeadlineLine(input.expiresAt);
  const accountLine = buildAccountLine(
    productName,
    action.accountLine,
    input.part11,
  );
  const textBody = [
    `Olá, ${input.signerName},`,
    "",
    `${input.senderName} enviou "${input.envelopeTitle}" para você pelo ${productName}.`,
    "",
    `${action.linkText} aqui:`,
    input.signingUrl,
    ...(sharedAddressLine ? ["", sharedAddressLine] : []),
    ...(deadlineLine ? ["", deadlineLine] : []),
    "",
    accountLine,
    "Se você receber um convite ou lembrete mais novo, use o link mais recente.",
  ].join("\n");
  const htmlBody = [
    `<p>Olá, ${escapeHtml(input.signerName)},</p>`,
    `<p>${escapeHtml(input.senderName)} enviou &ldquo;${escapeHtml(input.envelopeTitle)}&rdquo; para você pelo ${escapeHtml(productName)}.</p>`,
    `<p><a href="${escapeHtml(input.signingUrl)}">${escapeHtml(action.linkText)}</a></p>`,
    sharedAddressLine ? `<p>${escapeHtml(sharedAddressLine)}</p>` : "",
    deadlineLine ? `<p>${escapeHtml(deadlineLine)}</p>` : "",
    `<p>${escapeHtml(accountLine)}</p>`,
    "<p>Se você receber um convite ou lembrete mais novo, use o link mais recente.</p>",
  ].join("");
  const legalFooter = withUserEmailLegalFooter(
    {
      htmlBody,
      textBody,
    },
    input.branding,
  );

  return {
    htmlBody: legalFooter.htmlBody,
    subject,
    template: "signing_invitation",
    textBody: legalFooter.textBody,
    to: input.signerEmail,
  };
}
