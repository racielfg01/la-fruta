"use client";

import { Suspense, useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { useAdminStore, Category } from "@/lib/admin-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Plus,
  Pencil,
  Trash2,
  Tags,
  Package,
  Loader2,
  ArrowUp,
  ArrowDown,
  Save,
  RotateCcw,
  LayoutGrid,
} from "lucide-react";
import { ImageUpload } from "@/components/upload-button";
import { Switch } from "@/components/ui/switch";
import { CATEGORY_ICON_OPTIONS, categoryIcon } from "@/lib/category-icons";
import { isSvgImageUrl } from "@/lib/image-url";
import { useAuthStore } from "@/lib/auth-context";
import { toast } from "@/lib/toast";
import {
  getSettingsAction,
  updateSettingsAction,
} from "@/app/actions/admin-extras";

const emptyCategory: Omit<Category, "id"> = {
  name: "",
  description: "",
  image: "",
  icon: "",
  active: true,
  habilitada: true,
};

export default function CategoriesAdminPage() {
  return (
    <Suspense>
      <CategoriesAdmin />
    </Suspense>
  );
}

function CategoriesAdmin() {
  const searchParams = useSearchParams();
  const { categories, products, addCategory, updateCategory, deleteCategory } =
    useAdminStore();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [formData, setFormData] = useState(emptyCategory);
  const [categoryToDelete, setCategoryToDelete] = useState<string | null>(null);
  const [imageUploaded, setImageUploaded] = useState(false);

  // Menú móvil: tarjetas con imagen y orden de las categorías.
  const token = useAuthStore((s) => s.token);
  const [cards, setCards] = useState(false);
  const [savedCards, setSavedCards] = useState(false);
  const [order, setOrder] = useState<string[]>([]);
  const [savedOrder, setSavedOrder] = useState<string[]>([]);
  const [menuLoading, setMenuLoading] = useState(true);
  const [menuSaving, setMenuSaving] = useState(false);

  const categoryNames = categories.map((c) => c.name);
  const namesKey = categoryNames.join("|");

  useEffect(() => {
    if (!token) return;
    getSettingsAction(token)
      .then((s) => {
        const nombres = namesKey ? namesKey.split("|") : [];
        const guardadas = (s.categoriesNavList ?? []).filter((n) =>
          nombres.includes(n),
        );
        const orden = [
          ...guardadas,
          ...nombres.filter((n) => !guardadas.includes(n)),
        ];
        setCards(s.categoryCards === true);
        setSavedCards(s.categoryCards === true);
        setOrder(orden);
        setSavedOrder(orden);
      })
      .catch(() => toast.error("No se pudo cargar el orden de categorías"))
      .finally(() => setMenuLoading(false));
    // namesKey cambia cuando se crea o borra una categoría.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, namesKey]);

  const moveCategory = useCallback((name: string, dir: -1 | 1) => {
    setOrder((prev) => {
      const at = prev.indexOf(name);
      if (at < 0) return prev;
      const to = at + dir;
      if (to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      [next[at], next[to]] = [next[to], next[at]];
      return next;
    });
  }, []);

  const menuDirty =
    cards !== savedCards ||
    order.length !== savedOrder.length ||
    order.some((n, i) => n !== savedOrder[i]);

  const handleSaveMenu = async () => {
    if (!token) return;
    setMenuSaving(true);
    try {
      await updateSettingsAction(
        { categoryCards: cards, categoriesNavList: order },
        token,
      );
      setSavedCards(cards);
      setSavedOrder(order);
      toast.success("Orden de categorías guardado");
    } catch {
      toast.error("No se pudo guardar el orden de categorías");
    } finally {
      setMenuSaving(false);
    }
  };

  const handleResetMenu = () => {
    setCards(savedCards);
    setOrder(savedOrder);
  };

  useEffect(() => {
    if (searchParams.get("action") === "new") {
      handleNewCategory();
    }
  }, [searchParams]);

  const getProductCount = (categoryName: string) => {
    return products.filter((p) => p.category === categoryName).length;
  };

  const handleImageUpload = (url: string) => {
    setFormData((prev) => ({ ...prev, image: url }));
    setImageUploaded(true);
  };

  const handleImageUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, image: e.target.value });
    setImageUploaded(false);
  };

  const handleNewCategory = () => {
    setEditingCategory(null);
    setFormData(emptyCategory);
    setImageUploaded(false);
    setDialogOpen(true);
  };

  const handleEditCategory = (category: Category) => {
    setEditingCategory(category);
    setFormData({
      name: category.name,
      description: category.description,
      image: category.image,
      icon: category.icon || "",
      active: category.active,
      habilitada: category.habilitada,
    });
    setImageUploaded(false);
    setDialogOpen(true);
  };

  const handleDeleteClick = (id: string) => {
    setCategoryToDelete(id);
    setDeleteDialogOpen(true);
  };

  const handleConfirmDelete = () => {
    if (categoryToDelete) {
      deleteCategory(categoryToDelete);
      setCategoryToDelete(null);
    }
    setDeleteDialogOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingCategory) {
      updateCategory(editingCategory.id, formData);
    } else {
      const newCategory: Category = {
        ...formData,
        id: Date.now().toString(),
      };
      addCategory(newCategory);
    }
    setDialogOpen(false);
    setFormData(emptyCategory);
    setEditingCategory(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-serif font-bold">Categorías</h2>
          <p className="text-muted-foreground">
            Gestiona las categorías de productos
          </p>
        </div>
        <Button onClick={handleNewCategory}>
          <Plus className="mr-2 h-4 w-4" />
          Nueva Categoría
        </Button>
      </div>

      {/* Lista de categorías: una sola tabla para móvil y escritorio */}
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <CardTitle className="flex items-center gap-2">
              <Tags className="h-5 w-5" />
              Lista de Categorías ({categories.length})
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              El orden de las filas es el que se ve en el menú de la tienda
              móvil.
            </p>
          </div>
          <div className="flex items-start gap-4 rounded-lg border p-3">
            <div>
              <p className="flex items-center gap-2 text-sm font-medium">
                <LayoutGrid className="h-4 w-4" />
                Tarjetas con imagen
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Apagado: botones redondos.
              </p>
            </div>
            <Switch
              checked={cards}
              onCheckedChange={setCards}
              aria-label="Tarjetas con imagen"
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {menuLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[760px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Imagen</TableHead>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Descripción</TableHead>
                    <TableHead className="text-center">Productos</TableHead>
                    <TableHead className="text-center">Orden</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {order.map((name, index) => {
                    const category = categories.find((c) => c.name === name);
                    if (!category) return null;
                    const productCount = getProductCount(category.name);
                    const percentage =
                      products.length > 0
                        ? Math.round((productCount / products.length) * 100)
                        : 0;
                    return (
                      <TableRow key={category.id}>
                        <TableCell>
                          <div className="h-10 w-10 rounded-md overflow-hidden border shrink-0">
                            <img
                              src={category.image || '/placeholder.svg'}
                              alt={category.name}
                              className={`h-full w-full ${isSvgImageUrl(category.image) ? "object-contain" : "object-cover"}`}
                            />
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="font-medium">{category.name}</span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground line-clamp-1">
                            {category.description || "Sin descripción"}
                          </span>
                        </TableCell>
                        <TableCell className="min-w-[160px]">
                          <div className="flex items-center gap-2 text-sm">
                            <Package className="h-4 w-4 shrink-0 text-muted-foreground" />
                            <span className="whitespace-nowrap tabular-nums">
                              {productCount} ({percentage}%)
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full bg-primary transition-all"
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              disabled={index === 0}
                              onClick={() => moveCategory(name, -1)}
                              aria-label={`Subir ${name}`}
                            >
                              <ArrowUp className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              disabled={index === order.length - 1}
                              onClick={() => moveCategory(name, 1)}
                              aria-label={`Bajar ${name}`}
                            >
                              <ArrowDown className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEditCategory(category)}
                              aria-label={`Editar ${category.name}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              onClick={() => handleDeleteClick(category.id)}
                              aria-label={`Eliminar ${category.name}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {categories.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="py-10 text-center">
                        <div className="flex flex-col items-center gap-3 text-muted-foreground">
                          <Tags className="h-10 w-10" />
                          <p>No hay categorías. Crea la primera para organizar tus productos.</p>
                          <Button onClick={handleNewCategory}>
                            <Plus className="mr-2 h-4 w-4" />
                            Crear Categoría
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
            <Button
              type="button"
              onClick={handleSaveMenu}
              disabled={menuSaving || !menuDirty}
              className="w-full sm:w-auto"
            >
              {menuSaving ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              Guardar orden
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleResetMenu}
              disabled={!menuDirty || menuSaving}
              className="w-full sm:w-auto"
            >
              <RotateCcw className="mr-2 h-4 w-4" />
              Descartar cambios
            </Button>
            {menuDirty && (
              <span className="text-xs text-muted-foreground">
                Hay cambios sin guardar.
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Category Form Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingCategory ? "Editar Categoría" : "Nueva Categoría"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field>
              <FieldLabel htmlFor="name">Nombre de la categoría</FieldLabel>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                placeholder="Ej: Frutas Tropicales"
                required
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="description">Descripción</FieldLabel>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                placeholder="Describe brevemente esta categoría..."
                rows={3}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="icon">Icono de la categoría</FieldLabel>
              <div className="flex items-center gap-3">
                <select
                  id="icon"
                  value={formData.icon || ""}
                  onChange={(e) =>
                    setFormData({ ...formData, icon: e.target.value })
                  }
                  className="h-11 flex-1 rounded-lg border border-input bg-background px-3 text-sm"
                >
                  <option value="">Sin icono</option>
                  {CATEGORY_ICON_OPTIONS.map((option) => (
                    <option key={option.key} value={option.key}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {formData.icon && (
                  <img
                    src={categoryIcon(formData.icon) || undefined}
                    alt=""
                    aria-hidden="true"
                    className="h-9 w-9 shrink-0 object-contain"
                  />
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Se muestra en los filtros de la tienda. Solo hay una lista
                cerrada de iconos.
              </p>
            </Field>

            <Field>
              <FieldLabel htmlFor="image">
                Imagen de la categoría (SVG incluido)
              </FieldLabel>
              <div className="flex flex-col gap-3">
                <div className="flex gap-2">
                  <Input
                    id="image"
                    type="url"
                    value={formData.image}
                    onChange={handleImageUrlChange}
                    placeholder="https://... o sube una imagen .svg"
                    className="flex-1"
                    disabled={imageUploaded}
                  />
                  <ImageUpload
                    endpoint="categoryImage"
                    onUploadComplete={handleImageUpload}
                    disabled={imageUploaded}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Admite JPG, PNG, WebP y SVG hasta 2 MB.
                </p>
                {imageUploaded && (
                  <div className="text-sm text-green-600">
                    ✅ Imagen subida correctamente. No es necesario ingresar una URL manual.
                  </div>
                )}
              </div>
            </Field>

            {formData.image && (
              <div className="rounded-lg overflow-hidden border">
                <img
                  src={formData.image}
                  alt="Preview"
                  className={`h-32 w-full ${isSvgImageUrl(formData.image) ? "object-contain" : "object-cover"}`}
                />
              </div>
            )}

            <DialogFooter className="gap-2">
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancelar
                </Button>
              </DialogClose>
              <Button type="submit">
                {editingCategory ? "Guardar Cambios" : "Crear Categoría"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar categoría?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Los productos asociados a esta
              categoría no serán eliminados pero quedarán sin categoría asignada.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
