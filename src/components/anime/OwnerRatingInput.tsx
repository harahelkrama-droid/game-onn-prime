import { useEffect, useId, useState } from 'react'
import { Check } from 'lucide-react'
import { cn } from '../../lib/cn'
import { Button } from '../ui/Button'

/** Converte o texto digitado em nota (ou null). Aceita vírgula: "9,5" → 9.5 */
export function parseOwnerRating(text: string): number | null | undefined {
  const trimmed = text.trim()
  if (!trimmed) return null
  const value = Number(trimmed.replace(',', '.'))
  if (!Number.isFinite(value) || value < 0 || value > 10) return undefined
  return Math.round(value * 10) / 10
}

interface OwnerRatingFieldProps {
  value: string
  onChange: (value: string) => void
  id?: string
  label?: string
  className?: string
}

/** Campo numérico para a "Minha nota" (0 a 10, uma casa decimal). */
export function OwnerRatingField({
  value,
  onChange,
  id,
  label = 'Minha nota (0 a 10)',
  className,
}: OwnerRatingFieldProps) {
  const invalid = parseOwnerRating(value) === undefined

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-zinc-400">
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        placeholder="Ex.: 9,5"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={invalid}
        className={cn(
          'h-10 w-full rounded-xl bg-night-900 px-3 text-sm text-zinc-100 ring-1 transition outline-none placeholder:text-zinc-600 focus:ring-2',
          invalid ? 'ring-rose-400/60 focus:ring-rose-400' : 'ring-white/12 focus:ring-gold-400',
        )}
      />
      {invalid ? (
        <p className="mt-1 text-xs text-rose-300">Digite um número entre 0 e 10.</p>
      ) : null}
    </div>
  )
}

interface OwnerRatingEditorProps {
  value: number | null
  onSave: (score: number | null) => Promise<void>
  label?: string
  className?: string
}

/** Campo + botão de salvar para editar a nota do dono na lista. */
export function OwnerRatingEditor({ value, onSave, label, className }: OwnerRatingEditorProps) {
  const fieldId = useId()
  const [draft, setDraft] = useState(value === null ? '' : String(value))
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setDraft(value === null ? '' : String(value))
  }, [value])

  const parsed = parseOwnerRating(draft)
  const invalid = parsed === undefined
  const changed = !invalid && parsed !== value

  const handleSave = async () => {
    if (invalid || parsed === undefined) return
    setSaving(true)
    try {
      await onSave(parsed)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={cn('flex items-end gap-2', className)}>
      <OwnerRatingField
        id={fieldId}
        label={label}
        value={draft}
        onChange={setDraft}
        className="w-28"
      />
      <Button
        size="md"
        variant="gold"
        onClick={() => void handleSave()}
        loading={saving}
        disabled={!changed}
        leftIcon={<Check className="size-4" aria-hidden="true" />}
      >
        Salvar
      </Button>
    </div>
  )
}
