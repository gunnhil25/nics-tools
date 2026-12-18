export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface IOSSegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function IOSSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className = '',
}: IOSSegmentedControlProps<T>) {
  return (
    <div
      className={`inline-flex rounded-[10px] bg-ios-fill p-[3px] select-none ${className}`}
      role="tablist"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`relative rounded-[8px] px-3 py-1.5 text-[13px] font-medium transition-all duration-200 ease-ios-spring ${
              active
                ? 'bg-ios-surface text-ios-label shadow-ios-sm'
                : 'text-ios-secondary hover:text-ios-label'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
