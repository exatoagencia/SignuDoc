"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";

import { FieldShell, ShellButton } from "@/components/shared/form-shell";
import { ApiKeysPanel } from "@/components/settings/api-keys-panel";
import { BrandingPanel } from "@/components/settings/branding-panel";
import { EmbeddingPanel } from "@/components/settings/embedding-panel";
import { Part11Panel } from "@/components/settings/part11-panel";
import { PeoplePanel } from "@/components/settings/people-panel";
import { SecurityPanel } from "@/components/settings/security-panel";
import { SignerDataPanel } from "@/components/settings/signer-data-panel";
import { TeamsPanel } from "@/components/settings/teams-panel";
import { WebhooksPanel } from "@/components/settings/webhooks-panel";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  CUSTOM_DISCLOSURE_LEGAL_NOTE,
  CUSTOM_DISCLOSURE_NOTICE,
  tidyDisclosureText,
} from "@/lib/consent-disclosure-notice";
import type { EmailDnsRecord, EmailStatus } from "@/lib/email-status";
import type {
  OrganizationSettingsField,
  OrganizationSettingsView,
} from "@/lib/organization-settings";
import type { SignupMode } from "@/lib/signup-policy";

// The administrator's part of Settings: what the install is called, who can
// sign up, where email comes from, and whether email works yet.

const GENERIC_ERROR_MESSAGE = "Algo deu errado. Tente novamente.";
const RESEND_DOMAINS_URL = "https://resend.com/domains";
const RESEND_MARKETPLACE_URL = "https://vercel.com/marketplace/resend";

type OrganizationSettingsProps = {
  initialSettings: OrganizationSettingsView;
};

type FormErrors = Partial<Record<OrganizationSettingsField, string>>;

type Feedback = {
  message: string;
  tone: "error" | "success";
} | null;

type SettingsResponse = {
  error?: string;
  fieldErrors?: FormErrors;
  settings?: OrganizationSettingsView;
} | null;

type EmailResponse = {
  error?: string;
  status?: EmailStatus;
  test?: { sent: true; to: string } | { sent: false; message: string };
} | null;

type EmailAction = "add_domain" | "recheck" | "send_test";

const consentTimingOptions: Array<{
  atFinish: boolean;
  description: string;
  label: string;
}> = [
  {
    atFinish: false,
    description:
      "Os signatários concordam antes de o documento abrir. Escolha esta opção se você envia a consumidores algo que a lei exige por escrito, como avisos de empréstimo ou seguro.",
    label: "Antes de verem o documento",
  },
  {
    atFinish: true,
    description:
      "Os signatários abrem o documento direto e concordam na janela de conclusão, logo antes de assinar. Aprovadores, envelopes Parte 11 e assinaturas com certificado ainda concordam primeiro.",
    label: "Quando terminam de assinar",
  },
];

const signupModeOptions: Array<{
  description: string;
  label: string;
  value: SignupMode;
}> = [
  {
    description:
      "Só pessoas com e-mail em um dos seus domínios podem criar conta.",
    label: "Pessoas da minha organização",
    value: "domains",
  },
  {
    description: "Ninguém novo pode criar conta.",
    label: "Ninguém",
    value: "closed",
  },
  {
    description: "Qualquer pessoa que encontrar este site pode criar conta.",
    label: "Qualquer pessoa",
    value: "open",
  },
];

