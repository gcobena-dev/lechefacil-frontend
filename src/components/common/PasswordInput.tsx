import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input, type InputProps } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";

/** Password field with the show/hide button: the same in every auth and account form. */
const PasswordInput = React.forwardRef<HTMLInputElement, Omit<InputProps, "type">>(({ className, size, ...props }, ref) => {
  const { t } = useTranslation();
  const [visible, setVisible] = React.useState(false);
  return (
    <div className="relative">
      <Input ref={ref} type={visible ? "text" : "password"} size={size} className={cn("pr-11", className)} {...props} />
      <Button
        type="button"
        variant="ghost"
        size={size === "sm" ? "sm" : "icon"}
        className={cn("absolute right-0 top-0 text-muted-foreground hover:bg-transparent hover:text-foreground", size === "sm" && "w-9 px-0")}
        aria-label={visible ? t("auth.hidePassword") : t("auth.showPassword")}
        aria-pressed={visible}
        onClick={() => setVisible((v) => !v)}
      >
        {visible ? <EyeOff /> : <Eye />}
      </Button>
    </div>
  );
});
PasswordInput.displayName = "PasswordInput";

export { PasswordInput };
