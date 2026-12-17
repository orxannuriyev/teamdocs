import type { ComponentProps } from "react";

const variants = {
  primary: "bg-ink text-white hover:bg-ink/90 disabled:bg-ink/50",
  secondary: "bg-sheet text-ink border border-rule hover:bg-faint disabled:text-muted",
  ghost: "text-ink hover:bg-ink/5 disabled:text-muted",
  danger: "bg-danger text-white hover:bg-danger/90 disabled:bg-danger/50",
};

export function buttonClass(variant: keyof typeof variants = "secondary", extra = "") {
  return `inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-md px-3.5 text-sm font-semibold transition-colors ${variants[variant]} ${extra}`;
}

export function Button({
  variant = "secondary",
  className = "",
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof variants }) {
  return <button type={type} className={buttonClass(variant, className)} {...props} />;
}
