export interface PublicLocationOption {
  id: string;
  name: string;
  active: boolean;
}

export interface PublicMunicipalityOption extends PublicLocationOption {
  province: string;
}

/**
 * Opciones visibles en el selector de ubicación: solo provincias activas con
 * municipios activos, y solo los municipios de esas provincias.
 */
export function buildLocationSelectorOptions(data: {
  provinces: PublicLocationOption[];
  municipalities: PublicMunicipalityOption[];
}) {
  const activeMunicipalities = data.municipalities.filter((m) => m.active !== false);
  const withMunicipalities = new Set(activeMunicipalities.map((m) => m.province));
  const provinces = data.provinces.filter(
    (p) => p.active !== false && withMunicipalities.has(p.id)
  );
  const activeProvinceIds = new Set(provinces.map((p) => p.id));
  const municipalities = activeMunicipalities.filter((m) => activeProvinceIds.has(m.province));
  return { provinces, municipalities };
}

/**
 * Zonas de entrega visibles: excluye zonas inactivas y las ligadas a
 * provincias o municipios deshabilitados. Las zonas legacy sin provincia ni
 * municipio asignados se conservan (valen para cualquier ubicación).
 */
export function filterActiveDeliveryZones<
  T extends { active?: boolean; province?: string; municipality?: string },
>(
  zones: T[],
  options: ReturnType<typeof buildLocationSelectorOptions>
): T[] {
  const provinceIds = new Set(options.provinces.map((p) => p.id));
  const municipalityIds = new Set(options.municipalities.map((m) => m.id));
  return zones.filter(
    (z) =>
      z.active !== false &&
      (!z.province || provinceIds.has(z.province)) &&
      (!z.municipality || municipalityIds.has(z.municipality))
  );
}

/** Etiquetas de la provincia y el municipio seleccionados que están deshabilitados. */
export function inactiveLocationLabels(
  provinceId: string,
  municipalityId: string,
  locations: {
    provinces: PublicLocationOption[];
    municipalities: PublicMunicipalityOption[];
  }
): string[] {
  const labels: string[] = [];
  const province = locations.provinces.find((p) => p.id === provinceId);
  if (province && province.active === false) labels.push(`Provincia: ${province.name}`);
  const municipality = locations.municipalities.find((m) => m.id === municipalityId);
  if (municipality && municipality.active === false) labels.push(`Municipio: ${municipality.name}`);
  return labels;
}

/** Una zona queda oculta al cliente si su provincia o municipio está deshabilitado. */
export function isZoneHiddenByLocation(
  zone: { province?: string; municipality?: string },
  locations: {
    provinces: PublicLocationOption[];
    municipalities: PublicMunicipalityOption[];
  }
): boolean {
  return (
    inactiveLocationLabels(zone.province || "", zone.municipality || "", locations).length > 0
  );
}
