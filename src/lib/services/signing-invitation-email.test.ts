import assert from "node:assert/strict";
import { test } from "node:test";

import { HOSTED_BRANDING } from "../branding.ts";
import {
  buildAccountLine,
  buildSharedAddressLine,
  buildSigningInvitationEmail,
  subjectForSigner,
} from "./signing-invitation-email.ts";

// The legal footer links to pages on this site.
process.env.APP_URL ??= "https://sign.example.test";

const invitation = (part11?: boolean) =>
  buildSigningInvitationEmail({
    branding: { ...HOSTED_BRANDING, productName: "Harbour Records" },
    envelopeTitle: "Batch record",
    part11,
    senderName: "Ada Admin",
    signerEmail: "pat@example.com",
    signerName: "Pat Signer",
    signingUrl: "https://sign.example.com/sign/token",
  });

test("an ordinary invitation says no account is needed (issue #232)", () => {
  const message = invitation();

  assert.match(
    message.textBody,
    /Você não precisa de conta no Harbour Records para assinar\./,
  );
  assert.match(
    message.htmlBody ?? "",
    /<p>Você não precisa de conta no Harbour Records para assinar\.<\/p>/,
  );
});

test("a Part 11 invitation asks for the signer's own account (issue #232)", () => {
  const message = invitation(true);
  const expected =
    "Serão pedidos o e-mail e a senha da sua própria conta no Harbour Records para assinar.";

  assert.ok(!message.textBody.includes("não precisa"));
  assert.ok(!(message.htmlBody ?? "").includes("não precisa"));
  assert.ok(message.textBody.includes(expected));
  assert.ok((message.htmlBody ?? "").includes(`<p>${expected}</p>`));
});

test("the account line follows the requested action", () => {
  assert.equal(
    buildAccountLine("SignuDoc", "aprovar"),
    "Você não precisa de conta no SignuDoc para aprovar.",
  );
  assert.equal(
    buildAccountLine("SignuDoc", "assinar", true),
    "Serão pedidos o e-mail e a senha da sua própria conta no SignuDoc para assinar.",
  );
});

test("an invitation to an address another signer shares names who it is for", () => {
  const shared = buildSigningInvitationEmail({
    branding: { ...HOSTED_BRANDING, productName: "Harbour Records" },
    envelopeTitle: "Loan agreement",
    senderName: "Ada Admin",
    sharedAddress: true,
    signerEmail: "lee.family@example.com",
    signerName: "Sam Lee",
    signingUrl: "https://sign.example.com/sign/token",
  });
  const line =
    "Este link é só para Sam Lee. Quem mais usa este e-mail recebe o próprio link.";

  assert.equal(
    shared.subject,
    'Para Sam Lee: Ada Admin pediu sua assinatura em "Loan agreement"',
  );
  assert.ok(shared.textBody.includes(line));
  assert.ok((shared.htmlBody ?? "").includes(`<p>${line}</p>`));

  // An address nobody else has gets the invitation as before.
  const ordinary = invitation();

  assert.equal(
    ordinary.subject,
    'Ada Admin pediu sua assinatura em "Batch record"',
  );
  assert.ok(!ordinary.textBody.includes("shares this email address"));
});

test("a subject names the signer only when their address is shared", () => {
  assert.equal(
    subjectForSigner('Your code for "Lease"', "Ann", true),
    'Para Ann: Your code for "Lease"',
  );
  assert.equal(
    subjectForSigner('Your code for "Lease"', "Ann", false),
    'Your code for "Lease"',
  );
  assert.equal(
    subjectForSigner('Your code for "Lease"', "Ann"),
    'Your code for "Lease"',
  );
  assert.equal(buildSharedAddressLine("Ann"), null);
});
