import { useState } from 'react'
import {
  Button,
  CloseButton,
  Heading,
  IconBoldLine,
  IconButton,
  IconDownloadLine,
  IconItalicLine,
  IconLinkLine,
  IconTrashLine,
  IconUnderlineLine,
  IconUploadLine,
  Link,
  Modal,
  Pill,
  Spinner,
  Text,
  TextInput,
  Tooltip,
} from '@instructure/ui/v11_7'
import SecurityFileIcon from './SecurityFileIcon'
import SecurityFileStatus from './SecurityFileStatus'
import SecurityFlaggedDialog from './SecurityFlaggedDialog'
import SecurityReviewNote from './SecurityReviewNote'
import SecuritySimulatedEmail from './SecuritySimulatedEmail'
import { usePanelBackground } from './securityTokens'
import {
  FILE_UNDER_REVIEW,
  OPEN_NOTES,
  OTHER_FILES,
  RCE_COPY,
  isInteractive,
  isProblem,
  securityHelp,
  stateOf,
} from './securityState'
import type { PrototypeActions, PrototypeState, SampleFile, ScanState } from './securityState'
import { useSurfaceTokens } from './appTheme'

// Pattern 3, RCE file upload / embed. Surface: the Assignment description (Figma board "Assignment RCE":
// the editor with file links, the uploading placeholders, and the published assignment page).
//
// Two separate lifecycle phases, as in every pattern:
//   1. Uploading. Existing Canvas behavior: a rounded placeholder with a spinner and the file name.
//      Save and Save and Publish stay enabled. Canvas warns "Content is still being uploaded, if you
//      continue it will not be embedded properly." The user can cancel and wait, or continue (a file that
//      has not finished uploading may be left out of the saved content).
//   2. Security check. Starts after the upload. The file reference is already in the content, visible but
//      not a link. The shared states are used as they are: Checking, Available, Blocked, Unable to verify.
//
// DECIDED: Save and Save and Publish proceed while a file is Checking (the file stays unavailable). The
// author can remove or replace a Blocked or Unable to verify reference at any time. If such a reference is
// still in the content when Save or Save and Publish is pressed, a dialog names the files: continue without
// them (the reference is removed only after this confirmation) or go back to the editor. Published content
// shows the file name and status for a file that is not Available, and a working link once it is.
// OPEN: whether Publish may keep a known-unavailable reference, and how state changes reach saved content.

const INSTRUCTIONS =
  'Lab report instructions: Submit your completed lab report and supporting data files. Make sure your report includes your observations, results, and conclusion.'

const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length

type Ref = { file: SampleFile; review: boolean; state: ScanState; uploading: boolean }

// The file references in the content. The file under review is added once it exists. Removed files are not listed.
function refsFor(proto: PrototypeState): Ref[] {
  const others = OTHER_FILES.map((file) => ({ file, review: false, state: stateOf(proto, file.id), uploading: false }))
  const all =
    proto.uploadPhase === 'empty'
      ? others
      : [...others, { file: FILE_UNDER_REVIEW, review: true, state: proto.scanState, uploading: proto.uploadPhase === 'uploading' }]
  return all.filter((r) => !proto.removedIds.includes(r.file.id))
}

// The rounded placeholder the editor draws for a file (Figma: spinner and name while uploading).
// Used for Uploading, Checking, Blocked and Unable to verify. Not a link, so nothing opens.
function FileChip({ children }: { children: React.ReactNode }) {
  const t = useSurfaceTokens()
  const panel = usePanelBackground()
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: t.space.sm,
        flexWrap: 'wrap',
        padding: `${t.space.xs} ${t.space.sm}`,
        border: `${t.borderWidth} solid ${t.strokeBase}`,
        borderRadius: t.radiusMd,
        background: panel,
      }}
    >
      {children}
    </span>
  )
}

