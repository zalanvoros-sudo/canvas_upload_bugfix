import { Pill, Spinner, Text } from '@instructure/ui/v11_7'
import { useSurfaceTokens } from './appTheme'
import { COPY } from './securityState'
import type { ScanState } from './securityState'

// The one shared piece of the file security states. It only draws the state; each pattern decides
// where it goes and what else becomes non-interactive.
//   Checking         spinner and text
//   Blocked          error pill
//   Unable to verify warning pill
//   Available        nothing (the normal file UI is enough: no "Safe" badge, no success message)
// It is a live region, so a change of state is announced to screen readers. Color never carries
// the meaning alone: every state has a text label.

export default function SecurityFileStatus({ state }: { state: ScanState }) {
  const t = useSurfaceTokens()
  return (
    <span role="status" style={{ display: 'inline-flex', alignItems: 'center' }}>
      {state === 'checking' && (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: t.space.sm }}>
          <Spinner renderTitle="Checking file" size="x-small" />
          <Text size="small">{COPY.checking.label}</Text>
        </span>
      )}
      {state === 'blocked' && <Pill color="error">{COPY.blocked.label}</Pill>}
      {state === 'unableToVerify' && <Pill color="warning">{COPY.unableToVerify.label}</Pill>}
    </span>
  )
}
