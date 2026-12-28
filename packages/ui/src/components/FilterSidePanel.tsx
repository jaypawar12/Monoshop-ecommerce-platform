import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Check,
  ChevronDown,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import "./FilterSidePanel.css";

export interface FilterSidePanelProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  activeCount?: number;
  onReset?: () => void;
  resetLabel?: string;
  applyLabel?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export interface FilterSectionProps {
  label: string;
  icon?: ReactNode;
  children: ReactNode;
}

export interface FilterSelectOption {
  value: string;
  label: string;
}

export interface FilterSelectProps {
  value: string;
  options: FilterSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  icon?: ReactNode;
  onChange: (value: string) => void;
}

export function FilterSection({ label, icon, children }: FilterSectionProps) {
  return (
    <div className="filter-section">
      <div className="filter-section-label">
        {icon}
        <span>{label}</span>
      </div>
      {children}
    </div>
  );
}

export function FilterSelect({
  value,
  options,
  placeholder = "Select option",
  searchPlaceholder = "Search...",
  icon,
  onChange,
}: FilterSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wrapRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = options.find((o) => o.value === value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };

    const focusTimer = window.setTimeout(() => {
      searchRef.current?.focus();
    }, 30);

    document.addEventListener("mousedown", handleOutside);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("mousedown", handleOutside);
    };
  }, [open]);

  return (
    <div className="filter-dd-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`filter-dd-trigger ${open ? "open" : ""}`}
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery("");
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="filter-dd-trigger-left">
          {icon}
          <span>{selected?.label ?? placeholder}</span>
        </span>
        <ChevronDown size={15} className="filter-dd-chevron" />
      </button>

      {open && (
        <div className="filter-dd-menu" role="listbox">
          <div className="filter-dd-search-wrap">
            <Search size={13} />
            <input
              ref={searchRef}
              type="text"
              className="filter-dd-search"
              placeholder={searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="filter-dd-list">
            {filtered.length === 0 ? (
              <div className="filter-dd-empty">No matches found</div>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`filter-dd-item ${isSelected ? "selected" : ""}`}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                      setQuery("");
                    }}
                  >
                    <span className="filter-dd-item-left">
                      {icon}
                      <span>{opt.label}</span>
                    </span>
                    {isSelected && <Check size={14} />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function FilterSidePanel({
  open,
  onClose,
  title = "Filters",
  subtitle = "Refine the results shown in the table",
  activeCount = 0,
  onReset,
  resetLabel = "Reset All",
  applyLabel = "Done",
  children,
  footer,
}: FilterSidePanelProps) {
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  return (
    <>
      <div
        className={`filter-panel-backdrop ${open ? "open" : ""}`}
        onClick={onClose}
        aria-hidden={!open}
      />

      <aside
        className={`filter-side-panel ${open ? "open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        aria-hidden={!open}
      >
        <div className="filter-panel-header">
          <div className="filter-panel-title-wrap">
            <span className="filter-panel-icon">
              <SlidersHorizontal size={16} />
            </span>
            <div>
              <h2 className="filter-panel-title">
                {title}
                {activeCount > 0 && (
                  <span className="filter-panel-badge">{activeCount}</span>
                )}
              </h2>
              {subtitle && <p className="filter-panel-subtitle">{subtitle}</p>}
            </div>
          </div>

          <button
            type="button"
            className="filter-panel-close"
            onClick={onClose}
            aria-label="Close filters"
          >
            <X size={16} />
          </button>
        </div>

        <div className="filter-panel-body">{children}</div>

        <div className="filter-panel-footer">
          {footer ? (
            footer
          ) : (
            <>
              {onReset && (
                <button
                  type="button"
                  className="filter-panel-footer-btn"
                  onClick={onReset}
                  disabled={activeCount === 0}
                >
                  <RotateCcw size={14} /> {resetLabel}
                </button>
              )}
              <button
                type="button"
                className="filter-panel-footer-btn primary"
                onClick={onClose}
              >
                {applyLabel}
              </button>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
