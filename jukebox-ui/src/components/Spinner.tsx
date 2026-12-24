import './Spinner.css'

interface SpinnerProps {
    label: string
}

export const Spinner = ({ label }: SpinnerProps) =>
    <div className="spinner" role="status" aria-label={label} />
