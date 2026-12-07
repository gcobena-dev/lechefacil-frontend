import * as React from "react";

import { cn } from "@/lib/utils";
import { controlVariants } from "@/components/ui/control";

type TextareaProps = React.ComponentPropsWithoutRef<"textarea">;

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(controlVariants({ size: "auto" }), "min-h-20 items-start", className)}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";

export { Textarea };
