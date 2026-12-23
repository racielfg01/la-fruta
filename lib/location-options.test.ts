import { describe, it, expect } from "vitest";
import {
  buildLocationSelectorOptions,
  filterActiveDeliveryZones,
  inactiveLocationLabels,
  isZoneHiddenByLocation,
} from "./location-options";

const locations = {
  provinces: [
    { id: "habana", name: "La Habana", active: false },
    { id: "matanzas", name: "Matanzas", active: true },
    { id: "santiago", name: "Santiago de Cuba", active: true },
  ],
  municipalities: [
    { id: "playa", name: "Playa", active: true, province: "habana" },
    { id: "centro", name: "Centro Habana", active: false, province: "habana" },
    { id: "cardenas", name: "Cárdenas", active: true, province: "matanzas" },
  ],
};

describe("buildLocationSelectorOptions", () => {
  it("oculta una provincia deshabilitada aunque tenga municipios activos", () => {
    const options = buildLocationSelectorOptions(locations);
    expect(options.provinces.map((p) => p.id)).toEqual(["matanzas"]);
  });

  it("oculta los municipios de provincias deshabilitadas", () => {
    const options = buildLocationSelectorOptions(locations);
    expect(options.municipalities.map((m) => m.id)).toEqual(["cardenas"]);
  });
});

describe("filterActiveDeliveryZones", () => {
  const options = buildLocationSelectorOptions(locations);
  const zones = [
    { id: "z-habana", active: true, province: "habana", municipality: "playa" },
    { id: "z-cardenas", active: true, province: "matanzas", municipality: "cardenas" },
    { id: "z-inactiva", active: false, province: "matanzas", municipality: "cardenas" },
    { id: "z-legacy", active: true, province: "", municipality: "" },
  ];

  it("oculta zonas de provincias deshabilitadas y zonas inactivas", () => {
    expect(filterActiveDeliveryZones(zones, options).map((z) => z.id)).toEqual([
      "z-cardenas",
      "z-legacy",
    ]);
  });

  it("oculta zonas de municipios deshabilitados", () => {
    const withDisabledMunicipality = buildLocationSelectorOptions({
      provinces: [{ id: "matanzas", name: "Matanzas", active: true }],
      municipalities: [
        { id: "cardenas", name: "Cárdenas", active: false, province: "matanzas" },
        { id: "colon", name: "Colón", active: true, province: "matanzas" },
      ],
    });
    const result = filterActiveDeliveryZones(
      [
        { id: "z-cardenas", active: true, province: "matanzas", municipality: "cardenas" },
        { id: "z-colon", active: true, province: "matanzas", municipality: "colon" },
      ],
      withDisabledMunicipality
    );
    expect(result.map((z) => z.id)).toEqual(["z-colon"]);
  });
});

describe("inactiveLocationLabels", () => {
  it("devuelve las etiquetas de provincia y municipio deshabilitados", () => {
    expect(inactiveLocationLabels("habana", "playa", locations)).toEqual([
      "Provincia: La Habana",
    ]);
  });

  it("detecta también un municipio deshabilitado", () => {
    const withDisabledMunicipality = {
      ...locations,
      municipalities: locations.municipalities.map((m) =>
        m.id === "cardenas" ? { ...m, active: false } : m
      ),
    };
    expect(inactiveLocationLabels("matanzas", "cardenas", withDisabledMunicipality)).toEqual([
      "Municipio: Cárdenas",
    ]);
  });

  it("devuelve vacío cuando ambas ubicaciones están habilitadas", () => {
    expect(inactiveLocationLabels("matanzas", "cardenas", locations)).toEqual([]);
  });
});

describe("isZoneHiddenByLocation", () => {
  it("marca zonas de provincias o municipios deshabilitados", () => {
    expect(isZoneHiddenByLocation({ province: "habana", municipality: "playa" }, locations)).toBe(true);
  });

  it("no marca zonas de ubicaciones habilitadas ni zonas sin ubicación", () => {
    expect(isZoneHiddenByLocation({ province: "matanzas", municipality: "cardenas" }, locations)).toBe(false);
    expect(isZoneHiddenByLocation({}, locations)).toBe(false);
  });
});
