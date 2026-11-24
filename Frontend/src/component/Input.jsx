import { fieldClass } from "./ui/ui";

export default function Input({
  type = "text",
  placeholder,
  value,
  onChange,
  className = "",
  required = false,
}) {
  return (
    <input
      type={type}
      placeholder={placeholder}
      value={value}
      onChange={onChange}
      required={required}
      className={`${fieldClass} ${className}`}
    />
  );
}
