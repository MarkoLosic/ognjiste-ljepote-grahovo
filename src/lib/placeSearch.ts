const latin: Record<string, string> = Object.fromEntries(
  [..."абвгдђежзијклљмнњопрстћуфхцчџш"].map((letter, i) => [
    letter,
    [
      "a",
      "b",
      "v",
      "g",
      "d",
      "đ",
      "e",
      "ž",
      "z",
      "i",
      "j",
      "k",
      "l",
      "lj",
      "m",
      "n",
      "nj",
      "o",
      "p",
      "r",
      "s",
      "t",
      "ć",
      "u",
      "f",
      "h",
      "c",
      "č",
      "dž",
      "š",
    ][i],
  ]),
);
export function normalizeName(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[а-яђјљњћџ]/g, (letter) => latin[letter] ?? letter)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "dj");
}

export function matchesName(name: string, query: string) {
  return normalizeName(name).includes(normalizeName(query));
}

export function placeSlug(name: string) {
  return normalizeName(name).replace(/ /g, "-");
}
