import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildSignerPrivacyNotice,
  buildSignerPrivacyProcessorsText,
  resolveSignerPrivacyDeployment,
  resolveSignerPrivacyPage,
  type SignerPrivacySettings,
} from "./signer-privacy.ts";

const baseSettings: SignerPrivacySettings = {
  hosted: false,
  organizationName: "Acme Documents",
  privacyUrl: null,
  retentionDays: null,
  supportAddress: "help@example.test",
};

test("resolveSignerPrivacyDeployment detects hosting and storage combinations", () => {
  assert.deepEqual(resolveSignerPrivacyDeployment({}), {
    hosting: "self-hosted",
    storage: "local",
  });
  assert.deepEqual(
    resolveSignerPrivacyDeployment({ STORAGE_DRIVER: "local" }),
    {
      hosting: "self-hosted",
      storage: "local",
    },
  );
  assert.deepEqual(
    resolveSignerPrivacyDeployment({
      BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_secret",
      STORAGE_DRIVER: "local",
    }),
    {
      hosting: "self-hosted",
      storage: "local",
    },
  );
  assert.deepEqual(
    resolveSignerPrivacyDeployment({
      BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_secret",
    }),
    {
      hosting: "self-hosted",
      storage: "blob",
    },
  );
  assert.deepEqual(
    resolveSignerPrivacyDeployment({ BLOB_STORE_ID: "store_123" }),
    {
      hosting: "self-hosted",
      storage: "blob",
    },
  );
  assert.deepEqual(
    resolveSignerPrivacyDeployment({ STORAGE_DRIVER: " Blob " }),
    {
      hosting: "self-hosted",
      storage: "blob",
    },
  );
  assert.deepEqual(resolveSignerPrivacyDeployment({ VERCEL: "1" }), {
    hosting: "vercel",
    storage: "blob",
  });
  assert.deepEqual(
    resolveSignerPrivacyDeployment({
      BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_secret",
      VERCEL: "1",
    }),
    {
      hosting: "vercel",
      storage: "blob",
    },
  );
  assert.deepEqual(
    resolveSignerPrivacyDeployment({ STORAGE_DRIVER: "local", VERCEL: "1" }),
    {
      hosting: "vercel",
      storage: "local",
    },
  );
});

test("resolveSignerPrivacyDeployment falls back cleanly when STORAGE_DRIVER is unrecognized", () => {
  assert.deepEqual(resolveSignerPrivacyDeployment({ STORAGE_DRIVER: "r2" }), {
    hosting: "self-hosted",
    storage: "local",
  });
  assert.deepEqual(
    resolveSignerPrivacyDeployment({
      BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_secret",
      STORAGE_DRIVER: "r2",
    }),
    {
      hosting: "self-hosted",
      storage: "blob",
    },
  );
  assert.deepEqual(
    resolveSignerPrivacyDeployment({ STORAGE_DRIVER: "r2", VERCEL: "1" }),
    {
      hosting: "vercel",
      storage: "blob",
    },
  );
});

test("self-hosted local-storage notice describes the organization's own host and storage without naming Vercel or Neon", () => {
  const notice = buildSignerPrivacyNotice(baseSettings, {});

  assert.deepEqual(notice.deployment, {
    hosting: "self-hosted",
    storage: "local",
  });
  assert.equal(notice.organizationSubject, "Acme Documents");
  assert.deepEqual(notice.contact, {
    address: "help@example.test",
    href: "mailto:help@example.test",
  });
  assert.doesNotMatch(notice.processors, /Vercel|Neon/);
  assert.match(
    notice.processors,
    /Acme Documents hospeda este site e guarda os documentos no próprio armazenamento, junto do banco de dados/,
  );
  assert.match(notice.processors, /provedor de e-mail \(Resend\)/);
  assert.match(
    notice.processors,
    /tratam suas informações para Acme Documents/,
  );
  assert.match(notice.processors, /EU-US Data Privacy Framework/);

  // Explicit STORAGE_DRIVER=local still avoids Vercel Blob even if Blob creds exist.
  const explicitLocal = buildSignerPrivacyNotice(baseSettings, {
    BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_secret",
    STORAGE_DRIVER: "local",
  });

  assert.equal(explicitLocal.processors, notice.processors);
});

