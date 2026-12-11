// The notice an administrator agrees to before their own words replace the
// standard disclosure signers read. Kept apart from
// electronic-records-disclosure.ts, which runs only on the server, so the
// Organization form can show the same words.

/**
 * The notice an administrator must agree to before saving their own words
 * in place of the standard disclosure. The Organization form shows these
 * words, and the site audit trail keeps the version with each agreement, so
 * change the version whenever the words change.
 */
export const CUSTOM_DISCLOSURE_NOTICE_VERSION = "2026-11-20";

export const CUSTOM_DISCLOSURE_NOTICE = {
  title: "Antes de mudar o que os signatários aceitam",
  paragraphs: [
    {
      lead: null,
      text: "O texto padrão informa aos signatários o que a lei americana E-SIGN exige antes de um consumidor concordar em assinar eletronicamente: que ele pode escolher papel, como obter uma cópia em papel, como desistir e o que isso significa, e qual dispositivo e software precisa. Se você remover ou mudar algo disso, as assinaturas e registros eletrônicos dos seus signatários podem não ser válidos pela E-SIGN ou por outras leis onde você ou eles estão.",
    },
    {
      lead: "Mais uma coisa, de nós para você:",
      text: "somos gente de software, não advogados. Nada no SignuDoc, incluindo o texto padrão que oferecemos aos seus signatários, é aconselhamento jurídico, e não podemos prometer que um texto vá se sustentar entre você e quem assina. Antes de confiar nisto como parte de um acordo jurídico, passe pelo seu próprio advogado. Ele conhece seu negócio e onde estão seus signatários.",
    },
  ],
  agree: "Concordo",
} as const;

/** Shown under the disclosure box in Settings, before anything is saved. */
export const CUSTOM_DISCLOSURE_LEGAL_NOTE =
  "Não somos advogados, e nada aqui é aconselhamento jurídico, incluindo o texto padrão que oferecemos aos seus signatários. Confira qualquer texto com seu próprio advogado antes de confiar nele.";

/**
 * A disclosure tidied the way it is stored: the same line endings and the
 * ends trimmed. Empty means there is none.
 */
export function tidyDisclosureText(text: string | null | undefined): string {
  return (text ?? "").replace(/\r\n?/g, "\n").trim();
}
