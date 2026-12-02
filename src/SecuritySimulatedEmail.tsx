import { Link, Text } from '@instructure/ui/v11_7'
import { useSurfaceTokens } from './appTheme'
import { EMAIL_TO, OPEN_NOTES, emailBody, isProblem } from './securityState'
import type { ScanState } from './securityState'

// Simulated email to the uploader after a final failure (Blocked, Unable to verify). Prototype only: no
// email is sent. The link goes to the Canvas view the email is about (`destination`). The status also
// stays visible on the screen itself. Shown with the review notes.
export default function SecuritySimulatedEmail({
  show,
  state,
  fileName,
  subject,
  destination,
}: {
  show: boolean
  state: ScanState
  fileName: string
  subject: string
  destination: string
}) {
  const t = useSurfaceTokens()
  if (!show || !isProblem(state)) return null
  return (
    <div
      role="note"
      aria-label="Simulated email to the uploader"
      style={{
        border: `${t.borderWidth} dashed ${t.strokeBase}`,
        borderRadius: t.radiusMd,
        padding: t.paddingCardMd,
        background: t.containerColor,
        display: 'flex',
        flexDirection: 'column',
        gap: t.space.xs,
      }}
    >
      <Text size="small" weight="bold">
        Simulated email to the uploader (prototype only)
      </Text>
      <Text size="small">To: {EMAIL_TO}</Text>
      <Text size="small">Subject: {subject}</Text>
      <Text size="small">{emailBody(state, fileName)}</Text>
      <Text size="small">
        <Link href="#" onClick={(e) => e.preventDefault()}>
          {destination}
        </Link>
      </Text>
      <Text size="x-small" color="secondary">
        {OPEN_NOTES.email}
      </Text>
    </div>
  )
}
