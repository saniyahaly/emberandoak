export const MENU_IMAGE_PREFIX = "/images/menu/";
export const MENU_IMAGE_ERROR =
  "Choose a local menu photograph or enter a valid HTTPS image URL.";

const imageExtension = /\.(?:avif|gif|jpe?g|png|webp)$/i;
const localFilename = /^[a-z0-9]+(?:-[a-z0-9]+)*\.(?:avif|gif|jpe?g|png|webp)$/;
const editorialDishes = new Set(["chicken-biryani", "chicken-karahi", "chicken-tikka", "gulab-jamun", "seekh-kebab"]);

export function editorialMenuImage(url: string | null): string | null {
  if (!url?.startsWith(MENU_IMAGE_PREFIX) || !url.endsWith(".webp")) return url;
  const dish = url.slice(MENU_IMAGE_PREFIX.length, -".webp".length);
  return editorialDishes.has(dish) ? `${MENU_IMAGE_PREFIX}${dish}-editorial.webp` : url;
}

export function isLocalMenuImage(value: string) {
  return value.startsWith(MENU_IMAGE_PREFIX) &&
    localFilename.test(value.slice(MENU_IMAGE_PREFIX.length));
}

export function isMenuImageUrl(value: string) {
  if (value.length > 2048 || /[\s\\\p{Cc}]/u.test(value)) return false;
  if (isLocalMenuImage(value)) return true;
  if (!/^https:\/\/[^/]/i.test(value)) return false;

  try {
    const url = new URL(value);
    const filename = decodeURIComponent(url.pathname.split("/").at(-1) ?? "");
    // Some image services use extensionless URLs and choose the format via query parameters.
    return !url.username && !url.password &&
      (!filename.includes(".") || imageExtension.test(filename));
  } catch {
    return false;
  }
}
