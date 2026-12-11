"use client";

import { useState } from "react";

// Part 11 mode. Administrators only. The install's audit trail is in the
// security panel.

const GENERIC_ERROR_MESSAGE = "Algo deu errado. Tente novamente.";

export function Part11Panel({ initialEnabled }: { initialEnabled: boolean }) {
  const enabled = initialEnabled;
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function changeMode(next: boolean) {
    setIsSaving(true);
    setError(null);

    try {
      const response = await fetch("/api/admin/part11", {
        body: JSON.stringify({ enabled: next }),
        headers: { "content-type": "application/json" },
        method: "PUT",
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        part11Mode?: boolean;
      } | null;

      if (!response.ok || typeof payload?.part11Mode !== "boolean") {
        setError(payload?.error ?? GENERIC_ERROR_MESSAGE);
        return;
      }

      // The People list and the retention field depend on the mode.
      window.location.reload();
    } catch {
      setError(GENERIC_ERROR_MESSAGE);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-5 border-t border-(--border) pt-8" id="part11">
      <div className="space-y-2">
        <h3 className="text-lg font-extrabold tracking-[-0.02em] text-(--fg)">
          Modo FDA 21 CFR Parte 11
        </h3>
        <p className="max-w-2xl text-sm leading-6 text-(--secondary)">
          Para registros regulados. Enquanto ligado, os envelopes só são enviados a pessoas com conta aqui cuja identidade um administrador confirmou em Pessoas. Cada signatário informa e-mail e senha para abrir o documento e de novo para assinar, e confirma o significado da assinatura, que é impresso ao lado dela com o nome e o horário. Cinco senhas erradas bloqueiam a conta para assinatura e avisam os administradores por e-mail. Envelopes finalizados nunca são excluídos pelo prazo de retenção nem por pedido de dados, e anular exige um motivo.
        </p>
        <p className="max-w-2xl text-sm leading-6 text-(--secondary)">
          Ligar o modo não torna este site conforme por si só. Sua organização ainda precisa validar o sistema, escrever e seguir os próprios procedimentos, treinar as pessoas e certificar suas assinaturas eletrônicas junto à FDA.
        </p>
      </div>

      {error ? (
        <div className="notice notice-danger" role="alert">
          {error}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <span className={`pill ${enabled ? "pill-success" : "pill-neutral"}`}>
          {enabled ? "Ligado" : "Desligado"}
        </span>
        <button
          className={enabled ? "btn-quiet btn-quiet-danger" : "btn-quiet"}
          disabled={isSaving}
          onClick={() => void changeMode(!enabled)}
          type="button"
        >
          {isSaving
            ? "Salvando..."
            : enabled
              ? "Desligar o modo Parte 11"
              : "Ligar o modo Parte 11"}
        </button>
      </div>
    </div>
  );
}
