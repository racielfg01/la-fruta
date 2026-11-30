/**
 * Qué decide la puerta del perfil del cliente:
 * - `wait`: el servidor todavía no validó la sesión; no se redirige.
 * - `login`: no hay sesión válida → a /auth/login.
 * - `allow`: puede entrar al perfil.
 */
export type ProfileGate = "wait" | "login" | "allow";

export interface ProfileGateInput {
  /** `true` cuando el servidor ya confirmó (o descartó) la sesión cacheada. */
  sessionValidated: boolean;
  isAuthenticated: boolean;
}

export function profileGate(input: ProfileGateInput): ProfileGate {
  // Tras recargar, el usuario cacheado existe pero el token aún no está
  // confirmado. Redirigir aquí expulsa a quien tiene una sesión perfectamente
  // válida.
  if (!input.sessionValidated) return "wait";
  return input.isAuthenticated ? "allow" : "login";
}
