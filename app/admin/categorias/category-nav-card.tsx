"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, LayoutGrid, Loader2, RotateCcw, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { useAuthStore } from "@/lib/auth-context";
import { toast } from "@/lib/toast";
import {
  getSettingsAction,
  updateSettingsAction,
} from "@/app/actions/admin-extras";

/**
 * Control del menú «Categorías» de la tienda móvil.
 *
 * Dos ajustes, guardados juntos con el botón:
 *  - `categoryCards`: mostrar cada categoría como tarjeta con su imagen.
 *  - `categoriesNavList`: cuáles aparecen y en qué orden. Vacío = todas, en
 *    orden alfabético (el comportamiento de siempre).
 *
 * No se guarda al toque porque el orden y la selección se tocan varias veces
 * seguidas: guardar solo al final evita escrituras a medias en la tienda.
 */
export function CategoryNavCard({ categoryNames }: { categoryNames: string[] }) {
  const token = useAuthStore((s) => s.token);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cards, setCards] = useState(false);
  const [list, setList] = useState<string[]>([]);
  const [savedCards, setSavedCards] = useState(false);
  const [savedList, setSavedList] = useState<string[]>([]);

  useEffect(() => {
    if (!token) return;
    getSettingsAction(token)
      .then((s) => {
        setCards(s.categoryCards === true);
        setSavedCards(s.categoryCards === true);
        const chosen = (s.categoriesNavList ?? []).filter((n) =>
          categoryNames.includes(n),
        );
        setList(chosen);
        setSavedList(chosen);
      })
      .catch(() => toast.error("No se pudo cargar el menú de categorías"))
      .finally(() => setLoading(false));
    // categoryNames cambia cuando se crea o borra una categoría.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, categoryNames.join("|")]);

  /** Categorías elegidas, en orden, y luego el resto por nombre. */
  const ordered = useMemo(() => {
    const chosen = list.filter((n) => categoryNames.includes(n));
    const rest = categoryNames.filter((n) => !chosen.includes(n));
    return [...chosen, ...rest];
  }, [categoryNames, list]);

  const toggle = useCallback((name: string, on: boolean) => {
    setList((prev) => (on ? [...prev, name] : prev.filter((n) => n !== name)));
  }, []);

  const move = useCallback(
    (name: string, dir: -1 | 1) => {
      setList((prev) => {
        const at = prev.indexOf(name);
        if (at < 0) return prev;
        const to = at + dir;
        if (to < 0 || to >= prev.length) return prev;
        const next = [...prev];
        [next[at], next[to]] = [next[to], next[at]];
        return next;
      });
    },
    [],
  );

  const dirty =
    cards !== savedCards ||
    list.length !== savedList.length ||
    list.some((n, i) => n !== savedList[i]);

  const handleSave = async () => {
    if (!token) return;
    setSaving(true);
    try {
      await updateSettingsAction(
        { categoryCards: cards, categoriesNavList: list },
        token,
      );
      setSavedCards(cards);
      setSavedList(list);
      toast.success("Menú de categorías guardado");
    } catch {
      toast.error("No se pudo guardar el menú de categorías");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setCards(savedCards);
    setList(savedList);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <LayoutGrid className="h-5 w-5" />
          Menú de la tienda
        </CardTitle>
        <CardDescription>
          Cómo se ven las categorías en el menú del móvil y cuáles aparecen.
          Con el interruptor apagado se muestran como botones redondos.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex items-start justify-between gap-4 rounded-lg border p-4">
          <div className="min-w-0">
            <p className="text-sm font-medium">Tarjetas con imagen</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Cada categoría muestra su imagen y su nombre dentro de la tarjeta.
            </p>
          </div>
          <Switch checked={cards} onCheckedChange={setCards} aria-label="Tarjetas con imagen" />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium">Categorías en el menú</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Sin ninguna marcada se muestran todas, en orden alfabético.
              </p>
            </div>
            {list.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setList([])}
              >
                Quitar todas
              </Button>
            )}
          </div>

          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : ordered.length === 0 ? (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              Todavía no hay categorías. Crea una para que aparezca aquí.
            </p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {ordered.map((name) => {
                const chosen = list.includes(name);
                const at = list.indexOf(name);
                return (
                  <li
                    key={name}
                    className="flex items-center gap-3 px-3 py-2.5"
                  >
                    <Checkbox
                      checked={chosen}
                      onCheckedChange={(v) => toggle(name, v === true)}
                      aria-label={`Mostrar ${name} en el menú`}
                    />
                    <span className="min-w-0 flex-1 truncate text-sm">{name}</span>
                    {chosen && (
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                        {at + 1}
                      </span>
                    )}
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        disabled={!chosen || at === 0}
                        onClick={() => move(name, -1)}
                        aria-label={`Subir ${name}`}
                      >
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        disabled={!chosen || at === list.length - 1}
                        onClick={() => move(name, 1)}
                        aria-label={`Bajar ${name}`}
                      >
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
          <Button
            type="button"
            onClick={handleSave}
            disabled={saving || !dirty}
            className="w-full sm:w-auto"
          >
            {saving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Guardar menú
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleReset}
            disabled={!dirty || saving}
            className="w-full sm:w-auto"
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Descartar cambios
          </Button>
          {dirty && (
            <span className="text-xs text-muted-foreground">
              Hay cambios sin guardar.
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
