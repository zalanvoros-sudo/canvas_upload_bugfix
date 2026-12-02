import { useEffect, useRef, useState } from 'react'
import { InstUISettingsProvider } from '@instructure/ui/v11_7'
import SecurityPrototype from './SecurityPrototype'
import SecurityReviewControls from './SecurityReviewControls'
import ThemeSwitcher from './ThemeSwitcher'
import { AppThemeContext, THEMES } from './appTheme'
import type { ThemeKey } from './appTheme'
import { INITIAL_PROTOTYPE_STATE, withRemoved } from './securityState'
import type { PrototypeActions, PrototypeState } from './securityState'

// File security prototype (SEC-23463). The page, wrapper and theme switcher are the template's.
// The review controls (pattern, screen, file state) sit inside the Theme box. Local state, no router.
// Legacy is the default because the Figma screenshots are Legacy Canvas.
export default function App() {
  const [themeKey, setThemeKey] = useState<ThemeKey>('legacy')
  const [proto, setProto] = useState<PrototypeState>(INITIAL_PROTOTYPE_STATE)
  // Bumped by "Reset prototype": remounts the screens so their own small local state is cleared too.
  const [resetCount, setResetCount] = useState(0)
  const update = (patch: Partial<PrototypeState>) => setProto((p) => ({ ...p, ...patch }))

  // Sample upload: progress runs, then the file is Checking. The reviewer picks the result in the review panel.
  const timer = useRef<number>(undefined)
  useEffect(() => () => window.clearInterval(timer.current), [])
  const simulateUpload = () => {
    window.clearInterval(timer.current)
    setProto((p) => ({
      ...p,
      stage: 'before',
      uploadPhase: 'uploading',
      uploadProgress: 0,
      scanState: 'checking',
      removedIds: p.removedIds.filter((id) => id !== 'review'),
    }))
    let progress = 0
    timer.current = window.setInterval(() => {
      progress += 10
      if (progress >= 100) {
        window.clearInterval(timer.current)
        update({ uploadPhase: 'uploaded', uploadProgress: 100, scanState: 'checking' })
      } else {
        update({ uploadProgress: progress })
      }
    }, 250)
  }
  const actions: PrototypeActions = {
    simulateUpload,
    removeFile: (id) => {
      // Cancelling a running upload also stops it.
      if (id === 'review') window.clearInterval(timer.current)
      setProto((p) =>
        id === 'review' && p.uploadPhase === 'uploading'
          ? { ...p, uploadPhase: 'empty', scanState: 'checking' }
          : withRemoved(p, [id]),
      )
    },
    submit: (excludeIds = []) => setProto((p) => ({ ...withRemoved(p, excludeIds), stage: 'after' })),
    newAttempt: () => update({ stage: 'before', uploadPhase: 'empty', scanState: 'checking', removedIds: [] }),
    compose: () => update({ inboxScreen: 'compose', uploadPhase: 'empty', scanState: 'checking', removedIds: [] }),
    cancelCompose: () => update({ inboxScreen: 'inbox' }),
    send: (excludeIds = []) => setProto((p) => ({ ...withRemoved(p, excludeIds), inboxScreen: 'sent' })),
    rceEdit: () => update({ rceScreen: 'edit' }),
    rceSave: (publish, excludeIds = []) =>
      setProto((p) => ({ ...withRemoved(p, excludeIds), rceScreen: 'published', rcePublished: publish })),
    rceCancel: () => update({ rceScreen: 'published' }),
  }
  const reset = () => {
    window.clearInterval(timer.current)
    setProto((p) => ({ ...INITIAL_PROTOTYPE_STATE, pattern: p.pattern }))
    setResetCount((n) => n + 1)
  }

  return (
    <AppThemeContext.Provider value={themeKey}>
      <InstUISettingsProvider theme={THEMES[themeKey]}>
        <SecurityPrototype key={resetCount} proto={proto} actions={actions} />
        <ThemeSwitcher themeKey={themeKey} onChange={setThemeKey}>
          <SecurityReviewControls state={proto} onChange={update} onSimulateUpload={simulateUpload} onReset={reset} />
        </ThemeSwitcher>
      </InstUISettingsProvider>
    </AppThemeContext.Provider>
  )
}
