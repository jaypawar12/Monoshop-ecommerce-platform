
import React from "react";

type ButtonVariant = "primary" | "secondary" | "danger";
type ButtonSize = "small" | "medium" | "large";

interface ButtonProps {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  onClick?: () => void;
}

export function Button({
  label,
  variant = "primary",
  size = "medium",
  disabled = false,
  loading = false,
  onClick,
}: ButtonProps) {
  const styles: React.CSSProperties = {
    border: "none",
    borderRadius: "6px",
    cursor: disabled || loading ? "not-allowed" : "pointer",
    fontWeight: 600,
    opacity: disabled || loading ? 0.6 : 1,

    background:
      variant === "primary"
        ? "#2563eb"
        : variant === "secondary"
        ? "#64748b"
        : "#dc2626",

    color: "#ffffff",

    padding:
      size === "small"
        ? "6px 12px"
        : size === "large"
        ? "14px 24px"
        : "10px 18px",

    fontSize:
      size === "small"
        ? "12px"
        : size === "large"
        ? "16px"
        : "14px",
  };

  return (
    <button
      style={styles}
      disabled={disabled || loading}
      onClick={onClick}
    >
      {loading ? "Loading..." : label}
    </button>
  );
}
