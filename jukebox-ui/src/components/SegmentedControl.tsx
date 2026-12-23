import './SegmentedControl.css'

export interface SegmentOption<T extends string> {
    value: T
    label: string
}

interface SegmentedControlProps<T extends string> {
    label: string
    options: SegmentOption<T>[]
    value: T
    onChange: (value: T) => void
}

export const SegmentedControl = <T extends string>({ label, options, value, onChange }: SegmentedControlProps<T>) =>
    <div className="segmentedControl" role="group" aria-label={label}>
        {options.map(option =>
            <button
                key={option.value}
                type="button"
                aria-pressed={option.value === value}
                onClick={() => onChange(option.value)}
            >
                {option.label}
            </button>
        )}
    </div>
