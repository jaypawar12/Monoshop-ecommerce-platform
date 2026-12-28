import { CalendarClock, CheckCircle2, Save } from "lucide-react";
import {
  WEEK_DAYS,
  type AreaScheduleStatus,
  type ScheduleOverride,
  type WeekDay,
} from "@mono/types";

type TimePeriod = "AM" | "PM";

export interface ScheduleFormState {
  enabled: boolean;
  startDay: WeekDay;
  startTime: string;
  endDay: WeekDay;
  endTime: string;
  override: ScheduleOverride;
}

const OVERRIDE_OPTIONS: { value: ScheduleOverride; label: string }[] = [
  { value: "AUTO", label: "Auto Schedule" },
  { value: "FORCE_OPEN", label: "Force Open" },
  { value: "FORCE_CLOSED", label: "Force Closed" },
];

const HOURS_12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTES_STEP = [
  "00", "05", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55",
];

function parse24To12(hhmm: string) {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  const safeH = Number.isNaN(h) ? 9 : Math.max(0, Math.min(23, h));
  const safeM = Number.isNaN(m) ? 0 : Math.max(0, Math.min(59, m));
  const period: TimePeriod = safeH >= 12 ? "PM" : "AM";
  const hour12 = safeH % 12 === 0 ? 12 : safeH % 12;
  return { hour12, minute: String(safeM).padStart(2, "0"), period };
}

function format12To24(hour12: number, minute: string, period: TimePeriod): string {
  let h = hour12 % 12;
  if (period === "PM") h += 12;
  return `${String(h).padStart(2, "0")}:${minute.padStart(2, "0")}`;
}

function formatTime12h(hhmm: string): string {
  const { hour12, minute, period } = parse24To12(hhmm);
  return `${hour12}:${minute} ${period}`;
}

function getDayShort(day: WeekDay): string {
  return WEEK_DAYS.find((d) => d.value === day)?.short ?? "";
}

function Time12Picker({
  value,
  disabled,
  onChange,
}: {
  value: string;
  disabled: boolean;
  onChange: (next24h: string) => void;
}) {
  const { hour12, minute, period } = parse24To12(value);
  const minuteOptions = MINUTES_STEP.includes(minute)
    ? MINUTES_STEP
    : [...MINUTES_STEP, minute].sort();

  return (
    <div className="time-picker">
      <select
        aria-label="Hour"
        value={hour12}
        disabled={disabled}
        onChange={(e) =>
          onChange(format12To24(Number(e.target.value), minute, period))
        }
      >
        {HOURS_12.map((h) => (
          <option key={h} value={h}>{h}</option>
        ))}
      </select>

      <select
        aria-label="Minute"
        value={minute}
        disabled={disabled}
        onChange={(e) => onChange(format12To24(hour12, e.target.value, period))}
      >
        {minuteOptions.map((m) => (
          <option key={m} value={m}>{m}</option>
        ))}
      </select>

      <select
        aria-label="AM or PM"
        value={period}
        disabled={disabled}
        onChange={(e) =>
          onChange(format12To24(hour12, minute, e.target.value as TimePeriod))
        }
      >
        <option value="AM">AM</option>
        <option value="PM">PM</option>
      </select>
    </div>
  );
}

interface ScheduleCardProps {
  scheduleStatus: AreaScheduleStatus | null;
  form: ScheduleFormState;
  loading: boolean;
  saving: boolean;
  message: string | null;
  error: string | null;
  onChange: (patch: Partial<ScheduleFormState>) => void;
  onSave: () => void;
}

export default function ScheduleCard({
  scheduleStatus,
  form,
  loading,
  saving,
  message,
  error,
  onChange,
  onSave,
}: ScheduleCardProps) {
  const isOpenNow = scheduleStatus?.isOpen ?? true;
  const summaryText = !form.enabled
    ? "Ordering is open all week."
    : form.override === "FORCE_OPEN"
      ? "Manually forced open by handler."
      : form.override === "FORCE_CLOSED"
        ? `Manually paused. Regular hours: ${getDayShort(form.startDay)}, ${formatTime12h(form.startTime)} – ${getDayShort(form.endDay)}, ${formatTime12h(form.endTime)}.`
        : `Weekly window: ${getDayShort(form.startDay)}, ${formatTime12h(form.startTime)} – ${getDayShort(form.endDay)}, ${formatTime12h(form.endTime)}.`;

  const fieldsDisabled = !form.enabled || form.override !== "AUTO";

  return (
    <div className="schedule-card">
      <div className="schedule-card-head">
        <div className="schedule-title-wrap">
          <CalendarClock size={18} />
          <div>
            <h2>Weekly Shopping Window</h2>
            <p>{summaryText}</p>
          </div>
        </div>

        <span className={`schedule-status-pill ${isOpenNow ? "open" : "closed"}`}>
          {isOpenNow ? "OPEN NOW" : "CLOSED NOW"}
        </span>
      </div>

      <form
        className="schedule-form"
        onSubmit={(e) => {
          e.preventDefault();
          onSave();
        }}
      >
        <div className="schedule-row-top">
          <label className="schedule-toggle">
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(e) => onChange({ enabled: e.target.checked })}
            />
            <span>Enable weekly schedule restriction</span>
          </label>

          <div className="schedule-override-group">
            {OVERRIDE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`schedule-override-btn ${form.override === opt.value ? "active" : ""}`}
                onClick={() => onChange({ override: opt.value })}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="schedule-grid">
          <label className="schedule-field">
            <span>Open Day</span>
            <select
              value={form.startDay}
              onChange={(e) =>
                onChange({ startDay: Number(e.target.value) as WeekDay })
              }
              disabled={fieldsDisabled}
            >
              {WEEK_DAYS.map((d) => (
                <option key={d.value} value={d.value}>{d.label}</option>
              ))}
            </select>
          </label>

          <div className="schedule-field">
            <span>Open Time ({formatTime12h(form.startTime)})</span>
            <Time12Picker
              value={form.startTime}
              disabled={fieldsDisabled}
              onChange={(next) => onChange({ startTime: next })}
            />
          </div>

          <label className="schedule-field">
            <span>Close Day</span>
            <select
              value={form.endDay}
              onChange={(e) =>
                onChange({ endDay: Number(e.target.value) as WeekDay })
              }
              disabled={fieldsDisabled}
            >
              {WEEK_DAYS.map((d) => (
                <option key={d.value} value={d.value}>{d.label}</option>
              ))}
            </select>
          </label>

          <div className="schedule-field">
            <span>Close Time ({formatTime12h(form.endTime)})</span>
            <Time12Picker
              value={form.endTime}
              disabled={fieldsDisabled}
              onChange={(next) => onChange({ endTime: next })}
            />
          </div>
        </div>

        {error && <div className="handler-error">{error}</div>}
        {message && (
          <div className="schedule-success">
            <CheckCircle2 size={15} /> {message}
          </div>
        )}

        <div className="schedule-actions">
          <button
            type="submit"
            className="schedule-save-btn"
            disabled={saving || loading}
          >
            <Save size={15} />
            {saving ? "Saving..." : "Save Schedule"}
          </button>
        </div>
      </form>
    </div>
  );
}