test("self-hosted notice with Vercel Blob names Vercel Blob for storage but not Vercel as host", () => {
  const notice = buildSignerPrivacyNotice(baseSettings, {
    BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_secret",
  });

  assert.deepEqual(notice.deployment, {
    hosting: "self-hosted",
    storage: "blob",
  });
  assert.doesNotMatch(notice.processors, /hosting provider \(Vercel\)|Neon/);
  assert.match(
    notice.processors,
    /Acme Documents hospeda este site junto do banco de dados/,
  );
  assert.match(notice.processors, /armazenamento de arquivos \(Vercel Blob\)/);
  assert.match(notice.processors, /provedor de e-mail \(Resend\)/);
  assert.match(
    notice.processors,
    /tratam suas informações para Acme Documents/,
  );
});

test("Vercel + Vercel Blob notice names Vercel, Neon, Vercel Blob and Resend", () => {
  const notice = buildSignerPrivacyNotice(baseSettings, { VERCEL: "1" });

  assert.deepEqual(notice.deployment, {
    hosting: "vercel",
    storage: "blob",
  });
  assert.match(notice.processors, /tratam essas informações para Acme Documents:/);
  assert.match(notice.processors, /provedor de hospedagem \(Vercel\)/);
  assert.match(notice.processors, /provedor de banco de dados \(como o Neon\)/);
  assert.match(notice.processors, /armazenamento de arquivos \(Vercel Blob\)/);
  assert.match(notice.processors, /provedor de e-mail \(Resend\)/);
});

test("Vercel deployment with explicit STORAGE_DRIVER=local does not attribute storage to Vercel Blob", () => {
  const text = buildSignerPrivacyProcessorsText("Acme Documents", {
    hosting: "vercel",
    storage: "local",
  });

  assert.match(text, /provedor de hospedagem \(Vercel\)/);
  assert.doesNotMatch(text, /Vercel Blob/);
  assert.match(text, /armazenamento de arquivos configurado/);
});