// One file reference in the editor.
function EditorFile({ ref_, actions }: { ref_: Ref; actions: PrototypeActions }) {
  const t = useSurfaceTokens()
  const [linkOptions, setLinkOptions] = useState(false)
  const { file, review, state, uploading } = ref_

  // Phase 1, existing Canvas behavior: upload placeholder.
  if (uploading) {
    return (
      <FileChip>
        <Spinner renderTitle="Uploading file" size="x-small" />
        <Text>{file.name}</Text>
      </FileChip>
    )
  }

  // Available: the normal link. Link Options and Remove Link are existing Canvas behavior.
  if (isInteractive(state)) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: t.space.xs }}>
        <Link
          href="#"
          onClick={(e) => {
            e.preventDefault()
            if (review) setLinkOptions((open) => !open)
          }}
        >
          {file.name}
        </Link>
        {review && linkOptions && (
          <span
            style={{
              display: 'inline-flex',
              gap: t.space.xs,
              padding: t.space.xs,
              border: `${t.borderWidth} solid ${t.borderColor}`,
              borderRadius: t.radiusMd,
              boxShadow: t.shadowResting,
              background: t.containerColor,
            }}
          >
            <Button size="small" withBackground={false} onClick={() => setLinkOptions(false)}>
              Link Options
            </Button>
            <Button
              size="small"
              withBackground={false}
              onClick={() => {
                setLinkOptions(false)
                actions.removeFile(file.id)
              }}
            >
              Remove Link
            </Button>
          </span>
        )}
      </div>
    )
  }

  // Checking, Blocked, Unable to verify: visible, not a link, with its status. A Blocked or Unable to
  // verify reference can always be removed (DECIDED); replacing it is remove plus a new upload.
  return (
    <FileChip>
      <SecurityFileIcon kind={file.kind} size="x-small" />
      <Text color="secondary">{file.name}</Text>
      <SecurityFileStatus state={state} />
      {isProblem(state) && (
        <IconButton
          size="small"
          withBackground={false}
          withBorder={false}
          screenReaderLabel={`Remove ${file.name} from the content`}
          renderIcon={<IconTrashLine />}
          onClick={() => actions.removeFile(file.id)}
        />
      )}
    </FileChip>
  )
}

// Existing Canvas behavior, upload phase (not the security check): Save while content is still uploading
// shows this warning. Cancel returns to the editor to wait. Continue saves anyway, and a file that has not
// finished uploading may not be embedded properly. The dialog form is an approximation of Canvas's own.
function UploadWarning({ open, onCancel, onContinue }: { open: boolean; onCancel: () => void; onContinue: () => void }) {
  return (
    <Modal open={open} onDismiss={onCancel} label="Content is still uploading" size="small" shouldCloseOnDocumentClick={false}>
      <Modal.Header>
        <CloseButton placement="end" offset="small" onClick={onCancel} screenReaderLabel="Close" />
        <Heading>Content is still uploading</Heading>
      </Modal.Header>
      <Modal.Body>
        <Text as="p">{RCE_COPY.uploadingWarning}</Text>
      </Modal.Body>
      <Modal.Footer>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <Button onClick={onCancel}>Cancel</Button>
          <Button color="primary" onClick={onContinue}>
            Continue
          </Button>
        </div>
      </Modal.Footer>
    </Modal>
  )
}

function Emails({ proto, refs }: { proto: PrototypeState; refs: Ref[] }) {
  return (
    <>
      {refs
        .filter((r) => !r.uploading && isProblem(r.state))
        .map((r) => (
          <SecuritySimulatedEmail
            key={r.file.id}
            show={proto.showNotes}
            state={r.state}
            fileName={r.file.name}
            subject={`${r.file.name} in Lab report 2 could not be made available`}
            destination="Open the Lab report 2 description"
          />
        ))}
    </>
  )
}

