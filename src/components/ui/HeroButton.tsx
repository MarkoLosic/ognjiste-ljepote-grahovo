import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

interface HeroButtonProps {
  children: ReactNode;
  to: string;
  className?: string;
  variant?: "primary" | "outline";
}

export function HeroButton({ 
  children, 
  to,
  className,
  variant = "primary" 
}: HeroButtonProps) {
  return (
    <Link
      to={to}
      className={cn(
        "inline-block px-8 py-4 rounded-md font-medium text-base transition-all duration-300 transform hover:scale-105",
        variant === "primary" && "bg-primary-foreground text-primary hover:bg-primary-foreground/90 shadow-lg hover:shadow-xl",
        variant === "outline" && "border-2 border-primary-foreground text-primary-foreground hover:bg-primary-foreground/10",
        className
      )}
    >
      {children}
    </Link>
  );
}
