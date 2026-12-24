import { useEffect, useState } from 'react'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

declare global {
  interface Window {
    __sisInstallPrompt?: BeforeInstallPromptEvent | null
  }
}

function isStandalone() {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(display-mode: standalone)').matches || Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
}

export function captureInstallPrompt() {
  if (typeof window === 'undefined') return
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    window.__sisInstallPrompt = event as BeforeInstallPromptEvent
    window.dispatchEvent(new Event('sis-install-ready'))
  })
  window.addEventListener('appinstalled', () => {
    window.__sisInstallPrompt = null
    window.dispatchEvent(new Event('sis-install-ready'))
  })
}

export function usePwaInstall() {
  const [canInstall, setCanInstall] = useState(() => Boolean(typeof window !== 'undefined' && window.__sisInstallPrompt))
  const [installed, setInstalled] = useState(() => isStandalone())

  useEffect(() => {
    const sync = () => {
      setInstalled(isStandalone())
      setCanInstall(Boolean(window.__sisInstallPrompt) && !isStandalone())
    }
    window.addEventListener('sis-install-ready', sync)
    window.addEventListener('appinstalled', sync)
    const media = window.matchMedia('(display-mode: standalone)')
    media.addEventListener('change', sync)
    sync()
    return () => {
      window.removeEventListener('sis-install-ready', sync)
      window.removeEventListener('appinstalled', sync)
      media.removeEventListener('change', sync)
    }
  }, [])

  async function install() {
    const promptEvent = window.__sisInstallPrompt
    if (!promptEvent) return
    await promptEvent.prompt()
    const choice = await promptEvent.userChoice
    window.__sisInstallPrompt = null
    setCanInstall(false)
    if (choice.outcome === 'accepted') setInstalled(true)
  }

  return { canInstall, installed, install }
}
