import { todayInVietnam } from "@/services/citationTimeline";
import "./legal-citation.css";

export function LookupDate({
  value,
  onChange,
  disabled,
}: {
  value?: string;
  onChange: (date?: string) => void;
  disabled?: boolean;
}) {
  const today = todayInVietnam();
  return (
    <label className="legal-lookup-date">
      <span>Ngày tra cứu</span>
      <input
        type="date"
        value={value ?? today}
        max={today}
        disabled={disabled}
        onChange={({ currentTarget }) => {
          if (currentTarget.validity.valid)
            onChange(
              currentTarget.value && currentTarget.value !== today
                ? currentTarget.value
                : undefined,
            );
        }}
      />
    </label>
  );
}
