"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChefHat,
  Clock3,
  Leaf,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";

import { FoodImage } from "@/components/menu/food-image";
import { isMenuImageUrl, MENU_IMAGE_ERROR, MENU_IMAGE_PREFIX } from "@/lib/menu-images";

type Category = {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
};

type MenuItem = {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  isAvailable: boolean;
  isFeatured: boolean;
  isVegetarian: boolean;
  preparationTimeMinutes: number | null;
  sortOrder: number;
};

type CategoryResponse = {
  success?: boolean;
  categories?: Category[];
  error?: string;
};

type ItemResponse = {
  success?: boolean;
  items?: MenuItem[];
  item?: Omit<MenuItem, "categoryName">;
  error?: string;
  message?: string;
};

const currencyFormatter = new Intl.NumberFormat("en-PK", {
  style: "currency",
  currency: "PKR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

type ItemValues = Omit<MenuItem, "id" | "categoryName" | "slug">;

const actionClass = "rounded-sm border border-stone-200 px-3 py-2 text-sm font-semibold hover:bg-cream disabled:opacity-50";

function openEditor(dialog: HTMLDialogElement | null) {
  if (dialog && !dialog.open) dialog.showModal();
}

function DishForm({
  item, categories, photos, photoError, saving, loading, onSave, onCancel,
}: {
  item?: MenuItem;
  categories: Category[];
  photos: string[] | null;
  photoError: string;
  saving: boolean;
  loading: boolean;
  onSave: (values: Partial<ItemValues>) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const formId = useId();
  const activeCategories = categories.filter((category) => category.isActive);
  const categoryOptions = categories.filter((category) =>
    category.isActive || category.id === item?.categoryId,
  );
  const [name, setName] = useState(item?.name ?? "");
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [price, setPrice] = useState(item ? String(item.price) : "");
  const [imageUrl, setImageUrl] = useState(item?.imageUrl ?? "");

  const [isAvailable, setIsAvailable] = useState(item?.isAvailable ?? true);
  const [isFeatured, setIsFeatured] = useState(item?.isFeatured ?? false);
  const [isVegetarian, setIsVegetarian] = useState(item?.isVegetarian ?? false);

  const [preparationTime, setPreparationTime] = useState(String(item?.preparationTimeMinutes ?? ""));
  const [sortOrder, setSortOrder] = useState(String(item?.sortOrder ?? 0));

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError("");
    setSuccess("");

    const cleanName = name.trim();
    const cleanDescription = description.trim();
    const cleanImageUrl = imageUrl.trim();

    const parsedPrice = Number(price);
    const parsedSortOrder = Number(sortOrder);

    const parsedPreparationTime = preparationTime.trim()
      ? Number(preparationTime)
      : null;

    if (cleanName.length < 2 || cleanName.length > 120) {
      setError("Dish name must contain 2–120 characters.");
      return;
    }

    if (!categoryId) {
      setError("Please select a menu category.");
      return;
    }

    const selectedCategory = categories.find(
      (category) => category.id === categoryId
    );

    if (categoryId !== item?.categoryId && !selectedCategory?.isActive) {
      setError("Please select an active menu category.");
      return;
    }

    if (cleanDescription.length > 1000) {
      setError(
        "Description must contain 1000 characters or fewer."
      );
      return;
    }

    if (
      !Number.isSafeInteger(parsedPrice) ||
      parsedPrice < 1 ||
      parsedPrice > 10000000
    ) {
      setError(
        "Price must be between PKR 1 and PKR 10,000,000."
      );
      return;
    }

    if (
      !Number.isInteger(parsedSortOrder) ||
      parsedSortOrder < 0 ||
      parsedSortOrder > 100000
    ) {
      setError("Display order must be between 0 and 100000.");
      return;
    }

    if (
      parsedPreparationTime !== null &&
      (!Number.isInteger(parsedPreparationTime) ||
        parsedPreparationTime < 1 ||
        parsedPreparationTime > 1440)
    ) {
      setError(
        "Preparation time must be between 1 and 1440 minutes."
      );
      return;
    }

    if (cleanImageUrl && cleanImageUrl !== item?.imageUrl && !isMenuImageUrl(cleanImageUrl)) {
      setError(MENU_IMAGE_ERROR);
      return;
    }

    const values: ItemValues = {
      categoryId,
      name: cleanName,
      description: cleanDescription || null,
      price: parsedPrice,
      imageUrl: cleanImageUrl || null,
      isAvailable,
      isFeatured,
      isVegetarian,
      preparationTimeMinutes: parsedPreparationTime,
      sortOrder: parsedSortOrder,
    };
    // Leave fields untouched when they have not changed, including inactive categories.
    const changes = item
      ? Object.fromEntries((Object.keys(values) as (keyof ItemValues)[])
          .filter((key) => values[key] !== item[key])
          .map((key) => [key, values[key]]))
      : values;

    if (Object.keys(changes).length === 0) {
      setSuccess("No changes to save.");
      return;
    }

    try {
      const saved = await onSave(changes);
      if (!saved || item) return;
      setSuccess(`${cleanName} has been added to the Ember & Oak menu.`);
      setName("");
      setDescription("");
      setPrice("");
      setImageUrl("");
      setPreparationTime("");
      setSortOrder("0");
      setIsAvailable(true);
      setIsFeatured(false);
      setIsVegetarian(false);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to save the dish.");
    }
  }

  const previewUrl = imageUrl.trim();

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label
          htmlFor={`${formId}-dish-name`}
          className="mb-2 block text-sm font-semibold"
        >
          Dish Name
        </label>

        <input
          id={`${formId}-dish-name`}
          required
          minLength={2}
          maxLength={120}
          value={name}
          onChange={(event) =>
            setName(event.target.value)
          }
          disabled={saving}
          placeholder="e.g. Chicken Karahi"
          className="w-full rounded-sm border border-stone-200 px-4 py-3 outline-none focus:border-[#a8753b]"
        />
      </div>

      <div>
        <label
          htmlFor={`${formId}-dish-category`}
          className="mb-2 block text-sm font-semibold"
        >
          Menu Category
        </label>

        <select
          id={`${formId}-dish-category`}
          required
          value={categoryId}
          onChange={(event) =>
            setCategoryId(event.target.value)
          }
          disabled={saving || loading}
          className="w-full rounded-sm border border-stone-200 bg-white px-4 py-3 outline-none focus:border-[#a8753b]"
        >
          <option value="">
            Select a category
          </option>

          {categoryOptions.map((category) => (
            <option
              key={category.id}
              value={category.id}
            >
              {category.name}{!category.isActive && " (inactive)"}
            </option>
          ))}
        </select>

        {!item && activeCategories.length === 0 && !loading && (
          <p className="mt-2 text-xs text-red-600">
            Create an active category before adding dishes.
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor={`${formId}-dish-description`}
          className="mb-2 block text-sm font-semibold"
        >
          Description
        </label>

        <textarea
          id={`${formId}-dish-description`}
          rows={4}
          maxLength={1000}
          value={description}
          onChange={(event) =>
            setDescription(event.target.value)
          }
          disabled={saving}
          placeholder="Describe the ingredients, flavours, and dining experience..."
          className="w-full resize-y rounded-sm border border-stone-200 px-4 py-3 outline-none focus:border-[#a8753b]"
        />
      </div>

      <div>
        <label
          htmlFor={`${formId}-dish-price`}
          className="mb-2 block text-sm font-semibold"
        >
          Price (PKR)
        </label>

        <div className="flex overflow-hidden rounded-sm border border-stone-200 focus-within:border-[#a8753b]">
          <span className="flex items-center bg-cream px-4 text-sm font-semibold text-stone-600">
            Rs.
          </span>

          <input
            id={`${formId}-dish-price`}
            type="number"
            min={1}
            max={10000000}
            step={1}
            required
            value={price}
            onChange={(event) =>
              setPrice(event.target.value)
            }
            disabled={saving}
            placeholder="e.g. 1650"
            className="w-full px-4 py-3 outline-none"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor={`${formId}-dish-image`}
          className="mb-2 block text-sm font-semibold"
        >
          Food Image Path or URL
        </label>

        <input
          id={`${formId}-dish-image`}
          maxLength={2048}
          value={imageUrl}
          onChange={(event) =>
            setImageUrl(event.target.value)
          }
          disabled={saving}
          placeholder="/images/menu/chicken-karahi.webp"
          className="w-full rounded-sm border border-stone-200 px-4 py-3 outline-none focus:border-[#a8753b]"
        />

        <p className="mt-2 text-xs text-stone-500">
          Choose a local photograph below or enter a public HTTPS image URL. Clear the field to remove the photograph.
        </p>
      </div>

      <details className="rounded-sm border border-stone-200 bg-white p-4">
        <summary className="cursor-pointer text-sm font-semibold">Choose a local photograph</summary>
        {photoError ? (
          <p role="alert" className="mt-3 text-sm text-red-700">{photoError}</p>
        ) : photos === null ? (
          <p className="mt-3 text-sm text-stone-600">Loading photographs…</p>
        ) : photos.length > 0 ? (
          <div className="mt-3 grid max-h-64 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
            {photos.map((path) => {
              const label = path.slice(MENU_IMAGE_PREFIX.length).replace(/\.[^.]+$/, "").replaceAll("-", " ");
              return (
                <button
                  key={path}
                  type="button"
                  aria-pressed={imageUrl.trim() === path}
                  onClick={() => setImageUrl(path)}
                  disabled={saving}
                  className="min-w-0 overflow-hidden rounded-lg border border-stone-200 text-left aria-pressed:border-[#a8753b] aria-pressed:bg-[#f3eadc] disabled:opacity-50"
                >
                  <span className="relative block aspect-[4/3]">
                    <FoodImage url={path} alt="" />
                  </span>
                  <span className="block break-words px-2 py-1 text-xs font-medium capitalize">{label}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="mt-3 text-sm text-stone-600">No local photographs found.</p>
        )}
      </details>

      <div className="relative h-56 overflow-hidden rounded-sm border border-dashed border-stone-200">
        <FoodImage key={previewUrl} url={previewUrl} alt="Food photograph preview" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
        <div>
          <label
            htmlFor={`${formId}-preparation-time`}
            className="mb-2 block text-sm font-semibold"
          >
            Preparation Time (minutes)
          </label>

          <div className="relative">
            <Clock3 className="absolute left-4 top-3.5 h-5 w-5 text-stone-400" />

            <input
              id={`${formId}-preparation-time`}
              type="number"
              min={1}
              max={1440}
              step={1}
              value={preparationTime}
              onChange={(event) =>
                setPreparationTime(event.target.value)
              }
              disabled={saving}
              placeholder="e.g. 25"
              className="w-full rounded-sm border border-stone-200 py-3 pl-12 pr-4 outline-none focus:border-[#a8753b]"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor={`${formId}-dish-sort-order`}
            className="mb-2 block text-sm font-semibold"
          >
            Display Order
          </label>

          <input
            id={`${formId}-dish-sort-order`}
            type="number"
            min={0}
            max={100000}
            step={1}
            value={sortOrder}
            onChange={(event) =>
              setSortOrder(event.target.value)
            }
            disabled={saving}
            required
            className="w-full rounded-sm border border-stone-200 px-4 py-3 outline-none focus:border-[#a8753b]"
          />
        </div>
      </div>

      {/* Availability */}
      <label className="flex cursor-pointer items-center gap-3 rounded-sm border border-stone-200 p-4">
        <input
          type="checkbox"
          checked={isAvailable}
          onChange={(event) =>
            setIsAvailable(event.target.checked)
          }
          disabled={saving}
          className="h-4 w-4 accent-[#172720]"
        />

        <div>
          <p className="text-sm font-semibold">
            Available for Ordering
          </p>

          <p className="text-xs text-stone-500">
            Uncheck to mark this dish as Sold Out.
          </p>
        </div>
      </label>

      {/* Featured */}
      <label className="flex cursor-pointer items-center gap-3 rounded-sm border border-stone-200 p-4">
        <input
          type="checkbox"
          checked={isFeatured}
          onChange={(event) =>
            setIsFeatured(event.target.checked)
          }
          disabled={saving}
          className="h-4 w-4 accent-[#172720]"
        />

        <div>
          <p className="text-sm font-semibold">
            Featured Dish
          </p>

          <p className="text-xs text-stone-500">
            Highlight this dish in featured menu sections.
          </p>
        </div>
      </label>

      {/* Vegetarian */}
      <label className="flex cursor-pointer items-center gap-3 rounded-sm border border-stone-200 p-4">
        <input
          type="checkbox"
          checked={isVegetarian}
          onChange={(event) =>
            setIsVegetarian(event.target.checked)
          }
          disabled={saving}
          className="h-4 w-4 accent-[#172720]"
        />

        <div>
          <p className="text-sm font-semibold">
            Vegetarian Dish
          </p>

          <p className="text-xs text-stone-500">
            Identify dishes suitable for vegetarian customers.
          </p>
        </div>
      </label>

      {error && (
        <p
          role="alert"
          className="rounded-sm bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {success && (
        <p
          role="status"
          className="rounded-sm bg-green-50 p-4 text-sm text-green-800"
        >
          {success}
        </p>
      )}

      <button
        type="submit"
        disabled={saving || (!item && activeCategories.length === 0)}
        className="flex w-full items-center justify-center gap-2 rounded-sm bg-[#172720] px-5 py-4 font-semibold text-white transition hover:bg-[#294438] disabled:opacity-50"
      >
        {!item && <Plus className="h-5 w-5" />}

        {saving
          ? "Saving Menu Item..."
          : item ? "Save Changes" : "Create Menu Item"}
      </button>
      {onCancel && (
        <button type="button" disabled={saving} onClick={onCancel} className={actionClass + " w-full"}>
          Cancel
        </button>
      )}
    </form>
  );
}

export default function AdminMenuItemsPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [photos, setPhotos] = useState<string[] | null>(null);
  const [photoError, setPhotoError] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [pending, setPending] = useState<string | null>(null);
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [listSuccess, setListSuccess] = useState("");
  const requestInProgress = useRef(false);
  const [listError, setListError] = useState("");

  const [filterCategory, setFilterCategory] = useState("all");

  const loadMenuData = useCallback(async () => {
    const [categoryResponse, itemResponse] = await Promise.all([
      fetch("/api/admin/menu/categories", {
        credentials: "same-origin",
        cache: "no-store",
      }),
      fetch("/api/admin/menu/items", {
        credentials: "same-origin",
        cache: "no-store",
      }),
    ]);

    const categoryData =
      (await categoryResponse.json()) as CategoryResponse;

    const itemData =
      (await itemResponse.json()) as ItemResponse;

    if (!categoryResponse.ok) {
      throw new Error(
        categoryData.error || "Unable to load menu categories."
      );
    }

    if (!itemResponse.ok) {
      throw new Error(
        itemData.error || "Unable to load menu items."
      );
    }

    setCategories(categoryData.categories ?? []);
    setItems(itemData.items ?? []);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadInitialData() {
      try {
        const [categoryResponse, itemResponse] =
          await Promise.all([
            fetch("/api/admin/menu/categories", {
              credentials: "same-origin",
              cache: "no-store",
            }),
            fetch("/api/admin/menu/items", {
              credentials: "same-origin",
              cache: "no-store",
            }),
          ]);

        const categoryData =
          (await categoryResponse.json()) as CategoryResponse;

        const itemData =
          (await itemResponse.json()) as ItemResponse;

        if (!active) return;

        if (!categoryResponse.ok) {
          setListError(
            categoryData.error || "Unable to load categories."
          );
          return;
        }

        if (!itemResponse.ok) {
          setListError(
            itemData.error || "Unable to load menu items."
          );
          return;
        }

        setCategories(categoryData.categories ?? []);
        setItems(itemData.items ?? []);
      } catch {
        if (active) {
          setListError(
            "Could not connect to the restaurant menu API."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadInitialData();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function loadPhotos() {
      try {
        const response = await fetch("/api/admin/menu/images", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Could not load local menu photographs.");
        const data = (await response.json()) as { images: string[] };
        setPhotos(data.images);
      } catch {
        if (!controller.signal.aborted) setPhotoError("Could not load local menu photographs. Reload the page to try again.");
      }
    }
    void loadPhotos();
    return () => controller.abort();
  }, []);

  async function handleRefresh() {
    if (requestInProgress.current || loading) return;
    requestInProgress.current = true;
    setRefreshing(true);
    setListError("");

    try {
      await loadMenuData();
    } catch (caughtError) {
      setListError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to refresh the menu."
      );
    } finally {
      requestInProgress.current = false;
      setRefreshing(false);
    }
  }

  async function mutate(
    method: "POST" | "PATCH" | "DELETE",
    item: MenuItem | null,
    successMessage: string,
    values?: Partial<ItemValues>,
    closeEditor = false,
  ) {
    if (requestInProgress.current) return false;
    requestInProgress.current = true;
    setPending(item?.id ?? "create");
    setListError("");
    setListSuccess("");

    try {
      const endpoint = item
        ? `/api/admin/menu/items/${encodeURIComponent(item.id)}`
        : "/api/admin/menu/items";
      const response = await fetch(endpoint, {
        method,
        credentials: "same-origin",
        ...(values && {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        }),
      });
      const data = (await response.json().catch(() => null)) as ItemResponse | null;
      if (!response.ok || !data?.success) {
        throw new Error(data?.error || "The menu request failed. Please try again.");
      }

      if (method === "DELETE") {
        setItems((current) => current.filter((dish) => dish.id !== item?.id));
      } else if (data.item) {
        const updated = data.item;
        const category = categories.find(({ id }) => id === updated.categoryId);
        const dish = { ...updated, categoryName: category?.name ?? item?.categoryName ?? "" };
        setItems((current) => item
          ? current.map((entry) => entry.id === item.id ? dish : entry)
          : [...current, dish]);
      }

      if (closeEditor) setEditing(null);
      if (item) setListSuccess(successMessage);
      try {
        await loadMenuData();
      } catch {
        setListError("The change was saved, but the menu list could not refresh.");
      }
      return true;
    } finally {
      requestInProgress.current = false;
      setPending(null);
    }
  }

  async function changeItem(
    item: MenuItem,
    change: Partial<ItemValues> | null,
    message: string,
  ) {
    if (requestInProgress.current) return;
    if (change === null && !window.confirm(`Delete ?${item.name}? permanently?`)) return;
    try {
      await mutate(change ? "PATCH" : "DELETE", item, message, change ?? undefined);
    } catch (error) {
      setListError(error instanceof Error ? error.message : "Unable to update the menu.");
    }
  }

  const busy = pending !== null || refreshing;
  const activeCategories = categories.filter((category) => category.isActive);

  const filteredItems =
    filterCategory === "all"
      ? items
      : items.filter(
          (item) => item.categoryId === filterCategory
        );

  const availableCount = items.filter(
    (item) => item.isAvailable
  ).length;

  const featuredCount = items.filter(
    (item) => item.isFeatured
  ).length;


  return (
    <main id="content" tabIndex={-1} className="min-h-screen bg-cream px-5 py-10 text-forest">
      <div className="mx-auto max-w-7xl">
        <Link
          href="/admin"
          className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-stone-600 hover:text-forest"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Admin Dashboard
        </Link>

        <header className="mb-9">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-sm bg-[#efe4d5]">
            <ChefHat className="h-7 w-7 text-[#a8753b]" />
          </div>

          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#a8753b]">
            Restaurant Administration
          </p>

          <h1 className="mt-3 font-serif text-4xl font-semibold sm:text-5xl">
            Menu Management
          </h1>

          <p className="mt-3 max-w-2xl leading-relaxed text-stone-600">
            Create beautiful dishes, set prices, manage food
            photographs, and control what your customers can
            order.
          </p>

          <Link
            href="/admin/menu/categories"
            className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#a8753b] hover:underline"
          >
            <BookOpen className="h-4 w-4" />
            Manage Menu Categories
          </Link>
        </header>

        {/* Menu Statistics */}
        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-sm border border-stone-200 bg-white p-5">
            <UtensilsCrossed className="mb-3 h-6 w-6 text-[#a8753b]" />

            <p className="text-sm text-stone-500">
              Total Menu Items
            </p>

            <p className="mt-2 text-3xl font-semibold">
              {items.length}
            </p>
          </div>

          <div className="rounded-sm border border-stone-200 bg-white p-5">
            <CheckCircle2 className="mb-3 h-6 w-6 text-green-700" />

            <p className="text-sm text-stone-500">
              Available Dishes
            </p>

            <p className="mt-2 text-3xl font-semibold">
              {availableCount}
            </p>
          </div>

          <div className="rounded-sm border border-stone-200 bg-white p-5">
            <Sparkles className="mb-3 h-6 w-6 text-[#a8753b]" />

            <p className="text-sm text-stone-500">
              Featured Dishes
            </p>

            <p className="mt-2 text-3xl font-semibold">
              {featuredCount}
            </p>
          </div>
        </div>

        <div className="grid items-start gap-8 lg:grid-cols-5">
          {/* Add Dish Form */}
          <section className="rounded-sm border border-stone-200 bg-white p-6  lg:col-span-2">
            <div className="mb-7 flex items-center gap-3">
              <div className="rounded-sm bg-[#f3eadc] p-3">
                <Plus className="h-6 w-6 text-[#a8753b]" />
              </div>

              <div>
                <h2 className="text-xl font-semibold">
                  Add Menu Item
                </h2>

                <p className="mt-1 text-sm text-stone-500">
                  Create a new restaurant dish.
                </p>
              </div>
            </div>

            <DishForm
              categories={activeCategories}
              photos={photos}
              photoError={photoError}
              loading={loading}
              saving={busy}
              onSave={(values) => mutate("POST", null, "", values)}
            />
          </section>

          {/* Existing Menu Items */}
          <section className="rounded-sm border border-stone-200 bg-white p-6  lg:col-span-3">
            <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold">
                  Existing Menu Items
                </h2>

                <p className="mt-2 text-sm text-stone-500">
                  Dishes saved in Neon PostgreSQL.
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleRefresh()}
                disabled={busy || loading}
                className="inline-flex items-center gap-2 rounded-sm border border-stone-200 px-4 py-2 text-sm font-semibold hover:bg-stone-50 disabled:opacity-50"
              >
                <RefreshCw className="h-4 w-4" />

                {refreshing ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            {/* Category Filter */}
            <div className="mb-6">
              <label
                htmlFor="menu-filter"
                className="mb-2 block text-sm font-semibold"
              >
                Filter by Category
              </label>

              <select
                id="menu-filter"
                value={filterCategory}
                onChange={(event) =>
                  setFilterCategory(event.target.value)
                }
                className="w-full rounded-sm border border-stone-200 bg-white px-4 py-3 outline-none focus:border-[#a8753b]"
              >
                <option value="all">All Categories</option>

                {categories.map((category) => (
                  <option
                    key={category.id}
                    value={category.id}
                  >
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            {listSuccess && (
              <p role="status" className="mb-5 rounded-sm bg-green-50 p-4 text-sm text-green-800">
                {listSuccess}
              </p>
            )}

            {listError && (
              <p
                role="alert"
                className="mb-5 rounded-sm bg-red-50 p-4 text-sm text-red-700"
              >
                {listError}
              </p>
            )}

            {loading ? (
              <div className="py-16 text-center text-sm text-stone-500">
                Loading restaurant menu...
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="rounded-sm border border-dashed border-stone-200 bg-[#faf8f4] px-6 py-16 text-center">
                <ChefHat className="mx-auto mb-4 h-10 w-10 text-stone-400" />

                <h3 className="text-lg font-semibold">
                  No menu items found
                </h3>

                <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-stone-500">
                  Start by creating your first dish.
                  It will appear here once saved in NeonDB.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {filteredItems.map((item) => (
                  <article
                    key={item.id}
                    className="overflow-hidden rounded-sm border border-stone-200 transition hover:border-[#d2b58c]"
                  >
                    <div className="flex flex-col sm:flex-row">
                      <div className="relative h-52 sm:h-auto sm:min-h-48 sm:w-40 sm:shrink-0 lg:w-36 xl:w-48">
                        <FoodImage key={item.imageUrl} url={item.imageUrl} alt={item.name} />
                      </div>

                      <div className="min-w-0 flex-1 break-words p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-[#a8753b]">
                              {item.categoryName}
                            </p>

                            <h3 className="mt-2 font-serif text-xl font-semibold">
                              {item.name}
                            </h3>
                          </div>

                          <p className="text-lg font-bold text-forest">
                            {currencyFormatter.format(item.price)}
                          </p>
                        </div>

                        <p className="mt-3 text-sm leading-relaxed text-stone-600">
                          {item.description ||
                            "No description provided."}
                        </p>

                        <div className="mt-4 flex flex-wrap gap-2">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              item.isAvailable
                                ? "bg-green-50 text-green-700"
                                : "bg-red-50 text-red-700"
                            }`}
                          >
                            {item.isAvailable
                              ? "Available"
                              : "Sold Out"}
                          </span>

                          {item.isFeatured && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                              <Sparkles className="h-3 w-3" />
                              Featured
                            </span>
                          )}

                          {item.isVegetarian && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                              <Leaf className="h-3 w-3" />
                              Vegetarian
                            </span>
                          )}
                        </div>

                        <div className="mt-5 flex flex-wrap gap-4 text-xs text-stone-500">
                          {item.preparationTimeMinutes && (
                            <span className="inline-flex items-center gap-1">
                              <Clock3 className="h-3.5 w-3.5" />

                              {item.preparationTimeMinutes} min
                            </span>
                          )}

                          <span>
                            Display order: {item.sortOrder}
                          </span>

                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Saved in NeonDB
                          </span>
                        </div>

                        <div className="mt-5 flex flex-wrap gap-2 border-t border-stone-100 pt-4">
                          <button type="button" className={actionClass} disabled={busy} onClick={() => setEditing(item)}>
                            Edit
                          </button>
                          <button
                            type="button"
                            className={actionClass}
                            disabled={busy}
                            onClick={() => void changeItem(
                              item,
                              { isAvailable: !item.isAvailable },
                              item.isAvailable ? `${item.name} is sold out.` : `${item.name} is available.`,
                            )}
                          >
                            {item.isAvailable ? "Mark Sold Out" : "Mark Available"}
                          </button>
                          <button
                            type="button"
                            className={actionClass}
                            disabled={busy}
                            onClick={() => void changeItem(
                              item,
                              { isFeatured: !item.isFeatured },
                              item.isFeatured ? `${item.name} is unfeatured.` : `${item.name} is featured.`,
                            )}
                          >
                            {item.isFeatured ? "Unfeature" : "Feature"}
                          </button>
                          <button
                            type="button"
                            className={actionClass + " text-red-700 hover:bg-red-50"}
                            disabled={busy}
                            onClick={() => void changeItem(item, null, `${item.name} was deleted.`)}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}

            <div className="mt-7 flex items-start gap-3 rounded-sm bg-cream p-4">
              <ShieldCheck className="h-5 w-5 shrink-0 text-[#a8753b]" />

              <p className="text-xs leading-relaxed text-stone-600">
                Menu changes require administrator access.
              </p>
            </div>
          </section>
        </div>

        {editing && (
          <dialog
            ref={openEditor}
            aria-labelledby="edit-dish-title"
            onCancel={(event) => {
              event.preventDefault();
              if (!requestInProgress.current) setEditing(null);
            }}
            className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-sm border border-stone-200 bg-cream p-5 text-forest shadow-xl backdrop:bg-[#172720]/60 sm:p-8"
          >
            <h2 id="edit-dish-title" className="mb-5 break-words font-serif text-2xl font-semibold">
              Edit {editing.name}
            </h2>
            <DishForm
              key={editing.id}
              item={editing}
              categories={categories}
              photos={photos}
              photoError={photoError}
              loading={false}
              saving={busy}
              onCancel={() => setEditing(null)}
              onSave={(values) => mutate("PATCH", editing, `${values.name ?? editing.name} was updated.`, values, true)}
            />
          </dialog>
        )}
      </div>
    </main>
  );
}
