"use client";

import type {
  SigningPayload,
  SigningVerificationState,
} from "@/lib/schemas/signing";
import { EmbedParentMessage } from "./embed-parent-message";
import { SignerVerificationScreen } from "./signer-verification-screen";
import { SigningStateScreen } from "./signing-state-screen";
import {
  SigningLiveShell,
  type ProviderSignatureProblem,
} from "./signing-live-shell";

type SigningUnavailableState =
  "already-signed" | "completed" | "declined" | "error" | "expired" | "voided";

type SigningShellProps = {
  /**
   * Set on an embedded signing page: the site framing it, which is told
   * when the signer signs or declines, or why the page cannot be used.
   */
  embedOrigin?: string | null;
  initialState?: SigningUnavailableState;
  record?: SigningPayload;
  savedSignature?: string | null;
  /** Set when the signer came back from a signing provider without signing. */
  signatureProblem?: ProviderSignatureProblem | null;
  canRememberSignature?: boolean;
  token: string;
  verification?: SigningVerificationState;
};

const tokenStateCopy: Record<
  SigningUnavailableState,
  { description: string; title: string }
> = {
  error: {
    title: "Algo deu errado. Tente novamente.",
    description:
      "Não foi possível carregar este documento agora. Recarregue a página ou peça um novo link de assinatura ao remetente.",
  },
  expired: {
    title: "Este link expirou",
    description: "Peça um novo link de assinatura ao remetente.",
  },
  "already-signed": {
    title: "Você já concluiu",
    description:
      "Você já assinou ou aprovou este documento. Nada mais é necessário.",
  },
  completed: {
    title: "Este envelope foi concluído",
    description:
      "Todos assinaram este documento. Nada mais é necessário.",
  },
  voided: {
    title: "Este envelope foi anulado",
    description:
      "O remetente cancelou este documento. Nenhuma outra ação é necessária.",
  },
  declined: {
    title: "Este envelope foi recusado",
    description:
      "Um signatário recusou, ou um aprovador rejeitou, este documento. Nenhuma outra ação é necessária.",
  },
};

export function SigningShell({
  embedOrigin = null,
  initialState,
  record,
  savedSignature = null,
  signatureProblem,
  canRememberSignature = false,
  token,
  verification,
}: SigningShellProps) {
  if (record) {
    return (
      <SigningLiveShell
        embedOrigin={embedOrigin}
        record={record}
        savedSignature={savedSignature}
        signatureProblem={signatureProblem}
        canRememberSignature={canRememberSignature}
      />
    );
  }

  if (verification) {
    return <SignerVerificationScreen state={verification} token={token} />;
  }

  const state = initialState ?? "error";
  const tokenState = tokenStateCopy[state];

  return (
    <>
      {embedOrigin ? (
        <EmbedParentMessage
          message={{ state, type: "signudoc:error" }}
          origin={embedOrigin}
        />
      ) : null}
      <SigningStateScreen
        description={
          embedOrigin && state === "expired"
            ? "Peça um novo link de assinatura ao app que você está usando."
            : tokenState.description
        }
        title={tokenState.title}
      />
    </>
  );
}