test("blank or unset organization name reads grammatically across all deployment combinations", () => {
  for (const env of [
    {},
    { BLOB_STORE_ID: "store_123" },
    { VERCEL: "1" },
  ] as const) {
    const notice = buildSignerPrivacyNotice(
      { ...baseSettings, organizationName: "   " },
      env,
    );

    assert.equal(
      notice.organizationSubject,
      "A organização que administra este site",
    );
    assert.equal(
      notice.organizationObject,
      "a organização que administra este site",
    );
    assert.match(
      notice.description,
      /^A organização que administra este site usa este site/,
    );
    assert.match(
      notice.rights,
      /^Você pode pedir a organização que administra este site uma cópia/,
    );
    assert.doesNotMatch(notice.processors, /runs this site hosts this site/);
    assert.doesNotMatch(notice.processors, /for The organization/);
  }

  const localUnnamed = buildSignerPrivacyNotice(
    { ...baseSettings, organizationName: null },
    {},
  );
  assert.doesNotMatch(localUnnamed.processors, /Vercel|Neon/);
  assert.match(
    localUnnamed.processors,
    /A organização que administra este site o hospeda e guarda os documentos no próprio armazenamento, junto do banco de dados/,
  );
  assert.match(localUnnamed.processors, /tratam suas informações para ela\./);

  const blobUnnamed = buildSignerPrivacyNotice(
    { ...baseSettings, organizationName: null },
    { BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_secret" },
  );
  assert.doesNotMatch(blobUnnamed.processors, /provedor de hospedagem \(Vercel\)/);
  assert.match(
    blobUnnamed.processors,
    /A organização que administra este site o hospeda junto do banco de dados/,
  );
  assert.match(blobUnnamed.processors, /armazenamento de arquivos \(Vercel Blob\)/);
  assert.match(blobUnnamed.processors, /tratam suas informações para ela\./);
});

test("resolveSignerPrivacyPage redirects in hosted mode and when a custom privacy URL is set", () => {
  assert.deepEqual(
    resolveSignerPrivacyPage(baseSettings, { HOSTED_MODE: "1" }),
    { destination: "/privacy", kind: "redirect" },
  );
  assert.deepEqual(
    resolveSignerPrivacyPage(
      { ...baseSettings, privacyUrl: "https://example.org/privacy" },
      { HOSTED_MODE: "true" },
    ),
    { destination: "/privacy", kind: "redirect" },
  );
  assert.deepEqual(
    resolveSignerPrivacyPage({ ...baseSettings, hosted: true }, {}),
    { destination: "/privacy", kind: "redirect" },
  );
  assert.deepEqual(
    resolveSignerPrivacyPage(
      { ...baseSettings, privacyUrl: " https://example.org/privacy " },
      {},
    ),
    { destination: "https://example.org/privacy", kind: "redirect" },
  );

  const resolved = resolveSignerPrivacyPage(
    { ...baseSettings, privacyUrl: "   " },
    {},
  );
  assert.equal(resolved.kind, "notice");
  assert.doesNotMatch(resolved.notice.processors, /Vercel/);
});

test("buildSignerPrivacyNotice formats retention and support contact from settings", () => {
  const timed = buildSignerPrivacyNotice(
    {
      ...baseSettings,
      retentionDays: 90,
      supportAddress: "Acme Support <support@acme.example>",
    },
    {},
  );

  assert.equal(
    timed.retention,
    "Documentos finalizados e suas trilhas de auditoria são excluídos 90 dias depois de finalizados.",
  );
  assert.deepEqual(timed.contact, {
    address: "support@acme.example",
    href: "mailto:support@acme.example",
  });

  const indefinite = buildSignerPrivacyNotice(
    { ...baseSettings, retentionDays: null, supportAddress: null },
    {},
  );

  assert.match(
    indefinite.retention,
    /guardados até a organização excluí-los/,
  );
  assert.equal(indefinite.contact, null);
});

test("an install that sends through SMTP does not name Resend", () => {
  const deployment = resolveSignerPrivacyDeployment({
    SMTP_HOST: "smtp.example.test",
  });

  assert.deepEqual(deployment, {
    email: "smtp",
    hosting: "self-hosted",
    storage: "local",
  });
  assert.doesNotMatch(
    buildSignerPrivacyProcessorsText("Acme Documents", deployment),
    /Resend/,
  );
  assert.equal(
    resolveSignerPrivacyDeployment({
      EMAIL_DRIVER: "resend",
      SMTP_HOST: "smtp.example.test",
    }).email,
    undefined,
  );
  // Resend set up as well, with no driver chosen: Resend sends, so it is named.
  assert.equal(
    resolveSignerPrivacyDeployment({
      RESEND_API_KEY: "re_test",
      SMTP_HOST: "smtp.example.test",
    }).email,
    undefined,
  );
});

test("a Vercel install that sends through SMTP does not name Resend", () => {
  const text = buildSignerPrivacyProcessorsText("Acme Documents", {
    email: "smtp",
    hosting: "vercel",
    storage: "blob",
  });

  assert.match(text, /provedor de e-mail dela/);
  assert.doesNotMatch(text, /Resend/);
});

test("an Azure Blob Storage install names Azure storage, not Vercel Blob", () => {
  const env = {
    AZURE_STORAGE_ACCOUNT_URL: "https://acct.blob.core.windows.net",
    STORAGE_DRIVER: "azure",
  };
  const deployment = resolveSignerPrivacyDeployment(env);

  assert.deepEqual(deployment, { hosting: "self-hosted", storage: "azure" });

  const text = buildSignerPrivacyProcessorsText("Acme Documents", deployment);

  assert.match(text, /armazenamento Microsoft Azure/);
  assert.doesNotMatch(text, /Vercel/);
});

test("an Azure install that sends through SMTP names neither Resend nor Vercel", () => {
  const deployment = resolveSignerPrivacyDeployment({
    AZURE_STORAGE_ACCOUNT_URL: "https://acct.blob.core.windows.net",
    SMTP_HOST: "smtp.example.test",
    STORAGE_DRIVER: "azure",
  });

  assert.deepEqual(deployment, {
    email: "smtp",
    hosting: "self-hosted",
    storage: "azure",
  });

  const text = buildSignerPrivacyProcessorsText("Acme Documents", deployment);

  assert.match(text, /armazenamento Microsoft Azure/);
  assert.match(text, /provedor de e-mail dela/);
  assert.doesNotMatch(text, /Resend|Vercel/);
});