function Editing({ proto, actions }: { proto: PrototypeState; actions: PrototypeActions }) {
  const t = useSurfaceTokens()
  const [dialog, setDialog] = useState<'none' | 'upload' | 'flagged'>('none')
  const [publish, setPublish] = useState(false)
  const refs = refsFor(proto)
  const uploading = refs.some((r) => r.uploading)
  const flagged = refs.filter((r) => !r.uploading && isProblem(r.state))
  const helps = refs.filter((r) => !r.uploading && !isInteractive(r.state))
  const words = wordCount(INSTRUCTIONS) + refs.reduce((sum, r) => sum + wordCount(r.file.name), 0)

  // Save or Save and Publish. Order: the existing upload warning first, then the flagged files dialog.
  const attempt = (wantsPublish: boolean) => {
    setPublish(wantsPublish)
    if (uploading) setDialog('upload')
    else if (flagged.length > 0) setDialog('flagged')
    else actions.rceSave(wantsPublish)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: t.space.xl }}>
      <TextInput renderLabel="Assignment name" defaultValue="Lab report 2" />

      <div style={{ display: 'flex', flexDirection: 'column', gap: t.space.sm }}>
        <Text weight="bold">Description</Text>
        <div style={{ border: `${t.borderWidth} solid ${t.strokeBase}`, borderRadius: t.radiusMd, overflow: 'hidden' }}>
          {/* Toolbar. Simplified: only the upload button works. */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: t.space.xs,
              padding: t.space.sm,
              borderBottom: `${t.borderWidth} solid ${t.borderColor}`,
            }}
          >
            <IconButton size="small" withBackground={false} withBorder={false} interaction="disabled" screenReaderLabel="Bold" renderIcon={<IconBoldLine />} />
            <IconButton size="small" withBackground={false} withBorder={false} interaction="disabled" screenReaderLabel="Italic" renderIcon={<IconItalicLine />} />
            <IconButton size="small" withBackground={false} withBorder={false} interaction="disabled" screenReaderLabel="Underline" renderIcon={<IconUnderlineLine />} />
            <IconButton size="small" withBackground={false} withBorder={false} interaction="disabled" screenReaderLabel="Link" renderIcon={<IconLinkLine />} />
            <Tooltip renderTip="Upload a file">
              <IconButton
                size="small"
                withBackground={false}
                withBorder={false}
                screenReaderLabel="Upload a file"
                renderIcon={<IconUploadLine />}
                onClick={actions.simulateUpload}
              />
            </Tooltip>
          </div>
          {/* Content. Each file sits on its own line, as in the Figma editor. */}
          <div style={{ padding: t.space.lg, display: 'flex', flexDirection: 'column', gap: t.space.md, minHeight: '12rem' }}>
            <Text as="p">{INSTRUCTIONS}</Text>
            {refs.map((r) => (
              <div key={r.file.id}>
                <EditorFile ref_={r} actions={actions} />
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', padding: t.space.sm, borderTop: `${t.borderWidth} solid ${t.borderColor}` }}>
            <Text size="small" color="secondary">
              {words} words
            </Text>
          </div>
        </div>
        {helps.map((r) => (
          <Text key={r.file.id} size="small" color="secondary">
            {r.file.name}: {securityHelp(r.state)}
          </Text>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: t.gapButtons, flexWrap: 'wrap' }}>
        <Button onClick={actions.rceCancel}>Cancel</Button>
        <Button onClick={() => attempt(false)}>Save</Button>
        <Button color="primary" onClick={() => attempt(true)}>
          Save and Publish
        </Button>
      </div>

      <UploadWarning
        open={dialog === 'upload'}
        onCancel={() => setDialog('none')}
        onContinue={() => {
          if (flagged.length > 0) setDialog('flagged')
          else {
            setDialog('none')
            actions.rceSave(publish)
          }
        }}
      />
      <SecurityFlaggedDialog
        open={dialog === 'flagged' && flagged.length > 0}
        title={publish ? 'Some files can’t be published' : 'Some files can’t be saved'}
        intro={`These files can’t be opened. ${publish ? 'Publish' : 'Save'} without them, or go back to the editor to remove or replace them. Other files, including files that are still being checked, stay in the content. The references are removed only if you continue.`}
        files={flagged.map((r) => ({ id: r.file.id, name: r.file.name, state: r.state }))}
        confirmLabel={publish ? 'Save and Publish without these files' : 'Save without these files'}
        backLabel="Back to the editor"
        onConfirm={() => {
          setDialog('none')
          actions.rceSave(publish, flagged.map((r) => r.file.id))
        }}
        onBack={() => setDialog('none')}
      />

      <Emails proto={proto} refs={refs} />

      <div style={{ display: 'flex', flexDirection: 'column', gap: t.space.sm }}>
        {uploading && <SecurityReviewNote show={proto.showNotes}>{OPEN_NOTES.rceSaveUploading}</SecurityReviewNote>}
        {flagged.length > 0 && <SecurityReviewNote show={proto.showNotes}>{OPEN_NOTES.rcePublish}</SecurityReviewNote>}
      </div>
    </div>
  )
}

// The saved content, as readers see it. A file that is not Available keeps its place as text with its
// status, with the neutral wording (readers can't recover the file). The link works once it is Available.
function Published({ proto }: { proto: PrototypeState }) {
  const t = useSurfaceTokens()
  // A file that was still uploading when the content was saved is not part of it.
  const refs = refsFor(proto).filter((r) => !r.review || proto.uploadPhase === 'uploaded')
  const reviewVisible = refs.some((r) => r.review)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: t.space.xl }}>
      <div>
        <Pill color={proto.rcePublished ? 'success' : undefined}>{proto.rcePublished ? 'Published' : 'Not published'}</Pill>
      </div>

      <div
        style={{
          border: `${t.borderWidth} solid ${t.borderColor}`,
          borderRadius: t.radiusMd,
          padding: t.space.lg,
          display: 'flex',
          flexDirection: 'column',
          gap: t.space.md,
        }}
      >
        <Heading level="h3" variant="titleCardRegular">
          Lab report instructions
        </Heading>
        <Text as="p">{INSTRUCTIONS.replace('Lab report instructions: ', '')}</Text>
        <ul aria-label="Files in the description" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: t.space.sm }}>
          {refs.map(({ file, state }) => (
            <li key={file.id}>
              <div style={{ display: 'flex', alignItems: 'center', gap: t.space.sm, flexWrap: 'wrap' }}>
                {isInteractive(state) ? (
                  <>
                    <Link href="#">{file.name}</Link>
                    <IconButton
                      size="small"
                      withBackground={false}
                      withBorder={false}
                      screenReaderLabel={`Download ${file.name}`}
                      renderIcon={<IconDownloadLine />}
                    />
                  </>
                ) : (
                  <>
                    <Text color="secondary">{file.name}</Text>
                    <SecurityFileStatus state={state} />
                  </>
                )}
              </div>
              {!isInteractive(state) && (
                <Text size="small" color="secondary">
                  {RCE_COPY.published[state]}
                </Text>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: t.space.sm }}>
        <div style={{ display: 'flex', gap: t.space.lg }}>
          <Text weight="bold">Points</Text>
          <Text>10</Text>
        </div>
        <div style={{ display: 'flex', gap: t.space.lg }}>
          <Text weight="bold">Submitting</Text>
          <Text>a file upload</Text>
        </div>
      </div>

      <Emails proto={proto} refs={refs} />

      <div style={{ display: 'flex', flexDirection: 'column', gap: t.space.sm }}>
        {proto.uploadPhase === 'uploading' && (
          <SecurityReviewNote show={proto.showNotes}>{OPEN_NOTES.rceUploadingSaved}</SecurityReviewNote>
        )}
        {(reviewVisible || refs.some((r) => !isInteractive(r.state))) && (
          <SecurityReviewNote show={proto.showNotes}>{OPEN_NOTES.rceState}</SecurityReviewNote>
        )}
      </div>
    </div>
  )
}

export default function SecurityRce({ proto, actions }: { proto: PrototypeState; actions: PrototypeActions }) {
  return proto.rceScreen === 'edit' ? <Editing proto={proto} actions={actions} /> : <Published proto={proto} />
}
