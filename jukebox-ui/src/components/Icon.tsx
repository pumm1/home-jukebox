import copied from '../assets/copied.svg'
import copy from '../assets/copy.svg'
import mute from '../assets/mute.svg'
import muted from '../assets/muted.svg'
import pause from '../assets/pause.svg'
import play from '../assets/play.svg'
import search from '../assets/search.svg'

import './Icon.css'

const icons = { copied, copy, mute, muted, pause, play, search }

export type IconName = keyof typeof icons

interface IconProps {
    name: IconName
}

// Drawn as a mask so the icon takes the surrounding text colour
export const Icon = ({ name }: IconProps) => {
    const maskImage = `url("${icons[name]}")`

    return <span className="icon" aria-hidden style={{ maskImage, WebkitMaskImage: maskImage }} />
}
