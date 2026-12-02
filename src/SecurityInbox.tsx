import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  Avatar,
  Button,
  CloseButton,
  Heading,
  IconButton,
  IconEditLine,
  IconPaperclipLine,
  IconTrashLine,
  Link,
  Modal,
  ProgressBar,
  Text,
  TextArea,
  TextInput,
  Tooltip,
} from '@instructure/ui/v11_7'
import DesktopWrapper from './DesktopWrapper'
import SecurityFileIcon from './SecurityFileIcon'
import SecurityFileStatus from './SecurityFileStatus'
import SecurityFlaggedDialog from './SecurityFlaggedDialog'
import SecurityReviewNote from './SecurityReviewNote'
import SecuritySimulatedEmail from './SecuritySimulatedEmail'
import { usePanelBackground } from './securityTokens'
import { FILE_UNDER_REVIEW, INBOX_COPY, OPEN_NOTES, OTHER_FILES, isInteractive, isProblem, securityHelp, stateOf } from './securityState'
import type { PrototypeActions, PrototypeState, SampleFile, ScanState } from './securityState'
import { useAppThemeKey, useSurfaceTokens } from './appTheme'

// Pattern 2, Attachment. Surface: Inbox (Figma board "Inbox": the Compose Message dialog and the conversation).
//
// The message is the parent workflow. The attachment has the same shared security state as every other
// pattern (Checking, Available, Blocked, Unable to verify). Nothing new is invented for Inbox.
// - Compose: attachments are tiles (file icon above the name). The upload runs first (existing behavior),
//   then the tile is Checking. While Checking the tile stays visible and the status says so.
// - Send: DECIDED. Checking never holds Send. If an attachment is ALREADY Blocked or Unable to verify,
//   Send stays active. Clicking it opens a dialog naming those files: "Send without these attachments"
//   (the sender's explicit confirmation) or back to the draft, where they can remove or replace the file.
//   The other attachments stay attached.
// - Sent message: attachments are a list of paperclip links, as in the Figma conversation. Only an
//   Available file is a link. Checking, Blocked and Unable to verify are plain text with the status.
// - The same message can be looked at as the sender or as a recipient. The state is the same, the
//   explanation is not (a recipient has no recovery action). What the recipient is told is OPEN.

const THREAD_SUBJECT = 'Lab report 2 question'

// Attachments of the message being written or sent. Synthetic. A file removed or left out is not listed.
function attachmentsFor(proto: PrototypeState): { file: SampleFile; uploading: boolean; state: ScanState; review: boolean }[] {
  const sent = proto.inboxScreen === 'sent'
  if (!sent && proto.uploadPhase === 'empty') return []
  return [
    ...OTHER_FILES.map((file) => ({ file, uploading: false, state: stateOf(proto, file.id), review: false })),
    { file: FILE_UNDER_REVIEW, uploading: !sent && proto.uploadPhase === 'uploading', state: proto.scanState, review: true },
  ].filter((f) => !proto.removedIds.includes(f.file.id))
}

// Whether Send is allowed. Only the upload phase (existing behavior) holds it. Checking, Blocked and
// Unable to verify never do: a flagged file opens the dialog instead.
function sendStatus(proto: PrototypeState): { enabled: boolean } {
  return { enabled: proto.uploadPhase !== 'uploading' }
}

// One attachment tile in the Compose dialog.
function AttachmentTile({
  file,
  uploading,
  progress,
  state,
  onRemove,
}: {
  file: SampleFile
  uploading: boolean
  progress: number
  state: ScanState
  onRemove: () => void
}) {
  const t = useSurfaceTokens()
  return (
    <div
      style={{
        width: '7rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: t.space.xs,
        textAlign: 'center',
      }}
    >
      <SecurityFileIcon kind={file.kind} uploading={uploading} size="large" />
      <Text size="small" wrap="break-word">
        {file.name}
      </Text>
      {uploading ? (
        <div style={{ alignSelf: 'stretch' }}>
          <ProgressBar screenReaderLabel={`Uploading ${file.name}`} valueNow={progress} valueMax={100} size="x-small" />
        </div>
      ) : (
        <SecurityFileStatus state={state} />
      )}
      <IconButton
        size="small"
        withBackground={false}
        withBorder={false}
        screenReaderLabel={`Remove ${file.name}`}
        onClick={onRemove}
      >
        <IconTrashLine />
      </IconButton>
    </div>
  )
}

