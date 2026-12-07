import { useState } from "react";
import { cn } from "@/lib/utils";
import { animalInitials } from "@/utils/animals";

interface AnimalAvatarProps {
  src?: string | null;
  name?: string | null;
  tag?: string | null;
  className?: string;
  /** Rounded square instead of a circle. */
  square?: boolean;
  onClick?: () => void;
}

/**
 * The animal's photo, or its initials when there is no photo or the photo
 * fails to load (expired signed URL, missing S3 object). Never shows the
 * browser's broken-image icon nor reserves empty space.
 */
export function AnimalAvatar({ src, name, tag, className, square, onClick }: AnimalAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = !!src && failedSrc !== src;
  const label = [tag, name].filter(Boolean).join(" · ");

  return (
    <div
      className={cn(
        "relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden bg-muted text-muted-foreground font-semibold",
        square ? "rounded-md" : "rounded-full",
        onClick && "cursor-pointer",
        className
      )}
      onClick={onClick}
      title={label || undefined}
    >
      {showImage ? (
        <img
          src={src!}
          alt={label}
          className="h-full w-full object-cover"
          loading="lazy"
          onError={() => setFailedSrc(src!)}
        />
      ) : (
        <span aria-label={label || undefined} className="select-none text-[0.8em] leading-none">
          {animalInitials(name, tag)}
        </span>
      )}
    </div>
  );
}

export default AnimalAvatar;
