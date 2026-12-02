"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Layers3,
  Plus,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import { FoodImage } from "@/components/menu/food-image";
import { isMenuImageUrl, MENU_IMAGE_ERROR } from "@/lib/menu-images";

type MenuCategory = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
};

type CategoriesResponse = {
  success?: boolean;
  categories?: MenuCategory[];
  category?: MenuCategory;
  message?: string;
  error?: string;
};

export default function MenuCategoriesPage() {
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<string>();
  const mutation = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [listError, setListError] = useState("");

  const loadCategories = useCallback(async () => {
    const response = await fetch("/api/admin/menu/categories", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });

    const data = (await response.json()) as CategoriesResponse;

    if (!response.ok) {
      throw new Error(
        data.error || "Unable to retrieve menu categories."
      );
    }

    setCategories(data.categories || []);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadInitialCategories() {
      try {
        const response = await fetch(
          "/api/admin/menu/categories",
          {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
          }
        );

        const data =
          (await response.json()) as CategoriesResponse;

        if (!active) return;

        if (!response.ok) {
          setListError(
            data.error || "Unable to retrieve menu categories."
          );
          return;
        }

        setCategories(data.categories || []);
      } catch {
        if (active) {
          setListError(
            "Could not connect to the Menu Categories API."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadInitialCategories();

    return () => {
      active = false;
    };
  }, []);

  async function handleRefresh() {
    if (refreshing) return;

    setRefreshing(true);
    setListError("");

    try {
      await loadCategories();
    } catch (caughtError) {
      setListError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to refresh categories."
      );
    } finally {
      setRefreshing(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving) return;

    setError("");
    setSuccess("");

    const cleanName = name.trim();
    const cleanDescription = description.trim();
    const cleanImageUrl = imageUrl.trim();
    const parsedSortOrder = Number(sortOrder);

    if (cleanName.length < 2 || cleanName.length > 80) {
      setError("Category name must contain 2–80 characters.");
      return;
    }

    if (cleanDescription.length > 500) {
      setError("Description must be 500 characters or fewer.");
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

    if (cleanImageUrl && !isMenuImageUrl(cleanImageUrl)) {
      setError(MENU_IMAGE_ERROR);
      return;
    }

    if (mutation.current) return;
    mutation.current = true;
    setSaving(true);

    try {
      const response = await fetch(
        "/api/admin/menu/categories",
        {
          method: editing ? "PATCH" : "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...(editing && { id: editing }),
            name: cleanName,
            description: cleanDescription,
            imageUrl: cleanImageUrl,
            sortOrder: parsedSortOrder,
            isActive,
          }),
        }
      );

      const data =
        (await response.json()) as CategoriesResponse;

      if (!response.ok) {
        setError(
          data.error || "Unable to create menu category."
        );
        return;
      }

      setSuccess(
        data.message || "Menu category created successfully."
      );

      resetForm();

      try {
        await loadCategories();
      } catch {
        setListError(
          "Category saved, but the directory could not refresh."
        );
      }
    } catch {
      setError(
        "Unable to contact the server. Check that Next.js is running."
      );
    } finally {
      mutation.current = false;
      setSaving(false);
    }
  }

  const activeCount = categories.filter(
    (category) => category.isActive
  ).length;

  function resetForm() {
    setEditing(undefined);
    setName("");
    setDescription("");
    setImageUrl("");
    setSortOrder("0");
    setIsActive(true);
  }

  function startEdit(category: MenuCategory) {
    setError("");
    setSuccess("");
    setEditing(category.id);
    setName(category.name);
    setDescription(category.description ?? "");
    setImageUrl(category.imageUrl ?? "");
    setSortOrder(String(category.sortOrder));
    setIsActive(category.isActive);
    formRef.current?.querySelector("input")?.focus();
  }

  async function remove(category: MenuCategory) {
    if (mutation.current || !window.confirm(`Delete "${category.name}"? Only empty categories can be deleted.`)) return;
    mutation.current = true;
    setSaving(true);
    setListError("");
    setSuccess("");
    try {
      const response = await fetch("/api/admin/menu/categories", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: category.id, confirm: true }),
      });
      const data = await response.json() as CategoriesResponse;
      if (!response.ok) throw new Error(data.error || "Unable to delete this category.");
      setCategories((current) => current.filter((entry) => entry.id !== category.id));
      if (editing === category.id) resetForm();
      setSuccess("Category deleted.");
    } catch (error) {
      setListError(error instanceof Error ? error.message : "Unable to delete this category.");
    } finally {
      mutation.current = false;
      setSaving(false);
    }
  }

  const previewUrl = isMenuImageUrl(imageUrl.trim()) ? imageUrl.trim() : null;

  return (
    <main id="content" tabIndex={-1} className="min-h-screen bg-cream px-5 py-10 text-forest">
      <div className="mx-auto max-w-6xl">
        <Link
          href="/admin"
          className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-stone-600 hover:text-forest"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Admin Dashboard
        </Link>

        <header className="mb-9">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-sm bg-[#efe4d5]">
            <BookOpen className="h-7 w-7 text-[#a8753b]" />
          </div>

          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#a8753b]">
            Restaurant Administration
          </p>

          <h1 className="mt-3 font-serif text-4xl font-semibold sm:text-5xl">
            Menu Categories
          </h1>

          <p className="mt-3 max-w-2xl leading-relaxed text-stone-600">
            Organise the Ember & Oak dining experience into
            beautiful, easy-to-explore menu sections.
          </p>
        </header>

        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-sm border border-stone-200 bg-white p-5">
            <Layers3 className="mb-3 h-6 w-6 text-[#a8753b]" />
            <p className="text-sm text-stone-500">Total Categories</p>
            <p className="mt-2 text-3xl font-semibold">
              {categories.length}
            </p>
          </div>

          <div className="rounded-sm border border-stone-200 bg-white p-5">
            <Eye className="mb-3 h-6 w-6 text-green-700" />
            <p className="text-sm text-stone-500">Active Categories</p>
            <p className="mt-2 text-3xl font-semibold">
              {activeCount}
            </p>
          </div>

          <div className="rounded-sm border border-stone-200 bg-white p-5">
            <EyeOff className="mb-3 h-6 w-6 text-stone-500" />
            <p className="text-sm text-stone-500">Inactive Categories</p>
            <p className="mt-2 text-3xl font-semibold">
              {categories.length - activeCount}
            </p>
          </div>
        </div>

        <div className="grid items-start gap-8 lg:grid-cols-5">
          <section className="rounded-sm border border-stone-200 bg-white p-6  lg:col-span-2">
            <div className="mb-7 flex items-center gap-3">
              <div className="rounded-sm bg-[#f3eadc] p-3">
                <Plus className="h-6 w-6 text-[#a8753b]" />
              </div>

              <div>
                <h2 className="text-xl font-semibold">
                  Add Category
                </h2>
                <p className="mt-1 text-sm text-stone-500">
                  {editing ? "Update the selected menu section." : "Create a new menu section."}
                </p>
              </div>
            </div>

            <form ref={formRef} onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="category-name"
                  className="mb-2 block text-sm font-semibold"
                >
                  Category Name
                </label>

                <input
                  id="category-name"
                  required
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  disabled={saving}
                  placeholder="e.g. Main Courses"
                  className="w-full rounded-sm border border-stone-200 px-4 py-3 outline-none focus:border-[#a8753b]"
                />
              </div>

              <div>
                <label
                  htmlFor="category-description"
                  className="mb-2 block text-sm font-semibold"
                >
                  Description
                </label>

                <textarea
                  id="category-description"
                  rows={3}
                  maxLength={500}
                  value={description}
                  onChange={(event) =>
                    setDescription(event.target.value)
                  }
                  disabled={saving}
                  placeholder="Describe this menu category..."
                  className="w-full resize-y rounded-sm border border-stone-200 px-4 py-3 outline-none focus:border-[#a8753b]"
                />
              </div>

              <div>
                <label
                  htmlFor="category-image"
                  className="mb-2 block text-sm font-semibold"
                >
                  Category Image URL
                </label>

                <input
                  id="category-image"
                  type="text"
                  maxLength={2048}
                  value={imageUrl}
                  onChange={(event) =>
                    setImageUrl(event.target.value)
                  }
                  disabled={saving}
                  placeholder="https://example.com/image.jpg"
                  className="w-full rounded-sm border border-stone-200 px-4 py-3 outline-none focus:border-[#a8753b]"
                />

                <p className="mt-2 text-xs text-stone-500">
                  Optional. Use a publicly accessible HTTPS image.
                </p>
              </div>

              <div className="overflow-hidden rounded-sm border border-dashed border-stone-200 bg-[#faf8f4]">
                <div className="relative h-48">
                  <FoodImage key={previewUrl} url={previewUrl} alt="Category image preview" />
                </div>
              </div>

              <div>
                <label
                  htmlFor="category-order"
                  className="mb-2 block text-sm font-semibold"
                >
                  Display Order
                </label>

                <input
                  id="category-order"
                  type="number"
                  min={0}
                  max={100000}
                  step={1}
                  required
                  value={sortOrder}
                  onChange={(event) =>
                    setSortOrder(event.target.value)
                  }
                  disabled={saving}
                  className="w-full rounded-sm border border-stone-200 px-4 py-3 outline-none focus:border-[#a8753b]"
                />

                <p className="mt-2 text-xs text-stone-500">
                  Lower numbers appear first.
                </p>
              </div>

              <label className="flex cursor-pointer items-center gap-3 rounded-sm border border-stone-200 p-4">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(event) =>
                    setIsActive(event.target.checked)
                  }
                  disabled={saving}
                  className="h-4 w-4 accent-[#172720]"
                />

                <div>
                  <p className="text-sm font-semibold">
                    Active Category
                  </p>
                  <p className="text-xs text-stone-500">
                    Include this section in the customer menu.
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
                disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-sm bg-[#172720] px-5 py-4 font-semibold text-white transition hover:bg-[#294438] disabled:opacity-50"
              >
                <Plus className="h-5 w-5" />
                {saving ? "Saving Category..." : editing ? "Save Changes" : "Create Category"}
              </button>
              {editing && <button type="button" disabled={saving} onClick={resetForm} className="text-sm font-semibold underline">Cancel editing</button>}
            </form>
          </section>

          <section className="rounded-sm border border-stone-200 bg-white p-6  lg:col-span-3">
            <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold">
                  Existing Categories
                </h2>
                <p className="mt-2 text-sm text-stone-500">
                  Categories saved in Neon PostgreSQL.
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleRefresh()}
                disabled={refreshing || loading}
                className="inline-flex items-center gap-2 rounded-sm border border-stone-200 px-4 py-2 text-sm font-semibold hover:bg-stone-50 disabled:opacity-50"
              >
                <RefreshCw className="h-4 w-4" />
                {refreshing ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            {listError && (
              <p
                role="alert"
                className="mb-5 rounded-sm bg-red-50 p-4 text-sm text-red-700"
              >
                {listError}
              </p>
            )}

            {loading ? (
              <p className="py-16 text-center text-sm text-stone-500">
                Loading menu categories...
              </p>
            ) : categories.length === 0 ? (
              <div className="rounded-sm border border-dashed border-stone-200 bg-[#faf8f4] px-6 py-16 text-center">
                <Layers3 className="mx-auto mb-4 h-10 w-10 text-stone-400" />

                <h3 className="text-lg font-semibold">
                  No categories yet
                </h3>

                <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-stone-500">
                  Start by creating your first category. It will
                  appear here once saved in NeonDB.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {categories.map((category) => (
                  <article
                    key={category.id}
                    className="overflow-hidden rounded-sm border border-stone-200 transition hover:border-[#d2b58c]"
                  >
                    <div className="flex flex-col sm:flex-row">
                      <div className="relative h-40 sm:h-auto sm:min-h-40 sm:w-40 sm:shrink-0">
                        <FoodImage key={category.imageUrl} url={category.imageUrl} alt={category.name} />
                      </div>

                      <div className="min-w-0 flex-1 p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <h3 className="text-lg font-semibold">
                            {category.name}
                          </h3>

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              category.isActive
                                ? "bg-green-50 text-green-700"
                                : "bg-stone-100 text-stone-600"
                            }`}
                          >
                            {category.isActive
                              ? "Active"
                              : "Inactive"}
                          </span>
                        </div>

                        <p className="mt-2 break-all text-xs text-[#a8753b]">
                          /{category.slug}
                        </p>

                        <p className="mt-3 text-sm leading-relaxed text-stone-600">
                          {category.description ||
                            "No description provided."}
                        </p>

                        <div className="mt-4 flex flex-wrap gap-4 text-xs text-stone-500">
                          <span>
                            Display order: {category.sortOrder}
                          </span>

                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Saved in NeonDB
                          </span>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-4">
                          <button type="button" disabled={saving || refreshing} className="text-sm font-semibold text-[#70491f] underline disabled:opacity-50" onClick={() => startEdit(category)}>Edit</button>
                          <button type="button" disabled={saving || refreshing} className="text-sm font-semibold text-red-800 underline disabled:opacity-50" onClick={() => void remove(category)}>Delete</button>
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
                This page uses an administrator-protected API.
                Move or remove any dishes before deleting their category.
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
