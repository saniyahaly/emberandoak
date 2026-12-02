export function dishDisplayName(name: string): string {
  return name === name.toLowerCase()
    ? name.replace(/(^|[\s/-])\p{L}/gu, (match) => match.toUpperCase())
    : name;
}
