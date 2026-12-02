#!/usr/bin/env node
/**
 * Asegura que `offers` tenga el campo `usd_only` (booleano).
 * 
 * Si el campo ya existe, no toca nada.
 * Si no existe, lo añade y marca las ofertas existentes en `true`.
 * 
 * Idempotente: no cambia ofertas que ya tengan el campo con valor diferente.
 */

import PocketBase from "pocketbase";
import fs from "node:fs";
import path from "node:path";

const envPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf-8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

const PB_URL =
  process.env.NEXT_PUBLIC_POCKETBASE_URL ||
  "https://everything-hay-mercatoma.pockethost.io";
const ADMIN_EMAIL = process.env.POCKETBASE_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.POCKETBASE_ADMIN_PASSWORD;

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error(
    "Faltan POCKETBASE_ADMIN_EMAIL o POCKETBASE_ADMIN_PASSWORD en el entorno."
  );
  process.exit(1);
}

const pb = new PocketBase(PB_URL);
pb.autoCancellation(false);
await pb.admins.authWithPassword(ADMIN_EMAIL, ADMIN_PASSWORD);

const offers = await pb.collections.getOne("offers");
const fields = offers.fields ?? offers.schema ?? [];

// Check if usd_only field already exists
const usdOnlyExists = fields.some(field => field.name === "usd_only");
if (!usdOnlyExists) {
  await pb.collections.update(offers.id, {
    fields: [
      ...fields,
      { name: "usd_only", type: "boolean", required: false },
    ],
  });
  console.log('Campo "usd_only" añadido a offers.');
} else {
  console.log('El campo "usd_only" ya existe en offers.');
}

// Backfill idempotente: solo ofertas sin valor explícito true/false? PB boolean default may be null/undefined.
// Marcamos en true las que no tengan usd_only === true ni false explícito manejado por admin.
// Para seguridad, solo seteamos las que no son false.
let page = 1;
let updated = 0;
while (true) {
  const res = await pb.collection("offers").getList(page, 200);
  for (const rec of res.items) {
    if (rec.usd_only !== true && rec.usd_only !== false) {
      await pb.collection("offers").update(rec.id, { usd_only: true });
      updated++;
    }
  }
  if (page >= res.totalPages) break;
  page++;
}
console.log(`Backfill usd_only=true aplicado a ${updated} oferta(s) sin valor.`);