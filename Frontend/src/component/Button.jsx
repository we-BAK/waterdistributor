import { primaryButtonClass, secondaryButtonClass } from "./ui/ui";

export default function Button({
  children,
  onClick,
  variant = "primary",
  className = "",
  type = "button",
}) {
  const variants = {
    primary: primaryButtonClass,
    secondary: secondaryButtonClass,
  };

  return (
    <button type={type} onClick={onClick} className={`${variants[variant] || variants.primary} ${className}`}>
      {children}
    </button>
  );
}
