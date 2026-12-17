/** Each person keeps one colour everywhere, so it's easy to see whose document is whose. */
const PERSON_COLORS = ["#1d4ed8", "#15803d", "#a16207", "#6d28d9", "#0f766e", "#be185d"];

export function personColor(email: string) {
  let hash = 0;
  for (const char of email) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return PERSON_COLORS[hash % PERSON_COLORS.length];
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts.at(-1)![0] : "")).toUpperCase() || "?";
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}
