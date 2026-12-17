import { initials, personColor } from "@/lib/people";
import type { Person } from "@/lib/types";

const sizes = { sm: "size-6 text-[0.625rem]", md: "size-8 text-xs", lg: "size-10 text-sm" };

export function Avatar({ person, size = "md" }: { person: Pick<Person, "name" | "email">; size?: keyof typeof sizes }) {
  return (
    <span
      aria-hidden
      className={`inline-grid shrink-0 place-items-center rounded-full font-semibold text-white ${sizes[size]}`}
      style={{ backgroundColor: personColor(person.email) }}
    >
      {initials(person.name)}
    </span>
  );
}
