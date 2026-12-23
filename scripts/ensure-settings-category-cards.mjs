#!/usr/bin/env node
/**
 * Asegura que `settings` tenga los campos del menú de categorías:
 *
 *   category_cards       (bool)  mostrar las categorías del menú como tarjetas
 *   categories_nav_list  (json)  categorías elegidas y su orden (vacío = todas)
 *
 * Sin los campos, PocketBase aceptaría la escritura y la descartaría en
 * silencio: el admin guardaría la elección y el menú no cambiaría.
 * Idempotente: los campos que ya existen no se tocan.
 *
 *   node scripts/ensure-settings-category-cards.mjs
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
    "Faltan POCKETBASE_ADMIN_EMAIL o POCKETBASE_ADMIN_PASSWORD en el entorno.",
  );
  process.exit(1);
}

const pb = new PocketBase(PB_URL);
pb.autoCancellation(false);
await pb.admins.authWithPassword(ADMIN_EMAIL, ADMIN_PASSWORD);

const WANTED = [
  { name: "category_cards", type: "bool", required: false },
  { name: "categories_nav_list", type: "json", required: false, maxSize: 20000 },
];

const settings = await pb.collections.getOne("settings");
const fields = settings.fields ?? settings.schema ?? [];

const missing = WANTED.filter(
  (wanted) => !fields.some((field) => field.name === wanted.name),
);

if (missing.length === 0) {
  console.log("Los campos del menú de categorías ya existen en settings.");
  process.exit(0);
}

// PocketBase reemplaza el array entero: se reenvían los campos actuales.
await pb.collections.update(settings.id, { fields: [...fields, ...missing] });

console.log(
  `Campos añadidos a settings: ${missing.map((f) => f.name).join(", ")}.`,
);
