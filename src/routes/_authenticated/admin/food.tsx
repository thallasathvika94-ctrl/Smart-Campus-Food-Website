import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ImagePlus, Loader2, Pencil, Plus, Trash2, UtensilsCrossed } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { PageHeader } from "@/components/page-header";
import { RouteError, RouteNotFound } from "@/components/route-states";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { inr } from "@/lib/format";
import { menuQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/admin/food")({
  head: () => ({
    meta: [
      { title: "Manage food | Smart Campus Food" },
      { name: "description", content: "Add, edit and remove canteen dishes and categories." },
      { property: "og:title", content: "Manage food | Smart Campus Food" },
      { property: "og:description", content: "Add, edit and remove canteen dishes and categories." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(menuQuery),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: FoodAdminPage,
});

type Menu = Awaited<ReturnType<NonNullable<typeof menuQuery.queryFn>>>;
type Item = Menu["items"][number];

const itemSchema = z.object({
  name: z.string().trim().min(2, "Give the dish a name").max(80),
  description: z.string().trim().max(300, "Keep the description under 300 characters"),
  price: z.coerce.number().positive("Enter a price above zero").max(100000),
  prep_minutes: z.coerce.number().int().min(1, "Preparation takes at least 1 minute").max(120),
  category_id: z.string().uuid("Choose a category"),
});

const TEN_YEARS = 60 * 60 * 24 * 365 * 10;

function FoodAdminPage() {
  const { data } = useSuspenseQuery(menuQuery);
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  const categoryName = new Map(data.categories.map((c) => [c.id, c.category_name]));
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["menu"] });
    void queryClient.invalidateQueries({ queryKey: ["admin"] });
  };

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("food_items").delete().eq("id", id);
      if (error) throw new Error("That dish could not be deleted.");
    },
    onSuccess: () => toast.success("Dish deleted"),
    onError: (e) => toast.error(e.message),
    onSettled: refresh,
  });

  return (
    <>
      <PageHeader
        title="Manage food"
        description="Everything students see on the menu."
        actions={
          <Button variant="brand" onClick={() => setEditing("new")} disabled={data.categories.length === 0}>
            <Plus />
            Add food item
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <ul className="space-y-3">
          {data.items.length === 0 && (
            <li className="rounded-2xl border border-dashed bg-card px-6 py-12 text-center text-sm text-muted-foreground">
              No dishes yet. Add a category, then your first dish.
            </li>
          )}
          {data.items.map((item) => (
            <li
              key={item.id}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border bg-card p-3 shadow-card"
            >
              <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-secondary">
                {item.image ? (
                  <img src={item.image} alt="" loading="lazy" className="size-full object-cover" />
                ) : (
                  <div className="flex size-full items-center justify-center text-muted-foreground">
                    <UtensilsCrossed />
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate font-bold">{item.name}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {inr(item.price)} · {categoryName.get(item.category_id) ?? "No category"} ·{" "}
                  {item.available ? "Available" : "Sold out"}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button variant="ghost" size="icon" onClick={() => setEditing(item)} aria-label={`Edit ${item.name}`}>
                  <Pencil />
                </Button>
                <ConfirmDelete
                  label={`Delete ${item.name}`}
                  title={`Delete ${item.name}?`}
                  description="It disappears from the menu. Past orders keep their record of it."
                  onConfirm={() => remove.mutate(item.id)}
                />
              </div>
            </li>
          ))}
        </ul>

        <CategoryPanel menu={data} onChanged={refresh} />
      </div>

      {editing && (
        <ItemDialog
          key={editing === "new" ? "new" : editing.id}
          item={editing === "new" ? null : editing}
          categories={data.categories}
          onClose={() => setEditing(null)}
          onSaved={refresh}
        />
      )}
    </>
  );
}

function ConfirmDelete({
  label,
  title,
  description,
  onConfirm,
}: {
  label: string;
  title: string;
  description: string;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon" className="text-destructive" aria-label={label}>
          <Trash2 />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function ItemDialog({
  item,
  categories,
  onClose,
  onSaved,
}: {
  item: Item | null;
  categories: Menu["categories"];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [categoryId, setCategoryId] = useState(item?.category_id ?? categories[0]?.id ?? "");
  const [available, setAvailable] = useState(item?.available ?? true);
  const [image, setImage] = useState<string | null>(item?.image ?? null);
  const [uploading, setUploading] = useState(false);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return void toast.error("Choose an image file");
    if (file.size > 5 * 1024 * 1024) return void toast.error("Choose a photo under 5 MB");
    setUploading(true);
    const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const path = `${crypto.randomUUID()}.${extension}`;
    const { error } = await supabase.storage.from("food-images").upload(path, file, { contentType: file.type });
    const signed = error ? null : await supabase.storage.from("food-images").createSignedUrl(path, TEN_YEARS);
    setUploading(false);
    if (error || !signed?.data) return void toast.error("The photo could not be uploaded. Please try again.");
    setImage(signed.data.signedUrl);
  };

  const save = useMutation({
    mutationFn: async (values: z.infer<typeof itemSchema>) => {
      const row = { ...values, available, image };
      const { error } = item
        ? await supabase.from("food_items").update(row).eq("id", item.id)
        : await supabase.from("food_items").insert(row);
      if (error) throw new Error("The dish could not be saved. Please try again.");
    },
    onSuccess: () => {
      toast.success(item ? "Dish updated" : "Dish added to the menu");
      onSaved();
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    const parsed = itemSchema.safeParse({ ...form, category_id: categoryId });
    if (!parsed.success) return void toast.error(parsed.error.issues[0]?.message ?? "Check the form");
    save.mutate(parsed.data);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{item ? `Edit ${item.name}` : "Add food item"}</DialogTitle>
          <DialogDescription>Students see this on the menu straight away.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="flex items-center gap-4">
            <div className="size-20 shrink-0 overflow-hidden rounded-xl bg-secondary">
              {image ? (
                <img src={image} alt="" className="size-full object-cover" />
              ) : (
                <div className="flex size-full items-center justify-center text-muted-foreground">
                  <UtensilsCrossed />
                </div>
              )}
            </div>
            <div>
              <Button asChild variant="outline" size="sm">
                <label>
                  {uploading ? <Loader2 className="animate-spin" /> : <ImagePlus />}
                  {image ? "Change photo" : "Upload photo"}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    disabled={uploading}
                    onChange={(e) => void upload(e.target.files?.[0])}
                  />
                </label>
              </Button>
              <p className="mt-1 text-xs text-muted-foreground">JPG or PNG, up to 5 MB.</p>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="food-name">Name</Label>
            <Input id="food-name" name="name" defaultValue={item?.name ?? ""} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="food-description">Description</Label>
            <Textarea id="food-description" name="description" rows={2} defaultValue={item?.description ?? ""} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="food-price">Price (₹)</Label>
              <Input id="food-price" name="price" type="number" min="1" step="0.5" defaultValue={item?.price ?? ""} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="food-prep">Preparation time (minutes)</Label>
              <Input id="food-prep" name="prep_minutes" type="number" min="1" max="120" defaultValue={item?.prep_minutes ?? 10} required />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="food-category">Category</Label>
            <Select value={categoryId} onValueChange={setCategoryId}>
              <SelectTrigger id="food-category">
                <SelectValue placeholder="Choose a category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.category_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center justify-between rounded-xl border p-3">
            <Label htmlFor="food-available">Available to order</Label>
            <Switch id="food-available" checked={available} onCheckedChange={setAvailable} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="brand" disabled={save.isPending || uploading}>
              {save.isPending && <Loader2 className="animate-spin" />}
              {item ? "Save changes" : "Add to menu"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CategoryPanel({ menu, onChanged }: { menu: Menu; onChanged: () => void }) {
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);

  const add = useMutation({
    mutationFn: async () => {
      const clean = name.trim();
      if (clean.length < 2 || clean.length > 40) throw new Error("Use 2 to 40 characters for the name");
      const { error } = await supabase
        .from("food_categories")
        .insert({ category_name: clean, sort_order: menu.categories.length + 1 });
      if (error) throw new Error(error.code === "23505" ? "That category already exists" : "The category could not be added.");
    },
    onSuccess: () => {
      setName("");
      toast.success("Category added");
    },
    onError: (e) => toast.error(e.message),
    onSettled: onChanged,
  });

  const rename = useMutation({
    mutationFn: async (input: { id: string; name: string }) => {
      const clean = input.name.trim();
      if (clean.length < 2 || clean.length > 40) throw new Error("Use 2 to 40 characters for the name");
      const { error } = await supabase.from("food_categories").update({ category_name: clean }).eq("id", input.id);
      if (error) throw new Error(error.code === "23505" ? "That category already exists" : "The category could not be renamed.");
    },
    onSuccess: () => {
      setRenaming(null);
      toast.success("Category renamed");
    },
    onError: (e) => toast.error(e.message),
    onSettled: onChanged,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("food_categories").delete().eq("id", id);
      if (error) {
        throw new Error(
          error.code === "23503"
            ? "Move or delete the dishes in this category first"
            : "The category could not be deleted.",
        );
      }
    },
    onSuccess: () => toast.success("Category deleted"),
    onError: (e) => toast.error(e.message),
    onSettled: onChanged,
  });

  return (
    <aside className="h-fit rounded-2xl border bg-card p-5 shadow-card">
      <h2 className="text-lg font-bold">Categories</h2>
      <ul className="mt-3 divide-y">
        {menu.categories.map((c) => (
          <li key={c.id} className="flex items-center gap-1 py-2">
            {renaming?.id === c.id ? (
              <form
                className="flex min-w-0 flex-1 gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  rename.mutate(renaming);
                }}
              >
                <Input
                  aria-label="Category name"
                  value={renaming.name}
                  onChange={(e) => setRenaming({ id: c.id, name: e.target.value })}
                  autoFocus
                />
                <Button type="submit" size="sm" disabled={rename.isPending}>
                  Save
                </Button>
              </form>
            ) : (
              <>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {c.category_name}
                  <span className="ml-2 text-xs text-muted-foreground">
                    {menu.items.filter((i) => i.category_id === c.id).length}
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setRenaming({ id: c.id, name: c.category_name })}
                  aria-label={`Rename ${c.category_name}`}
                >
                  <Pencil />
                </Button>
                <ConfirmDelete
                  label={`Delete ${c.category_name}`}
                  title={`Delete ${c.category_name}?`}
                  description="A category can only be deleted once it has no dishes."
                  onConfirm={() => remove.mutate(c.id)}
                />
              </>
            )}
          </li>
        ))}
      </ul>
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate();
        }}
      >
        <Input
          aria-label="New category name"
          placeholder="New category"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button type="submit" disabled={add.isPending}>
          Add
        </Button>
      </form>
    </aside>
  );
}
