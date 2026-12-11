/**
 * What a sender can still download before a finished envelope is deleted.
 * Only a completed envelope has a signed PDF; a declined or voided one has
 * just its certificate (issue #235).
 */
export function describeFilesToKeep(envelopeStatus: string): string {
  return envelopeStatus === "completed"
    ? "o PDF assinado e o certificado"
    : "o certificado";
}

/** "guardá-los" para os dois arquivos de um envelope concluído, "guardá-lo" para um. */
export function keepPronoun(envelopeStatus: string): "guardá-lo" | "guardá-los" {
  return envelopeStatus === "completed" ? "guardá-los" : "guardá-lo";
}
