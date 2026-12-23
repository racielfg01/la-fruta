import { describe, test, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/pocketbase", () => ({
  getPB: vi.fn(),
  getAllRecords: vi.fn(),
}));

import { getPB, getAllRecords } from "@/lib/pocketbase";
import { getPublicDeliveryZones } from "./public";

const mockGetPB = getPB as unknown as ReturnType<typeof vi.fn>;
const mockGetAll = getAllRecords as unknown as ReturnType<typeof vi.fn>;

const provinces = [
  { id: "habana", name: "La Habana", active: false },
  { id: "matanzas", name: "Matanzas", active: true },
];

const municipalities = [
  { id: "playa", name: "Playa", active: true, province: "habana" },
  { id: "cardenas", name: "Cárdenas", active: true, province: "matanzas" },
  { id: "colon", name: "Colón", active: false, province: "matanzas" },
];

const zones = [
  { id: "z-habana", name: "Zona Habana", active: true, province: "habana", municipality: "playa", price: 100 },
  { id: "z-cardenas", name: "Zona Cárdenas", active: true, province: "matanzas", municipality: "cardenas", price: 200 },
  { id: "z-colon", name: "Zona Colón", active: true, province: "matanzas", municipality: "colon", price: 300 },
  { id: "z-inactiva", name: "Zona Inactiva", active: false, province: "matanzas", municipality: "cardenas", price: 400 },
  { id: "z-legacy", name: "Zona General", active: true, province: "", municipality: "", price: 500 },
];

beforeEach(() => {
  vi.clearAllMocks();
  mockGetPB.mockReturnValue({});
  mockGetAll.mockImplementation(async (_pb: unknown, collection: string) => {
    if (collection === "delivery_zones") return zones;
    if (collection === "provinces") return provinces;
    if (collection === "municipalities") return municipalities;
    return [];
  });
});

describe("getPublicDeliveryZones", () => {
  test("excluye zonas de provincias y municipios deshabilitados", async () => {
    const result = await getPublicDeliveryZones();
    expect(result.map((z) => z.id)).toEqual(["z-cardenas", "z-legacy"]);
  });
});
