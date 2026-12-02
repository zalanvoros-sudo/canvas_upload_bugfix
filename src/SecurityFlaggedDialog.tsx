import { Button, CloseButton, Heading, Modal, Text } from '@instructure/ui/v11_7'
import SecurityFileStatus from './SecurityFileStatus'
import { useSurfaceTokens } from './appTheme'
import type { ScanState } from './securityState'

// Shared by Assignment submission, Inbox and RCE: the parent action was started while some files are
// ALREADY Blocked or Unable to verify. The dialog names them. The user continues without these files
// (nothing is dropped without this confirmation) or goes back. Checking files are not listed: they stay.
export default function SecurityFlaggedDialog({
  open,
  title,
  intro,
  files,
  confirmLabel,
  backLabel,
  onConfirm,
  onBack,
}: {
  open: boolean
  title: string
  intro: string
  files: { id: string; name: string; state: ScanState }[]
  confirmLabel: string
  backLabel: string
  onConfirm: () => void
  onBack: () => void
}) {
  const t = useSurfaceTokens()
  return (
    <Modal open={open} onDismiss={onBack} label={title} size="small" shouldCloseOnDocumentClick={false}>
      <Modal.Header>
        <CloseButton placement="end" offset="small" onClick={onBack} screenReaderLabel="Close" />
        <Heading>{title}</Heading>
      </Modal.Header>
      <Modal.Body>
        <div style={{ display: 'flex', flexDirection: 'column', gap: t.space.lg }}>
          <Text as="p">{intro}</Text>
          <ul
            aria-label="Files that can’t be used"
            style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: t.space.sm }}
          >
            {files.map((f) => (
              <li key={f.id} style={{ display: 'flex', alignItems: 'center', gap: t.space.sm, flexWrap: 'wrap' }}>
                <Text weight="bold">{f.name}</Text>
                <SecurityFileStatus state={f.state} />
              </li>
            ))}
          </ul>
        </div>
      </Modal.Body>
      <Modal.Footer>
        <div style={{ display: 'flex', gap: t.gapButtons }}>
          <Button onClick={onBack}>{backLabel}</Button>
          <Button color="primary" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </Modal.Footer>
    </Modal>
  )
}