function ComposeDialog({ proto, actions }: { proto: PrototypeState; actions: PrototypeActions }) {
  const t = useSurfaceTokens()
  const files = attachmentsFor(proto)
  const send = sendStatus(proto)
  const [confirm, setConfirm] = useState(false)
  // Attachments that are already Blocked or Unable to verify when Send is pressed.
  const flagged = files.filter((f) => !f.uploading && isProblem(f.state))
  const helps = files.filter((f) => !f.uploading && !isInteractive(f.state))

  return (
    <>
    <Modal
      open={proto.inboxScreen === 'compose'}
      onDismiss={actions.cancelCompose}
      label="Compose Message"
      size="medium"
      shouldCloseOnDocumentClick={false}
    >
      <Modal.Header>
        <CloseButton placement="end" offset="small" onClick={actions.cancelCompose} screenReaderLabel="Close" />
        <Heading>Compose Message</Heading>
      </Modal.Header>
      <Modal.Body>
        <div style={{ display: 'flex', flexDirection: 'column', gap: t.gapInputs }}>
          <TextInput renderLabel="To" defaultValue="Dr. Ana Moreno" />
          <TextInput renderLabel="Subject" defaultValue={THREAD_SUBJECT} />
          <TextArea
            label="Message"
            height="6rem"
            defaultValue="Hi Dr. Moreno, my field notes are attached for the lab report."
          />

          {files.length > 0 && (
            <div role="group" aria-label="Attachments" style={{ display: 'flex', flexWrap: 'wrap', gap: t.space.lg }}>
              {files.map((f) => (
                <AttachmentTile
                  key={f.file.id}
                  file={f.file}
                  uploading={f.uploading}
                  progress={proto.uploadProgress}
                  state={f.state}
                  onRemove={() => actions.removeFile(f.file.id)}
                />
              ))}
            </div>
          )}
          {helps.map((f) => (
            <Text key={f.file.id} size="small" color="secondary">
              {f.file.name}: {securityHelp(f.state)}
            </Text>
          ))}
          {proto.uploadPhase === 'uploading' && (
            <Text size="small" color="secondary">
              Send is available once the upload completes.
            </Text>
          )}
        </div>
      </Modal.Body>
      <Modal.Footer>
        <div style={{ display: 'flex', alignItems: 'center', gap: t.gapButtons, width: '100%' }}>
          <Tooltip renderTip="Add an attachment">
            <IconButton screenReaderLabel="Add an attachment" onClick={actions.simulateUpload}>
              <IconPaperclipLine />
            </IconButton>
          </Tooltip>
          <div style={{ flex: 1 }} />
          <Button onClick={actions.cancelCompose}>Cancel</Button>
          <Button color="primary" interaction={send.enabled ? 'enabled' : 'disabled'}
            onClick={() => (flagged.length > 0 ? setConfirm(true) : actions.send())}
          >
            Send
          </Button>
        </div>
      </Modal.Footer>
    </Modal>
    <SecurityFlaggedDialog
      open={confirm && flagged.length > 0 && proto.inboxScreen === 'compose'}
      title="Some attachments can’t be sent"
      intro="These attachments can’t be opened by the recipient. Send the message without them, or go back to the draft to remove or replace them. The other attachments stay attached."
      files={flagged.map((f) => ({ id: f.file.id, name: f.file.name, state: f.state }))}
      confirmLabel="Send without these attachments"
      backLabel="Back to draft"
      onConfirm={() => {
        setConfirm(false)
        actions.send(flagged.map((f) => f.file.id))
      }}
      onBack={() => setConfirm(false)}
    />
    </>
  )
}

// One message in the conversation.
function Message({
  author,
  course,
  date,
  children,
}: {
  author: string
  course: string
  date: string
  children: ReactNode
}) {
  const t = useSurfaceTokens()
  return (
    <div style={{ display: 'flex', gap: t.space.lg, padding: t.space.lg, borderBottom: `${t.borderWidth} solid ${t.borderColor}` }}>
      <Avatar name={author} size="small" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: t.space.xs, minWidth: 0 }}>
        <Text weight="bold">{author}</Text>
        <Text size="x-small" color="secondary">
          {course}
        </Text>
        <Text size="x-small" color="secondary">
          {date}
        </Text>
        {children}
      </div>
    </div>
  )
}

