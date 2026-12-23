import type { ButtonHTMLAttributes } from 'react'
import { Icon, type IconName } from './Icon'

import './Button.css'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement>

export const Button = (props: ButtonProps) =>
    <button type="button" className="button" {...props} />

export const LinkButton = (props: ButtonProps) =>
    <button type="button" className="linkButton" {...props} />

interface IconButtonProps extends Omit<ButtonProps, 'children'> {
    icon: IconName
    label: string
    size?: 'medium' | 'large'
}

export const IconButton = ({ icon, label, size = 'medium', ...props }: IconButtonProps) =>
    <button type="button" className={`iconButton ${size}`} aria-label={label} title={label} {...props}>
        <Icon name={icon} />
    </button>
