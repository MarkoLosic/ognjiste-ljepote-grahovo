export function normalizeName(name: string) {
  return name.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "dj");
}

export function matchesName(name: string, query: string) {
  return normalizeName(name).includes(normalizeName(query));
}

export function placeSlug(name: string) {
  return normalizeName(name).replace(/ /g, "-");
}
