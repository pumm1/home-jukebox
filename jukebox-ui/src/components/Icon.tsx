import check from '../assets/check.svg'
import copied from '../assets/copied.svg'
import copy from '../assets/copy.svg'
import loop from '../assets/loop.svg'
import mute from '../assets/mute.svg'
import muted from '../assets/muted.svg'
import pause from '../assets/pause.svg'
import play from '../assets/play.svg'
import queueAdd from '../assets/queue_add.svg'
import remove from '../assets/remove.svg'
import search from '../assets/search.svg'
import shuffle from '../assets/shuffle.svg'
import skip from '../assets/skip.svg'

import './Icon.css'

const icons = { check, copied, copy, loop, mute, muted, pause, play, queueAdd, remove, search, shuffle, skip }

export type IconName = keyof typeof icons

interface IconProps {
    name: IconName
}

// Drawn as a mask so the icon takes the surrounding text colour
export const Icon = ({ name }: IconProps) => {
    const maskImage = `url("${icons[name]}")`

    return <span className="icon" aria-hidden style={{ maskImage, WebkitMaskImage: maskImage }} />
}