// The attachments of a sent message: a paperclip link list. One state drives the name (link or text),
// the status and the explanation, for both the sender and a recipient.
function SentAttachments({ proto }: { proto: PrototypeState }) {
  const t = useSurfaceTokens()
  const copy = proto.inboxViewer === 'sender' ? INBOX_COPY.sentSender : INBOX_COPY.sentRecipient
  const files = attachmentsFor(proto)
  if (files.length === 0) return null
  return (
    <ul aria-label="Attachments" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: t.space.sm }}>
      {files.map(({ file, state }) => (
        <li key={file.id}>
          <div style={{ display: 'flex', alignItems: 'center', gap: t.space.sm, flexWrap: 'wrap' }}>
            <IconPaperclipLine size="x-small" />
            {isInteractive(state) ? <Link href="#">{file.name}</Link> : <Text>{file.name}</Text>}
            {!isInteractive(state) && <SecurityFileStatus state={state} />}
          </div>
          {!isInteractive(state) && (
            <div style={{ marginInlineStart: t.space.xl }}>
              <Text size="small" color="secondary">
                {copy[state]}
              </Text>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

function Conversation({ proto }: { proto: PrototypeState }) {
  const t = useSurfaceTokens()
  const panel = usePanelBackground()
  const sent = proto.inboxScreen === 'sent'
  const attachments = attachmentsFor(proto)
  const unresolved = sent && attachments.some((f) => !isInteractive(f.state))
  const flaggedSent = sent && proto.inboxViewer === 'sender' ? attachments.filter((f) => isProblem(f.state)) : []
  const mailbox = sent && proto.inboxViewer === 'sender' ? 'Sent' : 'Inbox'
  return (
    <div style={{ display: 'flex', alignItems: 'stretch', border: `${t.borderWidth} solid ${t.borderColor}`, borderRadius: t.radiusMd, overflow: 'hidden' }}>
      {/* Conversation list. The open conversation is the selected row. */}
      <div style={{ flex: '0 0 18rem', borderInlineEnd: `${t.borderWidth} solid ${t.borderColor}` }}>
        <div style={{ padding: t.space.lg, borderBottom: `${t.borderWidth} solid ${t.borderColor}` }}>
          <Text weight="bold">{mailbox}</Text>
        </div>
        <div style={{ background: panel, padding: t.space.lg, display: 'flex', flexDirection: 'column', gap: t.space.xs }}>
          <Text size="small" color="secondary">
            Nov 14, 2026
          </Text>
          <Text weight="bold">{THREAD_SUBJECT}</Text>
          <Text size="small">{sent ? 'Hi Dr. Moreno, my field notes…' : 'Please send your field notes.'}</Text>
        </div>
        <div style={{ padding: t.space.lg, display: 'flex', flexDirection: 'column', gap: t.space.xs, borderTop: `${t.borderWidth} solid ${t.borderColor}` }}>
          <Text size="small" color="secondary">
            Nov 12, 2026
          </Text>
          <Text weight="bold">Field trip schedule</Text>
          <Text size="small">The bus leaves at 8:30.</Text>
        </div>
      </div>

      {/* The open conversation, newest message first. */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ padding: t.space.lg, borderBottom: `${t.borderWidth} solid ${t.borderColor}` }}>
          <Heading level="h2" variant="titleCardRegular">
            {THREAD_SUBJECT}
          </Heading>
        </div>
        {sent && (
          <Message author="Sam Rivera" course="Field Biology 101" date="Nov 14, 2026 at 12:14pm">
            <Text>Hi Dr. Moreno, my field notes are attached for the lab report.</Text>
            <SentAttachments proto={proto} />
          </Message>
        )}
        <Message author="Dr. Ana Moreno" course="Field Biology 101" date="Nov 12, 2026 at 9:05am">
          <Text>Please send your field notes with the lab report when they are ready.</Text>
        </Message>
        {unresolved && (
          <div style={{ padding: t.space.lg, display: 'flex', flexDirection: 'column', gap: t.space.md }}>
            {flaggedSent.map((f) => (
              <SecuritySimulatedEmail
                key={f.file.id}
                show={proto.showNotes}
                state={f.state}
                fileName={f.file.name}
                subject={`${f.file.name} could not be made available`}
                destination={`Open the message “${THREAD_SUBJECT}” in your Sent mailbox`}
              />
            ))}
            <SecurityReviewNote show={proto.showNotes}>{OPEN_NOTES.inboxRecipient}</SecurityReviewNote>
            <SecurityReviewNote show={proto.showNotes}>{OPEN_NOTES.inboxState}</SecurityReviewNote>
          </div>
        )}
      </div>
    </div>
  )
}

export default function SecurityInbox({ proto, actions }: { proto: PrototypeState; actions: PrototypeActions }) {
  const modern = useAppThemeKey() !== 'legacy'
  return (
    <>
      <DesktopWrapper
        pageTitle="Inbox"
        breadcrumb={modern ? ['Home'] : []}
        activeNav="Inbox"
        fullWidth
        actions={
          <Button color="primary" renderIcon={<IconEditLine />} onClick={actions.compose}>
            Compose
          </Button>
        }
      >
        <Conversation proto={proto} />
      </DesktopWrapper>
      <ComposeDialog proto={proto} actions={actions} />
    </>
  )
}
