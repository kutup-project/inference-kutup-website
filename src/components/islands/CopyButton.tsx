import { useRef, useState } from 'react'

interface Props {
  text: string
  label?: string
  copiedLabel?: string
}

export default function CopyButton({
  text,
  label = 'Copy',
  copiedLabel = '✓ Copied',
}: Props) {
  const [copied, setCopied] = useState(false)
  const btnRef = useRef<HTMLButtonElement>(null)

  async function copy() {
    try {
      const liveText =
        btnRef.current?.closest('[data-code-block]')?.querySelector('code')?.textContent ?? text
      await navigator.clipboard.writeText(liveText)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard API can be unavailable (insecure context); fail silently.
    }
  }

  return (
    <button
      ref={btnRef}
      type="button"
      onClick={copy}
      aria-label={copied ? copiedLabel : label}
      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-2 px-2.5 py-1 text-xs font-medium text-muted transition-colors hover:border-ice/60 hover:text-ice"
    >
      {copied ? copiedLabel : label}
    </button>
  )
}
