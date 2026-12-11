import type { EnvelopeDelivery } from "./schemas/envelope.ts";
import { formatReminderInterval } from "./services/reminders.ts";
import type { EnvelopeStatus } from "./types/domain.ts";

/**
 * Explains what happened (or will happen) to copy recipients on the sender's
 * envelope detail page. Copies are only sent once every signer completes the
 * envelope.
 */
export function describeCopyRecipientDelivery(status: EnvelopeStatus): string {
  switch (status) {
    case "completed":
      return "Recebeu o documento finalizado e o certificado.";
    case "voided":
      return "Nenhuma cópia foi enviada porque este envelope foi anulado.";
    case "declined":
      return "Nenhuma cópia foi enviada porque este envelope foi recusado.";
    case "draft":
    case "sent":
      return "Recebe o documento finalizado quando todos tiverem assinado.";
  }
}

/**
 * Automatic reminder status line on the sender's envelope detail page.
 * Embedded envelopes never receive reminders from SignuDoc.
 */
export function describeAutomaticReminders(input: {
  delivery?: EnvelopeDelivery;
  reminderIntervalDays: number | null;
}): string {
  if (input.delivery === "embedded") {
    return "O SignuDoc não envia lembretes automáticos para envelopes incorporados.";
  }

  return input.reminderIntervalDays === null
    ? "Lembretes automáticos desligados."
    : `Lembretes automáticos: ${formatReminderInterval(input.reminderIntervalDays).toLowerCase()}.`;
}

/** Whether the sender can open and save an automatic reminder schedule. */
export function canEditAutomaticReminders(input: {
  delivery?: EnvelopeDelivery;
  isOwnEnvelope: boolean;
}): boolean {
  return input.isOwnEnvelope && input.delivery !== "embedded";
}

/**
 * Deadline banner text on the sender's envelope detail page while the
 * envelope is out for signature. The sentence comes back in parts with the
 * deadline itself as one part, so the page can write that moment in the
 * reader's own time zone.
 */
export function describeEnvelopeDeadline<Time>(input: {
  delivery?: EnvelopeDelivery;
  expired: boolean;
  expiresAt: Time | null;
}): Array<string | Time> {
  if (input.expiresAt === null) {
    return ["Sem prazo. Cada link de assinatura vale por sete dias."];
  }

  if (input.expired) {
    return [
      "Expirou em ",
      input.expiresAt,
      input.delivery === "embedded"
        ? ". Ninguém pode assinar até você definir um novo prazo e seu app pedir um novo link de assinatura."
        : ". Ninguém pode assinar até você definir um novo prazo.",
    ];
  }

  return ["Expira em ", input.expiresAt, "."];
}

/**
 * Recovery explanation inside the Set/Change deadline dialog. Embedded links
 * keep their own short lifetime and never revive after expiry.
 */
export function describeDeadlineDialogNote(input: {
  delivery?: EnvelopeDelivery;
  expired: boolean;
}): string {
  if (input.delivery === "embedded") {
    return input.expired
      ? "O novo prazo conta a partir de agora. Os links de assinatura incorporada anteriores continuam expirados, então seu app precisará pedir um novo link."
      : "O novo prazo conta a partir de agora. Os links de assinatura incorporada existentes mantêm a própria validade; seu app pode pedir um novo link até o novo prazo.";
  }

  return input.expired
    ? "O novo prazo conta a partir de agora. O link de assinatura já enviado volta a funcionar."
    : "O novo prazo conta a partir de agora. O link de assinatura já enviado continua funcionando até lá.";
}
