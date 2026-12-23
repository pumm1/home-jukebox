import { useState } from 'react'
import { Button } from './Button'
import { TextInput } from './TextInput'

import './SaveIdField.css'

interface SaveIdFieldProps {
    label: string
    savedId?: string | null
    onSave: (id: string) => Promise<void>
}

export const SaveIdField = ({ label, savedId, onSave }: SaveIdFieldProps) => {
    const [draft, setDraft] = useState('')
    const [isSaving, setIsSaving] = useState(false)
    const [failed, setFailed] = useState(false)

    const id = draft.trim()
    const isLocked = !!savedId || isSaving

    const save = async () => {
        setIsSaving(true)
        setFailed(false)
        try {
            await onSave(id)
        } catch (error) {
            console.error(`Saving ${label} failed`, error)
            setFailed(true)
        } finally {
            setIsSaving(false)
        }
    }

    return (
        <div>
            <div className="saveIdField">
                <TextInput label={label} value={savedId || draft} disabled={isLocked} onChange={setDraft} />
                {!savedId && <Button disabled={isLocked || !id} onClick={save}>{isSaving ? 'Saving…' : 'Save'}</Button>}
            </div>
            {failed && <p className="saveIdError" role="alert">Couldn't save this ID.</p>}
        </div>
    )
}
