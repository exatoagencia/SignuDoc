// Error messages for single sign-on redirects back to /login?error=<code>.
// Kept free of server-only imports so both client components and unit tests
// can use it directly.

export type PasswordSignInMode = "fallback" | "off" | "on";

/** What the sign-in page says for an ?error= the provider callback sent. */
export function describeSsoError(
  code: string,
  options?: { passwordSignIn?: PasswordSignInMode },
): string {
  switch (code) {
    case "signup_closed":
    case "signup_domain_not_allowed":
      return "Esse endereço não tem conta aqui, e a regra de cadastro deste site não permite criar uma. Fale com um administrador.";
    case "access_denied":
      return "O login foi cancelado.";
    case "email_not_found":
      return "Seu provedor de identidade não informou um endereço de e-mail, então não foi possível entrar. Peça à sua equipe de TI para incluir o atributo de e-mail.";
    case "account_not_linked":
    case "unable_to_link_account":
    case "email_not_verified":
      return (options?.passwordSignIn ?? "on") === "on"
        ? "An account with this address already exists here, and its email address must be confirmed before you can use single sign-on. Open your verification email to confirm your address, or log in with your password to send a fresh link, then try single sign-on again. If your address is already confirmed, ask an administrator."
        : "An account with this address already exists here, and its email address must be confirmed before you can use single sign-on. Open your verification email to confirm your address, then try single sign-on again. If your address is already confirmed, ask an administrator.";
    case "account_already_linked_to_different_user":
      return "Este login já está ligado a outra conta aqui. Fale com um administrador.";
    default:
      return "O login único não terminou. Tente novamente.";
  }
}
