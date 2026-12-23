import { categories } from "@/lib/galleryCategories";

export function CategoryField({ value, onChange, disabled }: {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  return (
    <label className="block text-sm font-medium">
      Kategorija
      <select className="mt-2 block h-11 w-full rounded-md border bg-background px-3 text-base"
        value={value} disabled={disabled} onChange={event => onChange(event.target.value)}>
        <option value="">Automatski prema nazivu i opisu</option>
        {categories.map(category => <option key={category}>{category}</option>)}
      </select>
    </label>
  );
}
