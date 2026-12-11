import type { Metadata } from "next";
import { connection } from "next/server";

import { PublicDocumentShell } from "@/components/layout/public-document-shell";
import { buildBranding } from "@/lib/branding";
import {
  EU_LIMITS,
  PERMITTED_USE_VERSION,
  US_EXCLUDED_DOCUMENTS,
  WHAT_IT_IS,
  WHAT_IT_IS_NOT,
} from "@/lib/permitted-uses";
import { getBranding, resolveSettings } from "@/lib/settings";

export const metadata: Metadata = {
  description:
    "Quais documentos podem ser assinados aqui e que tipo de assinatura eletrônica é esta.",
  title: "Assinaturas eletrônicas: para que serve",
};

function List({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-2 pl-6">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

async function loadProductName(): Promise<string> {
  try {
    return (await getBranding()).productName;
  } catch {
    return buildBranding(resolveSettings(null)).productName;
  }
}

// On every install, hosted or not: senders confirm this list before each
// send, and signers can read it.
export default async function ElectronicSignaturesPage() {
  await connection();

  const productName = await loadProductName();

  return (
    <PublicDocumentShell
      description={`${productName} usa o SignuDoc para coletar assinaturas eletrônicas. Esta página diz para quais documentos ele serve e para quais não serve.`}
      lastUpdated={PERMITTED_USE_VERSION}
      title="Para que serve"
    >
      <section className="space-y-3">
        <h2 className="text-xl font-extrabold tracking-[-0.02em] text-(--fg)">
          {WHAT_IT_IS.heading}
        </h2>
        <List items={WHAT_IT_IS.items} />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-extrabold tracking-[-0.02em] text-(--fg)">
          {WHAT_IT_IS_NOT.heading}
        </h2>
        <List items={WHAT_IT_IS_NOT.items} />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-extrabold tracking-[-0.02em] text-(--fg)">
          Não envie estes documentos (Estados Unidos)
        </h2>
        <p>
          A lei federal ESIGN (15 U.S.C. 7003) e a Uniform Electronic Transactions Act adotada pelos estados excluem estes casos, então uma assinatura eletrônica pode não torná-los válidos:
        </p>
        <List items={US_EXCLUDED_DOCUMENTS} />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-extrabold tracking-[-0.02em] text-(--fg)">
          Cuidado com estes (União Europeia)
        </h2>
        <p>
          O eIDAS deixa cada país-membro decidir quais documentos exigem uma forma mais forte. Em geral, estes exigem:
        </p>
        <List items={EU_LIMITS} />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-extrabold tracking-[-0.02em] text-(--fg)">
          Quem decide
        </h2>
        <p>
          {productName} administra este site e decide para que ele pode ser usado. Antes de cada envio, o remetente confirma que o documento não é de nenhum dos tipos listados aqui. Esta página é informação geral, não aconselhamento jurídico.
        </p>
      </section>
    </PublicDocumentShell>
  );
}
