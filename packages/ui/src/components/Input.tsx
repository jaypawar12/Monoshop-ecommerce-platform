
import React from "react";

interface InputProps {
  label: string;
  placeholder?: string;
  type?: "text" | "email" | "password" | "number";
  value?: string;
  disabled?: boolean;
  error?: string;
  onChange?: (value: string) => void;
}

export function Input({
  label,
  placeholder,
  type = "text",
  value,
  disabled = false,
  error,
  onChange,
}: InputProps) {
  return (
    <div style={{ marginBottom: "16px" }}>
      <label
        style={{
          display: "block",
          marginBottom: "6px",
          fontWeight: 600,
        }}
      >
        {label}
      </label>

      <input
        type={type}
        placeholder={placeholder}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.value)}
        style={{
          width: "100%",
          padding: "10px 12px",
          border: error ? "1px solid #dc2626" : "1px solid #cbd5e1",
          borderRadius: "6px",
          outline: "none",
          boxSizing: "border-box",
        }}
      />

      {error && (
        <p style={{ color: "#dc2626", fontSize: "12px" }}>
          {error}
        </p>
      )}
    </div>
  );
}
