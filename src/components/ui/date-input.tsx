import * as React from "react";
import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * Sistema de diseño — fecha. Usa el selector nativo (el mejor en el celular) con el mismo
 * aspecto que Input. `value` y `onChange` en formato YYYY-MM-DD.
 */
const DateInput = React.forwardRef<HTMLInputElement, Omit<InputProps, "type">>(({ className, ...props }, ref) => (
  <Input
    ref={ref}
    type="date"
    className={cn(
      "tabular-nums [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-60 hover:[&::-webkit-calendar-picker-indicator]:opacity-100 dark:[&::-webkit-calendar-picker-indicator]:invert",
      className,
    )}
    {...props}
  />
));
DateInput.displayName = "DateInput";

export { DateInput };
