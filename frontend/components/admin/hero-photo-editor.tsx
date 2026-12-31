'use client'

import { useEffect, useId, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { AlertTriangle, CheckCircle2, ExternalLink, ImageOff, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { HERO_FRAME_RATIO } from '@/lib/home'
import { checkHeroPhoto } from '@/lib/image-guidance'
import { cn } from '@/lib/utils'

export type HeroView = 'computer' | 'phone'
export type Focus = { x: number; y: number }

/** Two-option switch (Computer / Phone). */
export function ViewSwitch({ value, onChange, label }: { value: HeroView; onChange: (value: HeroView) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg bg-muted p-[3px]">
      {(['computer', 'phone'] as const).map((view) => (
        <button
          key={view}
          type="button"
          aria-pressed={value === view}
          onClick={() => onChange(view)}
          className={cn(
            'h-7 rounded-md px-3 text-[13px] text-muted-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === view && 'bg-background font-medium text-foreground shadow-sm'
          )}
        >
          {view === 'computer' ? 'Computer' : 'Phone'}
        </button>
      ))}
    </div>
  )
}

/**
 * The part of the photo a frame of `frameRatio` shows with object-fit: cover and the
 * focus point as object-position, as fractions of the photo (left, top, width, height).
 */
export function cropBox(photoRatio: number, frameRatio: number, focus: Focus) {
  if (photoRatio > frameRatio) {
    const width = frameRatio / photoRatio
    return { left: (1 - width) * (focus.x / 100), top: 0, width, height: 1 }
  }
  const height = photoRatio / frameRatio
  return { left: 0, top: (1 - height) * (focus.y / 100), width: 1, height }
}

const clamp = (value: number) => Math.min(100, Math.max(0, Math.round(value)))

/** Hero photo: URL, a click-to-set focus point with the computer and phone crops drawn on it, and a size check. */
export function HeroPhotoEditor({
  url,
  onUrlChange,
  focus,
  onFocusChange,
  defaultUrl,
}: {
  url: string
  onUrlChange: (value: string) => void
  focus: Focus
  onFocusChange: (focus: Focus) => void
  /** Shown when `url` is empty. */
  defaultUrl: string
}) {
  const src = url.trim() || defaultUrl
  const [natural, setNatural] = useState<{ width: number; height: number } | null>(null)
  const [broken, setBroken] = useState(false)
  const [show, setShow] = useState<HeroView>('computer')
  const urlId = useId()

  useEffect(() => {
    setNatural(null)
    setBroken(false)
  }, [src])

  const check = natural ? checkHeroPhoto(natural.width, natural.height) : null
  const box = natural ? cropBox(natural.width / natural.height, HERO_FRAME_RATIO[show], focus) : null

  const pick = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    onFocusChange({ x: clamp(((event.clientX - rect.left) / rect.width) * 100), y: clamp(((event.clientY - rect.top) / rect.height) * 100) })
  }
  const nudge = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 10 : 1
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    const move = moves[event.key]
    if (!move) return
    event.preventDefault()
    onFocusChange({ x: clamp(focus.x + move[0]), y: clamp(focus.y + move[1]) })
  }

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor={urlId} className="block text-sm font-medium text-foreground">
          Hero photo
        </label>
        <div className="flex gap-2">
          <Input id={urlId} aria-describedby={`${urlId}-hint`} type="url" inputMode="url" className="h-10" placeholder={defaultUrl} value={url} onChange={(event) => onUrlChange(event.target.value)} />
          <Button type="button" variant="outline" size="icon" className="h-10 w-10 shrink-0" asChild>
            <a href={src} target="_blank" rel="noopener noreferrer" aria-label="Open photo in new tab">
              <ExternalLink className="h-4 w-4" />
            </a>
          </Button>
          {url ? (
            <Button type="button" variant="outline" size="icon" className="h-10 w-10 shrink-0" onClick={() => onUrlChange('')} aria-label="Use the default photo">
              <X className="h-4 w-4" />
            </Button>
          ) : null}
        </div>
        <p id={`${urlId}-hint`} className="text-xs leading-relaxed text-muted-foreground">
          At least 1600 × 1200 px, landscape. Leave empty to use Gele at Everest Base Camp, 2016.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_220px]">
        <div className="min-w-0">
          {broken ? (
            <div className="flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-lg border border-border bg-muted/40 text-sm text-muted-foreground">
              <ImageOff className="h-5 w-5" aria-hidden="true" />
              The photo could not be loaded. Check the address.
            </div>
          ) : (
            <div
              role="slider"
              tabIndex={0}
              aria-label="Focus point. Click the photo, or use the arrow keys (Shift for bigger steps)."
              aria-valuetext={`${focus.x}% across, ${focus.y}% down`}
              aria-valuenow={focus.x}
              aria-valuemin={0}
              aria-valuemax={100}
              onClick={pick}
              onKeyDown={nudge}
              data-testid="focus-picker"
              className="relative mx-auto w-fit max-w-full cursor-crosshair overflow-hidden rounded-lg bg-[#282c62] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt=""
                draggable={false}
                onError={() => setBroken(true)}
                onLoad={(event) => {
                  const { naturalWidth: width, naturalHeight: height } = event.currentTarget
                  setNatural(width && height ? { width, height } : null)
                }}
                className="block max-h-[420px] w-auto max-w-full select-none"
              />
              {box ? (
                <div
                  aria-hidden="true"
                  data-testid="crop-frame"
                  className="pointer-events-none absolute border-2 border-white/90 shadow-[0_0_0_999px_rgba(26,29,66,0.45)] transition-[left,top] duration-200 motion-reduce:transition-none"
                  style={{ left: `${box.left * 100}%`, top: `${box.top * 100}%`, width: `${box.width * 100}%`, height: `${box.height * 100}%` }}
                >
                  <span className="absolute left-1.5 top-1.5 rounded bg-[#1a1d42]/80 px-1.5 py-px font-mono text-[11px] text-white">
                    {show === 'computer' ? 'Computer' : 'Phone 4:3'}
                  </span>
                </div>
              ) : null}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -ml-[11px] -mt-[11px] h-[22px] w-[22px] rounded-full border-2 border-white bg-[#d43f0d]/85 shadow-[0_1px_4px_rgba(0,0,0,0.35)]"
                style={{ left: `${focus.x}%`, top: `${focus.y}%` }}
              />
            </div>
          )}
        </div>

        <div className="grid content-start gap-3">
          <p className="text-sm font-medium text-foreground">Focus point</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Click the face or the main subject. The frame shows the part each screen keeps.
          </p>
          <ViewSwitch value={show} onChange={setShow} label="Show crop for" />
          <div className="grid grid-cols-2 gap-2">
            {(['x', 'y'] as const).map((axis) => (
              <label key={axis} className="grid gap-1 text-xs text-muted-foreground">
                {axis === 'x' ? 'Across %' : 'Down %'}
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  className="h-9 font-mono"
                  value={focus[axis]}
                  onChange={(event) => {
                    const value = Number(event.target.value)
                    if (event.target.value !== '' && Number.isFinite(value)) onFocusChange({ ...focus, [axis]: clamp(value) })
                  }}
                />
              </label>
            ))}
          </div>
          {check ? (
            <div
              role="status"
              data-testid="size-check"
              className={cn(
                'grid gap-1 rounded-lg px-3 py-2.5 text-[13px] leading-[18px]',
                check.good ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-[#fdeee7] text-[#b8380a] dark:bg-orange-950/40 dark:text-orange-300'
              )}
            >
              <span className="flex items-center gap-1.5 font-medium">
                {check.good ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                {check.title}
              </span>
              {check.message}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
