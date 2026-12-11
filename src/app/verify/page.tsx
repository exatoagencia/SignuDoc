import type { Metadata } from "next";

import { PublicDocumentShell } from "@/components/layout/public-document-shell";
import { VerifyForm } from "@/components/verify/verify-form";

export const metadata: Metadata = {
  description:
    "Confira se um PDF assinado ou um certificado de auditoria é exatamente o arquivo que este site gerou.",
  title: "Verificar um documento",
};

export default function VerifyPage() {
  return (
    <PublicDocumentShell
      description="Confira se um PDF assinado ou um certificado de auditoria é exatamente o arquivo que este site gerou ao final da assinatura. Qualquer alteração no arquivo, por menor que seja, gera uma impressão digital diferente."
      title="Verificar um documento"
    >
      <div className="mx-auto w-full max-w-[52rem] space-y-8">
        <VerifyForm />
        <section className="space-y-3">
          <h2 className="text-xl font-extrabold tracking-[-0.02em] text-(--fg)">
            Conferindo o selo em um leitor de PDF
          </h2>
          <p>
            Documentos finalizados e certificados também trazem um selo digital. Abra o arquivo no Adobe Acrobat Reader ou em outro leitor de PDF e veja o painel de assinaturas. O leitor informa se o documento foi alterado depois de selado. A menos que a organização tenha instalado um certificado de uma autoridade certificadora, o leitor também dirá que a identidade do signatário é desconhecida; isso é esperado e não afeta a verificação de alterações.
          </p>
        </section>
      </div>
    </PublicDocumentShell>
  );
}
