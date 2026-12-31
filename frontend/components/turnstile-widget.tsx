'use client'

import { useEffect, useRef, useState } from 'react'

interface TurnstileRenderOptions {
  sitekey: string
  theme?: 'light' | 'dark' | 'auto'
  /** 'interaction-only': stays hidden unless Cloudflare needs the visitor to click. */
  appearance?: 'always' | 'execute' | 'interaction-only'
  callback?: (token: string) => void
  'error-callback'?: () => void
  'expired-callback'?: () => void
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string
  remove: (widgetId: string) => void
  reset: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

interface TurnstileWidgetProps {
  siteKey: string
  onVerify: (token: string) => void
  onError?: (reason?: string) => void
  onExpire?: () => void
  theme?: 'light' | 'dark' | 'auto'
  /** Run in the background with no visible box (shown only if a challenge needs a click). */
  invisible?: boolean
}

const TURNSTILE_SCRIPT_ID = 'cf-turnstile-script'
const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

export function TurnstileWidget({
  siteKey,
  onVerify,
  onError,
  onExpire,
  theme = 'auto',
  invisible = false,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const widgetIdRef = useRef<string | null>(null)
  const onVerifyRef = useRef(onVerify)
  const onErrorRef = useRef(onError)
  const onExpireRef = useRef(onExpire)
  const [isReady, setIsReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  // Cloudflare's script and challenge iframe (~250 KB) load only when the form is
  // about to be seen, not with the page: forms sit below the fold on trek pages.
  const [nearViewport, setNearViewport] = useState(false)

  useEffect(() => {
    const element = containerRef.current
    if (!element || nearViewport) return
    if (typeof IntersectionObserver === 'undefined') {
      setNearViewport(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNearViewport(true)
          observer.disconnect()
        }
      },
      { rootMargin: '600px 0px' }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [nearViewport])

  useEffect(() => {
    onVerifyRef.current = onVerify
    onErrorRef.current = onError
    onExpireRef.current = onExpire
  }, [onError, onExpire, onVerify])

  useEffect(() => {
    if (!nearViewport) return
    setLoadError(null)

    if (window.turnstile) {
      setIsReady(true)
      return
    }

    const existingScript = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null
    if (existingScript) {
      if (window.turnstile) {
        setIsReady(true)
      } else {
        const onLoad = () => setIsReady(true)
        const onScriptError = () => {
          setLoadError('Unable to load captcha script. Check network or ad blocker settings.')
          onErrorRef.current?.('script-load-failed')
        }
        existingScript.addEventListener('load', onLoad, { once: true })
        existingScript.addEventListener('error', onScriptError, { once: true })
        return () => {
          existingScript.removeEventListener('load', onLoad)
          existingScript.removeEventListener('error', onScriptError)
        }
      }
      return
    }

    const script = document.createElement('script')
    script.id = TURNSTILE_SCRIPT_ID
    script.src = TURNSTILE_SCRIPT_SRC
    script.async = true
    script.defer = true
    script.onload = () => setIsReady(true)
    script.onerror = () => {
      setLoadError('Unable to load captcha script. Check network or ad blocker settings.')
      onErrorRef.current?.('script-load-failed')
    }
    document.head.appendChild(script)

    return () => {
      script.onload = null
      script.onerror = null
    }
  }, [nearViewport])

  useEffect(() => {
    if (!isReady || !containerRef.current || !window.turnstile) return

    setLoadError(null)

    try {
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme,
        ...(invisible ? { appearance: 'interaction-only' as const } : {}),
        callback: (token) => onVerifyRef.current(token),
        'error-callback': () => {
          setLoadError('Captcha verification failed. Confirm your site key domain settings in Cloudflare.')
          onErrorRef.current?.('verification-error')
        },
        'expired-callback': () => {
          onExpireRef.current?.()
          // Tokens last 5 minutes; fetch a fresh one so a slow visitor can still send.
          if (widgetIdRef.current) window.turnstile?.reset(widgetIdRef.current)
        },
      })
    } catch {
      setLoadError('Captcha failed to initialize. Verify your Turnstile site key and allowed domains.')
      onErrorRef.current?.('render-failed')
    }

    return () => {
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current)
      }
      widgetIdRef.current = null
    }
  }, [isReady, siteKey, theme, invisible])

  return (
    <div className="space-y-2">
      <div ref={containerRef} className={invisible ? '' : 'min-h-[65px]'} />
      {loadError ? <p className="text-xs text-destructive">{loadError}</p> : null}
    </div>
  )
}
