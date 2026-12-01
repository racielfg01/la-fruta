import { describe, expect, test, vi, beforeEach } from "vitest";

vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/push/notify", () => ({
  notifyNewOrder: vi.fn(),
  notifyNewRating: vi.fn(),
}));
vi.mock("@/lib/verify-session", () => ({
  verifySession: vi.fn(),
  isUnavailableSession: (error: unknown) =>
    (error as { code?: string } | undefined)?.code === "unavailable",
}));
vi.mock("@/lib/pocketbase", () => ({
  getAdminPB: vi.fn(),
  getAllRecords: vi.fn(),
  sanitize: (value: string) => value,
}));

import { getUserOrders, rateDeliveryAction } from "./orders";
import { verifySession } from "@/lib/verify-session";
import { getAdminPB, getAllRecords } from "@/lib/pocketbase";

const mockVerify = vi.mocked(verifySession);
const mockAdmin = vi.mocked(getAdminPB);
const mockAll = vi.mocked(getAllRecords);

function unavailableError() {
  return Object.assign(new Error("No se pudo validar la sesión"), {
    code: "unavailable",
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getUserOrders con sesión no verificable", () => {
  test("devuelve un resultado manejable en vez de lanzar", async () => {
    mockVerify.mockRejectedValue(unavailableError());

    await expect(getUserOrders("tok")).resolves.toEqual({
      ok: false,
      reason: "unavailable",
    });
    expect(mockAdmin).not.toHaveBeenCalled();
  });

  test("una sesión inválida sí se propaga", async () => {
    const invalid = Object.assign(new Error("Sesión inválida o expirada"), {
      code: "invalid_session",
    });
    mockVerify.mockRejectedValue(invalid);

    await expect(getUserOrders("tok")).rejects.toThrow(/Sesión inválida/);
  });

  test("con sesión válida devuelve los pedidos", async () => {
    mockVerify.mockResolvedValue({
      userId: "user-1",
      email: "a@y.cu",
      name: "Ana",
      roleId: "role-1",
    });
    mockAdmin.mockResolvedValue({} as Awaited<ReturnType<typeof getAdminPB>>);
    mockAll.mockResolvedValueOnce([]);

    await expect(getUserOrders("tok")).resolves.toEqual({
      ok: true,
      orders: [],
    });
  });
});


describe("rateDeliveryAction", () => {
  function adminWithOrder(order: Record<string, unknown>, validScore = 4) {
    const update = vi.fn().mockResolvedValue({});
    const getOne = vi
      .fn()
      .mockResolvedValueOnce(order)
      .mockResolvedValueOnce({
        ...order,
        delivery_rating: validScore,
        delivery_comment: "Muy bien",
      });
    const admin = {
      collection: vi.fn((name: string) =>
        name === "orders" ? { getOne, update } : {}
      ),
    };
    mockAdmin.mockResolvedValue(
      admin as unknown as Awaited<ReturnType<typeof getAdminPB>>
    );
    mockVerify.mockResolvedValue({
      userId: "user-1",
      email: "a@y.cu",
      name: "Ana",
      roleId: "role-1",
    });
    return { update, getOne };
  }

  test("permite editar una orden ya valorada por el mismo cliente", async () => {
    const { update } = adminWithOrder({
      id: "o1",
      user_id: "user-1",
      status: "delivered",
      delivered: "2026-11-30T12:00:00.000Z",
      delivery_rating: 3,
      delivery_comment: "Anterior",
    });

    const result = await rateDeliveryAction("o1", 4, "Muy bien", "tok");

    expect(result).toMatchObject({ success: true, rating: 4 });
    expect(update).toHaveBeenCalledWith("o1", {
      delivery_rating: 4,
      delivery_comment: "Muy bien",
    });
  });

  test("sigue rechazando una orden fuera de plazo y sin valoración", async () => {
    adminWithOrder({
      id: "o2",
      user_id: "user-1",
      status: "delivered",
      delivered: "2026-01-01T12:00:00.000Z",
      delivery_rating: 0,
      delivery_comment: "",
    });

    await expect(rateDeliveryAction("o2", 4, "Bien", "tok")).resolves.toEqual({
      success: false,
      error: "El plazo para valorar esta entrega ha terminado",
    });
  });
});
