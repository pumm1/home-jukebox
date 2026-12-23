import type { InputHTMLAttributes } from 'react'

import './TextInput.css'

interface TextInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
    label: string
    onChange: (value: string) => void
}

export const TextInput = ({ label, onChange, ...props }: TextInputProps) =>
    <input
        type="text"
        className="textInput"
        aria-label={label}
        placeholder={label}
        onChange={e => onChange(e.target.value)}
        {...props}
    />
