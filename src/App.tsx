import { useEffect } from 'react'
import { LoginScreen } from './components/LoginScreen'
import { Shell } from './components/Shell'
import { useApp } from './state/context'

export default function App() {
  const { ready, signedIn } = useApp()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [signedIn])

  if (!ready) {
    return <div className="app-boot">Opening SiS…</div>
  }

  return signedIn ? <Shell /> : <LoginScreen />
}
