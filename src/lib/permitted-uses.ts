// What documents this software may be used for, shown on every install at
// /electronic-signatures and confirmed by the sender before each send. The
// version is stored with each send, so the record shows which list the
// sender confirmed.

export const PERMITTED_USE_VERSION = "2026-11-14";
export const PERMITTED_USE_PATH = "/electronic-signatures";

export type UseSection = { heading: string; items: string[] };

/** Documents the US laws exclude from electronic signature (ESIGN 103, UETA 3). */
export const US_EXCLUDED_DOCUMENTS: string[] = [
  "Testamentos, codicilos e trusts testamentários.",
  "Adoção, divórcio e outras questões de direito de família.",
  "Ordens judiciais, intimações e documentos oficiais de tribunal, como petições e alegações.",
  "Avisos de inadimplência, execução de hipoteca, despejo ou retomada de bem sob contrato de crédito ou locação de residência principal.",
  "Avisos de que serviços essenciais (água, aquecimento, energia) serão cancelados ou encerrados.",
  "Avisos de que benefícios de seguro saúde ou de vida serão cancelados ou encerrados (exceto anuidades).",
  "Avisos de recall de produto e de falhas relevantes que ponham em risco a saúde ou a segurança.",
  "Documentos exigidos no transporte ou manuseio de materiais perigosos, agrotóxicos ou outros materiais tóxicos ou perigosos.",
  "A maior parte do Uniform Commercial Code além de vendas e locações (por exemplo, títulos negociáveis como notas promissórias destinadas a circular).",
  "Qualquer outra coisa que seu estado ou país exija em papel, com firma reconhecida ou testemunhas presenciais, como muitas escrituras de imóveis.",
];

/** Documents that the EU and member states commonly keep out of simple e-signatures. */
export const EU_LIMITS: string[] = [
  "Contratos que criam ou transferem direitos sobre imóveis (exceto locação), que a maioria dos países-membros exige em forma notarial.",
  "Contratos que por lei precisam de tribunal, autoridade pública ou notário.",
  "Contratos de fiança e garantia dados por consumidores, e questões de direito de família ou sucessões, em muitos países-membros.",
  "Qualquer coisa que sua lei exija com assinatura eletrônica qualificada (QES), a menos que esta instalação tenha um provedor de assinatura e o envelope seja enviado com assinaturas qualificadas, com cada signatário tendo um certificado qualificado.",
];

export const WHAT_IT_IS: UseSection = {
  heading: "O que o SignuDoc é",
  items: [
    "Uma ferramenta para acordos comerciais comuns: contratos de venda e serviço, acordos de confidencialidade, cartas de oferta, pedidos de compra, formulários de consentimento e aprovação e documentos parecidos.",
    "Nos EUA, as assinaturas feitas aqui são assinaturas eletrônicas pelas leis ESIGN e UETA (e pela ESRA de Nova York).",
    "Na UE e no Reino Unido, são assinaturas eletrônicas simples (SES) pelo eIDAS. Um tribunal não pode recusá-las só por serem eletrônicas, mas talvez seja preciso mostrar quem assinou. O certificado de auditoria, o PDF selado e o código de acesso ou por e-mail opcional ajudam nisso.",
  ],
};

export const WHAT_IT_IS_NOT: UseSection = {
  heading: "O que o SignuDoc não é",
  items: [
    "Não é, de fábrica, uma assinatura eletrônica avançada (AdES) ou qualificada (QES) pelo eIDAS. Uma instalação pode adicionar um provedor de assinatura, e então o remetente pode pedir que cada signatário assine por ele com uma assinatura avançada ou qualificada em seu próprio nome; sem isso, o selo nos PDFs finalizados é da própria instalação ou, com um certificado de selo comprado pela organização, um selo eletrônico avançado da organização, não dos signatários.",
    "Não é, de fábrica, um sistema validado FDA 21 CFR Parte 11. Um administrador pode ligar o modo Parte 11 (signatários assinam com contas próprias confirmadas e senha, e cada assinatura mostra seu significado), mas sua organização ainda precisa validar a instalação, escrever e seguir os próprios procedimentos e certificar suas assinaturas eletrônicas junto à FDA.",
    "Não é um serviço coberto pela HIPAA. Não envie informações protegidas de saúde, a menos que sua organização tenha acordos e controles próprios para cada serviço que a instalação usa.",
    "Não é um sistema de avisos ao consumidor além do consentimento para registros eletrônicos que cada signatário dá. Se uma lei exige que você entregue avisos específicos ao consumidor por meio eletrônico, confira se as regras dela são cumpridas.",
    "Não é aconselhamento jurídico. Quem administra esta instalação decide para quais documentos ela pode ser usada.",
  ],
};
