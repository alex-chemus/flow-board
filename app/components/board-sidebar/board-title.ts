export function onTitleClick() {}

export function boardLabel(title: string | null): string {
  if (title == null || title.trim() === "") {
    return "Без названия";
  }
  return title;
}
