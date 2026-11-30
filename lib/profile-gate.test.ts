import { describe, expect, it } from "vitest";
import { profileGate } from "./profile-gate";

describe("profileGate", () => {
  it("espera a que el servidor valide la sesión cacheada", () => {
    expect(
      profileGate({ sessionValidated: false, isAuthenticated: true }),
    ).toBe("wait");
    expect(
      profileGate({ sessionValidated: false, isAuthenticated: false }),
    ).toBe("wait");
  });

  it("manda a /auth/login solo cuando ya no hay sesión válida", () => {
    expect(
      profileGate({ sessionValidated: true, isAuthenticated: false }),
    ).toBe("login");
  });

  it("deja entrar al perfil con una sesión confirmada", () => {
    expect(
      profileGate({ sessionValidated: true, isAuthenticated: true }),
    ).toBe("allow");
  });
});
