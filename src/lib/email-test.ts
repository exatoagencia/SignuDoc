import type { EmailStatus } from "./email-status.ts";
import {
  extractEmailAddress,
  isResendTestSender,
} from "./services/email-addresses.ts";
import { currentSmtpRoute } from "./services/email-smtp.ts";
import {
  createEmailService,
  resolveEmailAddresses,
  resolveEmailDriver,
  type EmailService,
} from "./services/email.ts";
import { withUserEmailLegalFooter } from "./services/email-legal-footer.ts";
import { getBranding, getSettings, markEmailReady } from "./settings.ts";
import { type EnvSource } from "./utils/env.ts";
import { escapeHtml } from "./utils/html.ts";

export type TestEmailResult =
  { sent: true; to: string } | { sent: false; message: string };

type SendTestEmailInput = {
  emailService?: EmailService;
  env?: EnvSource;
  name: string;
  to: string;
};

/**
 * Sends the administrator a message through the real email setup, so they
 * can see it arrive. A failure comes back with the mail provider's own
 * words, which usually say exactly what is wrong.
 */
export async function sendTestEmail({
  emailService,
  env = process.env,
  name,
  to,
}: SendTestEmailInput): Promise<TestEmailResult> {
  try {
    const branding = await getBranding(env);
    const { productName } = branding;
    const textBody = [
      `Olá, ${name},`,
      "",
      `Esta é uma mensagem de teste do ${productName}. Se você está lendo, o e-mail está funcionando.`,
    ].join("\n");
    const htmlBody = [
      `<p>Olá, ${escapeHtml(name)},</p>`,
      `<p>Esta é uma mensagem de teste do ${escapeHtml(productName)}. Se você está lendo, o e-mail está funcionando.</p>`,
    ].join("");
    const content = withUserEmailLegalFooter(
      { htmlBody, textBody },
      branding,
      env,
    );

    // Which sender this test is about to prove, noted before it is sent:
    // an administrator may save a different one while it is on its way.
    const testedSettings = await getSettings(env);
    const { senderAddress: testedSender } = await resolveEmailAddresses(env);

    await (emailService ?? createEmailService({ env })).send({
      htmlBody: content.htmlBody,
      subject: `E-mail de teste do ${productName}`,
      template: "test_email",
      textBody: content.textBody,
      to,
    });

    // A message accepted from the organization's own address means that
    // address's domain is verified, even when the API key is not allowed to
    // say so. The shared test address proves nothing: it only ever reaches
    // the owner of the Resend account.
    if (!isResendTestSender(testedSender)) {
      await markEmailReady(true, {
        ...testedSettings,
        // For SMTP, what got through is this server and login as much as
        // the sender; the status page asks for a new test when they change.
        via:
          resolveEmailDriver(env) === "smtp"
            ? currentSmtpRoute(env, extractEmailAddress(testedSender))
            : null,
      });
    }

    return { sent: true, to };
  } catch (error) {
    return {
      message:
        error instanceof Error && error.message
          ? error.message
          : "Não foi possível enviar o e-mail de teste.",
      sent: false,
    };
  }
}

/**
 * What the settings route answers a test with. A failed test is an answer,
 * not a server error: the provider's own words are in `test.message`, and the
 * page shows them. The status is always 200 because a reverse proxy such as
 * Cloudflare replaces an origin 502 with its own HTML page, and the page
 * then can only say "Something went wrong" instead of why the send was
 * refused.
 */
export function testEmailReply(
  status: EmailStatus,
  test: TestEmailResult,
): { body: { status: EmailStatus; test: TestEmailResult }; httpStatus: 200 } {
  return { body: { status, test }, httpStatus: 200 };
}
