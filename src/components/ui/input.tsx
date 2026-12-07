import * as React from "react";

import { cn } from "@/lib/utils";
import { controlVariants, type ControlSize } from "@/components/ui/control";

export interface InputProps extends Omit<React.ComponentProps<"input">, "size"> {
  /** `default` 44 px · `sm` 36 px (filtros). Ver control.ts */
  size?: Exclude<ControlSize, "auto">;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, type, size, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        controlVariants({ size }),
        "py-2 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
        className,
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = "Input";

export { Input };