export function OrganizationSettings({
  initialSettings,
}: OrganizationSettingsProps) {
  const router = useRouter();
  const [values, setValues] = useState(initialSettings);
  const [errors, setErrors] = useState<FormErrors>({});
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [isSaving, setIsSaving] = useState(false);
  // Bumped after a save, so the email panel looks again: a new sender
  // address means a different domain to check.
  const [emailRevision, setEmailRevision] = useState(0);
  // The disclosure as last saved, to tell whether a save changes it.
  const [savedConsentDisclosure, setSavedConsentDisclosure] = useState(
    initialSettings.consentDisclosure,
  );
  const [isDisclosureNoticeOpen, setIsDisclosureNoticeOpen] = useState(false);

  function handleChange(field: OrganizationSettingsField) {
    return (event: ChangeEvent<HTMLInputElement>) => {
      const nextValue = event.target.value;

      setValues((currentValues) => ({ ...currentValues, [field]: nextValue }));
      setErrors((currentErrors) => ({ ...currentErrors, [field]: undefined }));
      setFeedback(null);
    };
  }

  function setConsentDisclosure(consentDisclosure: string) {
    setValues((currentValues) => ({ ...currentValues, consentDisclosure }));
    setErrors((currentErrors) => ({
      ...currentErrors,
      consentDisclosure: undefined,
    }));
    setFeedback(null);
  }

  function handleBrandColorChange(brandColor: string) {
    setValues((currentValues) => ({ ...currentValues, brandColor }));
    setErrors((currentErrors) => ({ ...currentErrors, brandColor: undefined }));
    setFeedback(null);
  }

  function handleSignupModeChange(signupMode: SignupMode) {
    setValues((currentValues) => ({ ...currentValues, signupMode }));
    setErrors((currentErrors) => ({
      ...currentErrors,
      allowedEmailDomains: undefined,
      signupMode: undefined,
    }));
    setFeedback(null);
  }

  /**
   * Whether saving puts the administrator's own words in place of what
   * signers read now, which needs them to agree to the notice first. Going
   * back to the standard text, or saving the same words again, does not.
   */
  function savingChangesToOwnDisclosure(): boolean {
    const next = tidyDisclosureText(values.consentDisclosure);

    return (
      !values.hosted &&
      next.length > 0 &&
      next !== tidyDisclosureText(values.defaultConsentDisclosure) &&
      next !== tidyDisclosureText(savedConsentDisclosure)
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSaving) {
      return;
    }

    if (savingChangesToOwnDisclosure()) {
      setIsDisclosureNoticeOpen(true);
      return;
    }

    void saveSettings(false);
  }

  async function saveSettings(disclosureNoticeAgreed: boolean) {
    setIsDisclosureNoticeOpen(false);
    setErrors({});
    setFeedback(null);
    setIsSaving(true);

    try {
      const response = await fetch("/api/admin/settings", {
        body: JSON.stringify({
          allowedEmailDomains: values.allowedEmailDomains,
          brandColor: values.brandColor,
          consentAtFinish: values.consentAtFinish,
          consentDisclosure: values.consentDisclosure,
          consentDisclosureAcknowledged: disclosureNoticeAgreed,
          organizationName: values.organizationName,
          privacyUrl: values.privacyUrl,
          retentionDays: values.retentionDays,
          senderAddress: values.senderAddress,
          signupMode: values.signupMode,
          supportAddress: values.supportAddress,
          termsUrl: values.termsUrl,
        }),
        headers: { "content-type": "application/json" },
        method: "PUT",
      });
      const payload = (await response
        .json()
        .catch(() => null)) as SettingsResponse;

      if (!response.ok || !payload?.settings) {
        setErrors(payload?.fieldErrors ?? {});
        setFeedback({
          message: payload?.error ?? GENERIC_ERROR_MESSAGE,
          tone: "error",
        });
        return;
      }

      setValues(payload.settings);
      setSavedConsentDisclosure(payload.settings.consentDisclosure);
      setEmailRevision((revision) => revision + 1);
      setFeedback({ message: "Configurações da organização salvas.", tone: "success" });
      // The header and the accent color come from the layout around this
      // page, which only looks them up again when asked to.
      router.refresh();
    } catch {
      setFeedback({ message: GENERIC_ERROR_MESSAGE, tone: "error" });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section
      className="panel scroll-mt-6 p-6 sm:p-8"
      data-animate="enter"
      data-animate-delay="2"
      id="organization"
    >
      <div className="space-y-8">
        <div className="space-y-2">
          <p className="section-eyebrow">Administrador</p>
          <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-(--fg)">
            Organização
          </h2>
          <p className="max-w-2xl text-sm leading-6 text-(--secondary)">
            Estas configurações valem para todos que usam este site. Só você, administrador, pode vê-las e alterá-las.
          </p>
        </div>

        {feedback ? (
          <p
            className={`notice ${
              feedback.tone === "success" ? "notice-success" : "notice-danger"
            }`}
            role={feedback.tone === "error" ? "alert" : "status"}
          >
            {feedback.message}
          </p>
        ) : null}

        <form className="space-y-8" noValidate onSubmit={handleSubmit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <FieldShell
              disabled={isSaving}
              error={errors.organizationName}
              helper="Aparece no topo e em todo e-mail que este site envia."
              label="Nome da organização"
              name="organization-name"
              onChange={handleChange("organizationName")}
              readOnly={false}
              value={values.organizationName}
            />
          </div>

          {/* The hosted service runs under its own name, mark and color. */}
          {!values.hosted ? (
            <BrandingPanel
              brandColor={values.brandColor}
              brandColorError={errors.brandColor}
              disabled={isSaving}
              logoUrl={values.logoUrl}
              onBrandColorChange={handleBrandColorChange}
              onLogoChange={(logoUrl) =>
                setValues((currentValues) => ({ ...currentValues, logoUrl }))
              }
            />
          ) : null}

          <fieldset className="space-y-4 border-t border-(--border) pt-8">
            <legend className="float-left mb-4 w-full text-lg font-extrabold tracking-[-0.02em] text-(--fg)">
              Quem pode criar conta
            </legend>
            <p className="clear-both max-w-2xl text-sm leading-6 text-(--secondary)">
              {values.part11Mode
                ? "O modo Parte 11 está ligado, então isto vale também para signatários. Um envelope Parte 11 só vai para quem tem conta aqui e teve a identidade confirmada por um administrador em Pessoas, então escolha uma regra que permita às pessoas para quem você envia criar uma conta."
                : "Isto vale para quem envia documentos. Quem recebe um documento para assinar não precisa de conta."}
            </p>
            <div className="space-y-3">
              {signupModeOptions.map((option) => (
                <label
                  className="flex cursor-pointer items-start gap-3 rounded-2xl bg-(--surface) px-4 py-3.5 ring-2 ring-transparent transition has-[:checked]:bg-(--accent-softer) has-[:checked]:ring-(--accent)"
                  key={option.value}
                >
                  <input
                    checked={values.signupMode === option.value}
                    className="mt-1 size-4 accent-(--accent)"
                    disabled={isSaving}
                    name="signup-mode"
                    onChange={() => handleSignupModeChange(option.value)}
                    type="radio"
                    value={option.value}
                  />
                  <span className="space-y-1">
                    <span className="block text-sm font-bold text-(--fg)">
                      {option.label}
                    </span>
                    <span className="block text-sm leading-6 text-(--secondary)">
                      {option.description}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            {values.signupMode === "domains" || errors.allowedEmailDomains ? (
              <div className="max-w-xl">
                <FieldShell
                  disabled={isSaving}
                  error={errors.allowedEmailDomains}
                  helper="Separe vários domínios com vírgulas."
                  label="Domínios de e-mail"
                  name="allowed-email-domains"
                  onChange={handleChange("allowedEmailDomains")}
                  placeholder="yourcompany.com"
                  readOnly={false}
                  value={values.allowedEmailDomains}
                />
              </div>
            ) : null}
          </fieldset>

          <div className="space-y-5 border-t border-(--border) pt-8">
            <h3 className="text-lg font-extrabold tracking-[-0.02em] text-(--fg)">
              Endereços de e-mail
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldShell
                disabled={isSaving || values.senderAddressFromEnv}
                error={errors.senderAddress}
                helper={
                  values.senderAddressFromEnv
                    ? "Definido pela variável de ambiente EMAIL_FROM (ou RESEND_FROM_EMAIL)."
                    : "O endereço de onde os e-mails saem, em um domínio seu. Um subdomínio como notificacoes@assinar.suaempresa.com.br separa os e-mails deste site do seu e-mail do dia a dia."
                }
                label="Enviar e-mails de"
                name="sender-address"
                onChange={handleChange("senderAddress")}
                placeholder="sign@yourcompany.com"
                readOnly={values.senderAddressFromEnv}
                type="email"
                value={values.senderAddress}
              />
              <FieldShell
                disabled={isSaving || values.supportAddressFromEnv}
                error={errors.supportAddress}
                helper={
                  values.supportAddressFromEnv
                    ? "Definido pela variável de ambiente SUPPORT_EMAIL."
                    : "Para onde vão respostas e dúvidas dos signatários."
                }
                label="Endereço de suporte"
                name="support-address"
                onChange={handleChange("supportAddress")}
                placeholder="help@yourcompany.com"
                readOnly={values.supportAddressFromEnv}
                type="email"
                value={values.supportAddress}
              />
            </div>
          </div>

          {!values.hosted ? (
            <div className="space-y-5 border-t border-(--border) pt-8">
              <div className="space-y-2">
                <h3 className="text-lg font-extrabold tracking-[-0.02em] text-(--fg)">
                  Seus termos e política de privacidade
                </h3>
                <p className="max-w-2xl text-sm leading-6 text-(--secondary)">
                  Opcional. Links para páginas do seu próprio site, mostrados no rodapé deste site e dos e-mails.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FieldShell
                  disabled={isSaving}
                  error={errors.termsUrl}
                  label="Link dos termos"
                  name="terms-url"
                  onChange={handleChange("termsUrl")}
                  placeholder="https://yourcompany.com/terms"
                  readOnly={false}
                  value={values.termsUrl}
                />
                <FieldShell
                  disabled={isSaving}
                  error={errors.privacyUrl}
                  label="Link da política de privacidade"
                  name="privacy-url"
                  onChange={handleChange("privacyUrl")}
                  placeholder="https://yourcompany.com/privacy"
                  readOnly={false}
                  value={values.privacyUrl}
                />
              </div>
              <p className="max-w-2xl text-sm leading-6 text-(--secondary)">
                Sem um link de política de privacidade, os signatários veem{" "}
                <a
                  className="font-semibold text-(--accent-ink) underline decoration-[rgb(var(--accent-rgb)/0.35)] underline-offset-4"
                  href="/signer-privacy"
                  target="_blank"
                >
                  um aviso montado a partir destas configurações
                </a>
                . Confira se ele está correto para a sua organização.
              </p>
            </div>
          ) : null}

          {!values.hosted ? (
            <div className="space-y-5 border-t border-(--border) pt-8">
              <div className="space-y-2">
                <h3 className="text-lg font-extrabold tracking-[-0.02em] text-(--fg)">
                  O que os signatários aceitam antes de assinar
                </h3>
                <p className="max-w-2xl text-sm leading-6 text-(--secondary)">
                  Opcional. Os signatários leem este texto e marcam uma caixa concordando em usar registros e assinaturas eletrônicas antes de assinar. Deixe vazio para usar o texto padrão, ou clique em &ldquo;Começar do texto padrão&rdquo; para editá-lo. As palavras que cada signatário viu ficam guardadas no registro dele.
                </p>
              </div>
              <Field className="gap-2 text-sm">
                <FieldLabel
                  className="text-[0.8125rem] font-semibold text-(--secondary)"
                  htmlFor="consent-disclosure"
                >
                  Texto do aviso
                </FieldLabel>
                <Textarea
                  aria-describedby="consent-disclosure-description"
                  aria-invalid={errors.consentDisclosure ? true : undefined}
                  className={
                    errors.consentDisclosure
                      ? "min-h-48 border-(--danger)"
                      : "min-h-48"
                  }
                  disabled={isSaving}
                  id="consent-disclosure"
                  maxLength={6000}
                  name="consent-disclosure"
                  onChange={(event) => setConsentDisclosure(event.target.value)}
                  placeholder="Texto padrão"
                  value={values.consentDisclosure}
                />
                {errors.consentDisclosure ? (
                  <FieldError
                    className="text-xs font-semibold text-(--danger)"
                    id="consent-disclosure-description"
                  >
                    {errors.consentDisclosure}
                  </FieldError>
                ) : (
                  <FieldDescription
                    className="text-xs leading-5 text-(--tertiary)"
                    id="consent-disclosure-description"
                  >
                    Separe parágrafos com uma linha em branco. Comece uma linha com ## e um espaço para criar um título. Escreva {"{sender}"} onde vai o nome do remetente e {"{contact}"} onde vai o endereço para contato.
                  </FieldDescription>
                )}
                <p className="text-xs leading-5 text-(--secondary)">
                  {CUSTOM_DISCLOSURE_LEGAL_NOTE}
                </p>
              </Field>
              <div className="flex flex-wrap gap-3">
                <ShellButton
                  disabled={isSaving}
                  onClick={() =>
                    setConsentDisclosure(values.defaultConsentDisclosure)
                  }
                  variant="secondary"
                >
                  Começar do texto padrão
                </ShellButton>
                {values.consentDisclosure.length > 0 ? (
                  <ShellButton
                    disabled={isSaving}
                    onClick={() => setConsentDisclosure("")}
                    variant="ghost"
                  >
                    Usar o texto padrão
                  </ShellButton>
                ) : null}
              </div>
              <fieldset className="space-y-3">
                <legend className="mb-3 text-[0.8125rem] font-semibold text-(--secondary)">
                  Quando os signatários concordam
                </legend>
                {consentTimingOptions.map((option) => (
                  <label
                    className="flex cursor-pointer items-start gap-3 rounded-2xl bg-(--surface) px-4 py-3.5 ring-2 ring-transparent transition has-[:checked]:bg-(--accent-softer) has-[:checked]:ring-(--accent)"
                    key={option.label}
                  >
                    <input
                      checked={values.consentAtFinish === option.atFinish}
                      className="mt-1 size-4 accent-(--accent)"
                      disabled={isSaving}
                      name="consent-timing"
                      onChange={() => {
                        setValues((currentValues) => ({
                          ...currentValues,
                          consentAtFinish: option.atFinish,
                        }));
                        setFeedback(null);
                      }}
                      type="radio"
                      value={option.atFinish ? "at-finish" : "before-viewing"}
                    />
                    <span className="space-y-1">
                      <span className="block text-sm font-bold text-(--fg)">
                        {option.label}
                      </span>
                      <span className="block text-sm leading-6 text-(--secondary)">
                        {option.description}
                      </span>
                    </span>
                  </label>
                ))}
              </fieldset>
            </div>
          ) : null}

          <div className="space-y-5 border-t border-(--border) pt-8">
            <div className="space-y-2">
              <h3 className="text-lg font-extrabold tracking-[-0.02em] text-(--fg)">
                Por quanto tempo guardar documentos finalizados
              </h3>
              <p className="max-w-2xl text-sm leading-6 text-(--secondary)">
                Opcional. Depois deste número de dias, um envelope concluído, recusado ou anulado é excluído com a trilha de auditoria. O remetente recebe um e-mail 30 dias antes. Deixe vazio para guardar até alguém excluir. Muitos registros precisam ser guardados por anos, então confira o que vale para você antes de definir isto.
              </p>
            </div>
            <div className="max-w-xs">
              <FieldShell
                disabled={isSaving || values.part11Mode}
                error={errors.retentionDays}
                helper={
                  values.part11Mode
                    ? "Desligado enquanto o modo Parte 11 estiver ligado: esses registros só são excluídos à mão."
                    : undefined
                }
                label="Dias para guardar"
                name="retention-days"
                onChange={handleChange("retentionDays")}
                placeholder="Guardar até ser excluído"
                readOnly={false}
                value={values.retentionDays}
              />
            </div>
          </div>

          <ShellButton className="w-fit" loading={isSaving} type="submit">
            {isSaving ? "Salvando..." : "Salvar configurações da organização"}
          </ShellButton>
        </form>

        {isDisclosureNoticeOpen ? (
          <Dialog
            open
            onOpenChange={(open) => {
              if (!open) {
                setIsDisclosureNoticeOpen(false);
              }
            }}
          >
            <DialogContent
              className="max-h-[calc(100dvh-2rem)] max-w-lg overflow-y-auto sm:p-8"
              showCloseButton={false}
            >
              <DialogHeader className="space-y-3">
                <DialogTitle>{CUSTOM_DISCLOSURE_NOTICE.title}</DialogTitle>
                <DialogDescription asChild>
                  <div className="space-y-3 text-sm leading-6 text-(--secondary)">
                    {CUSTOM_DISCLOSURE_NOTICE.paragraphs.map((paragraph) => (
                      <p key={paragraph.text}>
                        {paragraph.lead ? (
                          <strong className="font-bold text-(--fg)">
                            {paragraph.lead}{" "}
                          </strong>
                        ) : null}
                        {paragraph.text}
                      </p>
                    ))}
                  </div>
                </DialogDescription>
              </DialogHeader>
              <DialogFooter className="gap-3 sm:justify-end">
                <ShellButton
                  onClick={() => setIsDisclosureNoticeOpen(false)}
                  variant="secondary"
                >
                  Cancelar
                </ShellButton>
                <ShellButton onClick={() => void saveSettings(true)}>
                  {CUSTOM_DISCLOSURE_NOTICE.agree}
                </ShellButton>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        ) : null}

        <EmailSetupPanel key={emailRevision} />

        {/* The hosted service's accounts are strangers to each other, not
            one organization, so it has no list of them here. */}
        {!values.hosted ? <PeoplePanel part11Mode={values.part11Mode} /> : null}

        {!values.hosted ? <TeamsPanel /> : null}

        {!values.hosted ? (
          <SecurityPanel
            initialRequireTwoFactor={values.requireTwoFactor}
            initialSessionIdleMinutes={values.sessionIdleMinutes}
            initialSessionMaxHours={values.sessionMaxHours}
          />
        ) : null}

        {!values.hosted ? (
          <Part11Panel initialEnabled={values.part11Mode} />
        ) : null}

        {!values.hosted ? <ApiKeysPanel /> : null}

        {!values.hosted ? <WebhooksPanel /> : null}

        {!values.hosted ? <EmbeddingPanel /> : null}

        <SignerDataPanel />
      </div>
    </section>
  );
}

async function fetchEmailStatus(
  signal: AbortSignal,
): Promise<{ error: string; status: null } | { status: EmailStatus }> {
  const response = await fetch("/api/admin/email", { signal });
  const payload = (await response.json().catch(() => null)) as EmailResponse;

  if (!response.ok || !payload?.status) {
    return { error: payload?.error ?? GENERIC_ERROR_MESSAGE, status: null };
  }

  return { status: payload.status };
}

function EmailSetupPanel() {
  const [status, setStatus] = useState<EmailStatus | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<EmailAction | null>(null);
  const [testResult, setTestResult] = useState<Feedback>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchEmailStatus(controller.signal)
      .then((result) => {
        if (result.status) {
          setLoadError(null);
          setStatus(result.status);
        } else {
          setLoadError(result.error);
        }
      })
      .catch((error: unknown) => {
        // Leaving the page cancels the request; that is not a failure.
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          setLoadError(GENERIC_ERROR_MESSAGE);
        }
      });

    return () => controller.abort();
  }, []);

  async function runAction(action: EmailAction) {
    if (pendingAction) {
      return;
    }

    setPendingAction(action);
    setTestResult(null);

    try {
      const response = await fetch("/api/admin/email", {
        body: JSON.stringify({ action }),
        headers: { "content-type": "application/json" },
        method: "POST",
      });
      const payload = (await response
        .json()
        .catch(() => null)) as EmailResponse;

      if (payload?.status) {
        setLoadError(null);
        setStatus(payload.status);
      }

      if (payload?.test) {
        setTestResult(
          payload.test.sent
            ? {
                message: `E-mail de teste enviado para ${payload.test.to}. Confira essa caixa de entrada.`,
                tone: "success",
              }
            : { message: payload.test.message, tone: "error" },
        );
      } else if (!response.ok) {
        setLoadError(payload?.error ?? GENERIC_ERROR_MESSAGE);
      }
    } catch {
      setLoadError(GENERIC_ERROR_MESSAGE);
    } finally {
      setPendingAction(null);
    }
  }

  const summary = status ? describeEmailStatus(status) : null;
  const canSendTest =
    status !== null &&
    status.state !== "missing_key" &&
    status.state !== "capture" &&
    status.state !== "capture_refused" &&
    status.state !== "smtp_incomplete";

  return (
    <div className="space-y-5 border-t border-(--border) pt-8" id="email-setup">
      <h3 className="text-lg font-extrabold tracking-[-0.02em] text-(--fg)">
        Configuração de e-mail
      </h3>

      {loadError ? (
        <p className="notice notice-danger" role="alert">
          {loadError}
        </p>
      ) : null}

      {!summary ? (
        loadError ? null : (
          <p className="text-sm text-(--secondary)">Verificando o e-mail…</p>
        )
      ) : (
        <div
          className={`space-y-2 rounded-2xl px-5 py-4 ${
            summary.ready ? "bg-(--success-soft)" : "bg-(--surface)"
          }`}
          data-email-state={status?.state}
        >
          <p className="text-sm font-bold text-(--fg)">{summary.title}</p>
          {summary.lines.map((line) => (
            <p className="text-sm leading-6 text-(--secondary)" key={line}>
              {line}
            </p>
          ))}
          {summary.steps ? (
            <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-(--secondary) marker:font-semibold marker:text-(--fg)">
              {summary.steps.map((step) => (
                <li key={step.text}>
                  {step.text}
                  {step.link ? (
                    <>
                      {" "}
                      <a
                        className="font-semibold text-(--accent-ink) underline underline-offset-4"
                        href={step.link.href}
                        rel="noreferrer"
                        target="_blank"
                      >
                        {step.link.label}
                      </a>
                    </>
                  ) : null}
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      )}

      {status?.state === "domain_pending" ? (
        <DnsRecordsTable domain={status.domain} records={status.records} />
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        {status?.state === "domain_missing" ? (
          <ShellButton
            disabled={pendingAction !== null}
            loading={pendingAction === "add_domain"}
            onClick={() => void runAction("add_domain")}
          >
            {pendingAction === "add_domain"
              ? "Adicionando..."
              : `Configurar ${status.domain}`}
          </ShellButton>
        ) : null}
        {status?.state === "domain_pending" ? (
          <ShellButton
            disabled={pendingAction !== null}
            loading={pendingAction === "recheck"}
            onClick={() => void runAction("recheck")}
          >
            {pendingAction === "recheck" ? "Verificando..." : "Verificar registros DNS"}
          </ShellButton>
        ) : null}
        {canSendTest ? (
          <ShellButton
            disabled={pendingAction !== null}
            loading={pendingAction === "send_test"}
            onClick={() => void runAction("send_test")}
            variant="secondary"
          >
            {pendingAction === "send_test"
              ? "Enviando..."
              : "Enviar um e-mail de teste para mim"}
          </ShellButton>
        ) : null}
        {status?.state === "restricted_key" ||
        status?.state === "error" ||
        status?.state === "test_sender" ? (
          <ShellButton href={RESEND_DOMAINS_URL} variant="ghost">
            Abrir o Resend
          </ShellButton>
        ) : null}
      </div>

      {testResult ? (
        <p
          className={`notice ${
            testResult.tone === "success" ? "notice-success" : "notice-danger"
          }`}
          role={testResult.tone === "error" ? "alert" : "status"}
        >
          {testResult.message}
        </p>
      ) : null}
    </div>
  );
}

type EmailStep = {
  link?: { href: string; label: string };
  text: string;
};

function describeEmailStatus(status: EmailStatus): {
  lines: string[];
  ready: boolean;
  steps?: EmailStep[];
  title: string;
} {
  switch (status.state) {
    case "capture":
      return {
        lines: [
          "Esta é uma instalação de desenvolvimento. Os e-mails são salvos em uma pasta desta máquina em vez de enviados.",
        ],
        ready: true,
        title: "Os e-mails estão sendo capturados, não enviados",
      };
    case "capture_refused":
      return status.onVercel
        ? {
            lines: [
              "EMAIL_DRIVER=capture descarta todo e-mail e não pode ser usado em produção, então este site se recusa a enviar qualquer coisa: nem confirmações de cadastro, nem convites de assinatura.",
            ],
            ready: false,
            steps: [
              {
                text: "Neste projeto na Vercel, abra Settings, depois Environment Variables, e remova EMAIL_DRIVER (ou defina como resend).",
              },
              {
                link: {
                  href: RESEND_MARKETPLACE_URL,
                  label: "Resend no Vercel Marketplace",
                },
                text: "Conecte o Resend e confira se RESEND_API_KEY aparece para Production.",
              },
              {
                text: "Abra Deployments, abra o menu ••• da implantação de Production mais recente e escolha Redeploy; depois recarregue esta página.",
              },
            ],
            title: "Não é possível enviar e-mails com EMAIL_DRIVER=capture",
          }
        : {
            lines: [
              "EMAIL_DRIVER=capture descarta todo e-mail e não pode ser usado em produção, então este site se recusa a enviar qualquer coisa: nem confirmações de cadastro, nem convites de assinatura.",
            ],
            ready: false,
            steps: [
              {
                text: "Remova EMAIL_DRIVER=capture das variáveis de ambiente onde este site roda (ou defina EMAIL_DRIVER=resend).",
              },
              {
                link: {
                  href: "https://resend.com/api-keys",
                  label: "Chaves de API do Resend",
                },
                text: "Configure um provedor de entrega definindo RESEND_API_KEY, se ainda não estiver definido.",
              },
              { text: "Reinicie o app e recarregue esta página." },
            ],
            title: "Não é possível enviar e-mails com EMAIL_DRIVER=capture",
          };
    case "missing_key":
      return status.onVercel
        ? {
            lines: [
              "Este site não tem chave de API do Resend, então não consegue enviar nada: nem confirmações de cadastro, nem convites de assinatura.",
            ],
            ready: false,
            steps: [
              {
                link: {
                  href: RESEND_MARKETPLACE_URL,
                  label: "Resend no Vercel Marketplace",
                },
                text: "Abra o Resend no Vercel Marketplace. Escolha Install (ou Connect Project se sua equipe já tem o Resend) e conecte-o a este projeto.",
              },
              {
                text: "Neste projeto na Vercel, abra Settings, depois Environment Variables, e confira se RESEND_API_KEY aparece para Production.",
              },
              {
                text: "Open Deployments, open the ••• menu on the latest Production deployment and choose Redeploy. Environment variables only reach deployments made after they were added, so a site deployed before Resend was connected still has no key until it is redeployed.",
              },
              {
                text: "Quando a nova implantação estiver pronta, recarregue esta página.",
              },
            ],
            title: "O e-mail não está conectado",
          }
        : {
            lines: [
              "Este site não tem chave de API do Resend, então não consegue enviar nada: nem confirmações de cadastro, nem convites de assinatura.",
            ],
            ready: false,
            steps: [
              {
                link: {
                  href: "https://resend.com/api-keys",
                  label: "Chaves de API do Resend",
                },
                text: "Crie no Resend uma chave de API com acesso total, para que esta página possa adicionar seu domínio e conferir os registros DNS.",
              },
              {
                text: "Defina-a como a variável de ambiente RESEND_API_KEY onde este site roda.",
              },
              { text: "Reinicie o app e recarregue esta página." },
            ],
            title: "O e-mail não está conectado",
          };
    case "test_sender":
      return {
        lines: [
          `Os e-mails estão saindo do endereço de teste compartilhado do Resend (${status.senderAddress}). O Resend só entrega esses e-mails ao dono da conta, então signatários e novos usuários ainda não vão receber nada.`,
          'Digite um endereço do seu próprio domínio em "Enviar e-mails de" acima e salve. Os registros DNS a adicionar aparecerão aqui.',
        ],
        ready: false,
        title: "Por enquanto, o e-mail só chega até você",
      };
    case "domain_missing":
      return {
        lines: [
          `${status.domain} ainda não foi adicionado à sua conta do Resend. Configure aqui para obter os registros DNS que comprovam que ele é seu.`,
        ],
        ready: false,
        title: `${status.domain} precisa ser configurado`,
      };
    case "domain_pending":
      return {
        lines: [
          `Adicione estes registros onde o DNS de ${status.domain} é gerenciado e depois confira. Mudanças de DNS podem levar alguns minutos para aparecer, às vezes mais.`,
          ...(status.mayAlreadySend
            ? [
                "O Resend verificou parte deste domínio, então o envio talvez já funcione. Envie um e-mail de teste para você. Se chegar, o e-mail está funcionando.",
              ]
            : []),
        ],
        ready: false,
        title: `Aguardando os registros DNS de ${status.domain}`,
      };
    case "restricted_key":
      return {
        lines: [
          `A chave do Resend deste site só pode enviar e-mails, então não consegue conferir ${status.domain} daqui. Abra o Resend para adicionar o domínio e ver os registros DNS.`,
          "Quando terminar, envie um e-mail de teste para você. Se chegar, o e-mail está funcionando.",
        ],
        ready: false,
        title: "Conclua o domínio no Resend",
      };
    case "smtp_incomplete":
      return {
        lines: [
          `EMAIL_DRIVER=smtp está definido, mas ${status.missing.join(", ")} ${status.missing.length === 1 ? "não está" : "não estão"}, então nada pode ser enviado: nem confirmações de cadastro, nem convites de assinatura.`,
        ],
        ready: false,
        steps: [
          {
            text: `Defina ${status.missing.join(", ")} onde este site roda, junto com SMTP_USERNAME e SMTP_PASSWORD se o servidor pedir login, e EMAIL_FROM com o remetente que ele aceita.`,
          },
          { text: "Reinicie o app e recarregue esta página." },
        ],
        title: "O SMTP ainda não está configurado",
      };
    case "smtp":
      return {
        lines: [
          `Os e-mails são enviados de ${status.senderAddress} pelo servidor SMTP ${status.host}. O servidor decide quais remetentes aceita, então o domínio precisa estar verificado nele.`,
          status.verified
            ? "Um e-mail de teste deste remetente passou por este servidor."
            : "Nenhum e-mail de teste passou ainda por este servidor com este remetente e login. Envie um para você. Se chegar, o e-mail está funcionando.",
        ],
        ready: status.verified,
        title: status.verified
          ? "O e-mail está funcionando"
          : "Confira se o e-mail chega",
      };
    case "ready":
      return {
        lines: [
          `Os e-mails são enviados de ${status.senderAddress}, e ${status.domain} está verificado.`,
        ],
        ready: true,
        title: "O e-mail está funcionando",
      };
    case "error":
      return {
        lines: [
          `Não foi possível consultar o Resend sobre o e-mail deste site: ${status.message}`,
        ],
        ready: false,
        title: "Não foi possível verificar o e-mail",
      };
  }
}

function DnsRecordsTable({
  domain,
  records,
}: {
  domain: string;
  records: readonly EmailDnsRecord[];
}) {
  if (records.length === 0) {
    return (
      <p className="text-sm leading-6 text-(--secondary)">
        O Resend não listou nenhum registro para {domain}. Abra o Resend para vê-los.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-(--border)">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        <caption className="sr-only">Registros DNS a adicionar para {domain}</caption>
        <thead>
          <tr className="border-b border-(--border) bg-(--surface) text-xs text-(--tertiary)">
            <th className="px-4 py-3 font-semibold" scope="col">
              Tipo
            </th>
            <th className="px-4 py-3 font-semibold" scope="col">
              Nome
            </th>
            <th className="px-4 py-3 font-semibold" scope="col">
              Valor
            </th>
            <th className="px-4 py-3 font-semibold" scope="col">
              Status
            </th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            <tr
              className="border-b border-(--border) align-top last:border-b-0"
              key={`${record.type}-${record.name}-${record.value}`}
            >
              <td className="px-4 py-3 font-semibold text-(--fg)">
                {record.type}
                {record.priority !== null ? (
                  <span className="block text-xs font-normal text-(--tertiary)">
                    Prioridade {record.priority}
                  </span>
                ) : null}
              </td>
              <td className="px-4 py-3 font-mono text-[0.8rem] break-all text-(--fg)">
                {record.name}
              </td>
              <td className="px-4 py-3 font-mono text-[0.8rem] break-all text-(--fg)">
                {record.value}
              </td>
              <td className="px-4 py-3 text-(--secondary)">
                {record.status === "verified" ? "Encontrado" : "Ainda não encontrado"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
