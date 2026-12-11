import { cn } from "@/lib/utils";

/** Round avatar with an initial fallback. */
export function Avatar({
  src,
  name,
  size = 40,
  className,
}: {
  src: string | null | undefined;
  name: string;
  size?: number;
  className?: string;
}) {
  const style = { width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.4)) };
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" style={style} className={cn("shrink-0 rounded-full object-cover", className)} />;
  }
  return (
    <span
      aria-hidden
      style={style}
      className={cn("grid shrink-0 place-items-center rounded-full bg-sage font-semibold text-surface", className)}
    >
      {(name.trim().charAt(0) || "?").toUpperCase()}
    </span>
  );
}
