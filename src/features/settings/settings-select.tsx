import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "#/components/ui/select";
import { useId } from "react";

export function SettingsSelect<TValue extends string>({
  label,
  value,
  items,
  disabled,
  onChange,
}: {
  label: string;
  value: TValue;
  items: {
    value: TValue;
    label: string;
    disabled?: boolean;
    detail?: string;
  }[];
  disabled?: boolean;
  onChange: (value: TValue) => void;
}) {
  const id = useId();

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <Select
        items={items}
        value={value}
        disabled={disabled}
        onValueChange={(next) => {
          if (next !== null) onChange(next);
        }}
      >
        <SelectTrigger
          id={id}
          className="w-44 hover:bg-input/75 data-popup-open:bg-input/75"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          <SelectGroup>
            {items.map((item) => (
              <SelectItem
                key={item.value}
                value={item.value}
                disabled={item.disabled}
              >
                {item.label}
                {item.detail && (
                  <span className="text-xs text-muted-foreground">
                    {item.detail}
                  </span>
                )}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}
