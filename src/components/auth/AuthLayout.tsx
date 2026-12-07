import type { ReactNode } from "react";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface AuthLayoutProps {
  title: ReactNode;
  description?: ReactNode;
  /** Logo or icon above the title */
  media?: ReactNode;
  /** Card width: `md` forms (default), `lg` longer forms */
  width?: "md" | "lg";
  children: ReactNode;
  /** Content outside the card (version label, dialogs) */
  outside?: ReactNode;
}

/**
 * Pages outside the app shell (login, sign-up, password reset…): same background,
 * centered card, one h1 and the same spacing everywhere.
 */
export function AuthLayout({ title, description, media, width = "md", children, outside }: AuthLayoutProps) {
  return (
    <div className="relative flex min-h-dvh items-center justify-center bg-linear-to-br from-primary-light via-background to-secondary p-4">
      <Card className={cn("w-full shadow-strong", width === "lg" ? "max-w-2xl" : "max-w-md")}>
        <CardHeader className="items-center gap-2 text-center">
          {media && <div className="mb-2 flex justify-center">{media}</div>}
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
      {outside}
    </div>
  );
}

export default AuthLayout;
