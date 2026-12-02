import { useState } from 'react'
import {
  Button,
  FileDrop,
  Heading,
  IconButton,
  IconCheckMarkSolid,
  IconDownloadLine,
  IconFolderLine,
  IconImageLine,
  IconMediaLine,
  IconMoreLine,
  IconTrashLine,
  IconUploadLine,
  Link,
  ProgressBar,
  Table,
  Text,
  ToggleDetails,
} from '@instructure/ui/v11_7'
import SecurityFileIcon from './SecurityFileIcon'
import SecurityFileStatus from './SecurityFileStatus'
import FigmaAlert from './FigmaAlert'
import SecurityFlaggedDialog from './SecurityFlaggedDialog'
import SecurityReviewNote from './SecurityReviewNote'
import SecuritySimulatedEmail from './SecuritySimulatedEmail'
import { usePanelBackground } from './securityTokens'
import {
  FILE_UNDER_REVIEW,
  OPEN_NOTES,
  OTHER_FILES,
  PREVIEW_COPY,
  isInteractive,
  isProblem,
  neutralHelp,
  securityHelp,
  stateOf,
} from './securityState'
import type { PrototypeActions, PrototypeState, SampleFile, ScanState } from './securityState'
import { useSurfaceTokens } from './appTheme'

// Pattern 1, Upload component. Surface: Assignment submission (Figma board "Assignment submission").
//
// Rules this screen follows (agreed direction):
// - Uploading and security checking are separate phases. The upload (progress bars, green check) is
//   existing Canvas behavior. The security state only exists once the upload is complete.
// - The green check means "upload complete", not a security verdict. While Checking it is replaced by
//   the Checking state. When the file is Available the row looks like a normal uploaded row again.
//   Available has no extra badge and no success message.
// - Submit stays enabled once the upload is complete, also while Checking (DECIDED: Checking doesn't
//   block the parent workflow, and a Checking file stays part of the submission).
// - A file that is ALREADY Blocked or Unable to verify before Submit is checked against the existing
//   submission requirements: if the other files still satisfy them, Submit stays active and, on click, a
//   dialog names the flagged files ("Submit without these files" or go back). If it is the only required
//   file, Submit is disabled and the fix is next to the file: remove it and upload a different one.
// - "New Attempt" only exists once a submission exists. After submit, a file that becomes unavailable
//   keeps the attempt and its original time visible. If the remaining files no longer meet the
//   requirements, the screen says a correction is needed. New Attempt is the next step when the existing
//   attempt and due date rules allow it, otherwise the student contacts the teacher.
// - After submit, one state drives four things for each file: the file name (link or plain text), the
//   Download button, the document preview, and the status text.
// - The document preview has its own existing processing and error behavior. It is separate from the
//   security check and only shows once the file is Available.

export type SubmissionActions = PrototypeActions

const transparent = { background: 'transparent' }

// The files of the submission, with their security state. Files that were removed or left out are not listed.
function submissionFilesFor(proto: PrototypeState, includeReview: boolean) {
  const base: SampleFile[] = proto.submissionFiles === 'one' ? [FILE_UNDER_REVIEW] : [...OTHER_FILES, FILE_UNDER_REVIEW]
  return base
    .filter((f) => !proto.removedIds.includes(f.id) && (f.id !== FILE_UNDER_REVIEW.id || includeReview))
    .map((file) => ({ file, state: stateOf(proto, file.id), review: file.id === FILE_UNDER_REVIEW.id }))
}
const hidden = { position: 'absolute', width: 1, height: 1, overflow: 'hidden' } as const

// The three "Choose a submission type" buttons. Only Upload is active in the prototype.
// Custom composition: InstUI has no stacked icon and label toggle button. Colors come from theme tokens.
function SubmissionTypeButtons() {
  const t = useSurfaceTokens()
  // Selected fill: Legacy is the Canvas blue (as in Figma). Light and Dark use the nav's "current" tokens,
  // which keep the contrast right in both themes.
  const selectedBg = t.key === 'legacy' ? t.linkColor : t.nav.itemCurrentBackground
  const selectedFg = t.key === 'legacy' ? t.onColor : t.nav.itemCurrentText
  const items = [
    { label: 'Media', icon: <IconMediaLine />, selected: false },
    { label: 'Upload', icon: <IconUploadLine />, selected: true },
    { label: 'More', icon: <IconMoreLine />, selected: false },
  ]
  return (
    <div role="group" aria-label="Choose a submission type" style={{ display: 'flex', gap: t.gapButtons }}>
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          aria-pressed={item.selected}
          disabled={!item.selected}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: t.space.xs,
            minWidth: '4.5rem',
            padding: t.paddingCardMd,
            border: `${t.borderWidth} solid ${item.selected ? selectedBg : t.borderColor}`,
            borderRadius: t.radiusMd,
            background: item.selected ? selectedBg : t.containerColor,
            color: item.selected ? selectedFg : t.linkColor,
            fontFamily: t.fontFamily,
            cursor: item.selected ? 'default' : 'not-allowed',
          }}
        >
          {item.icon}
          <span style={{ color: 'inherit', fontFamily: t.fontFamily, fontSize: '0.875rem' }}>{item.label}</span>
        </button>
      ))}
    </div>
  )
}

function UploadArea({ onPick }: { onPick: () => void }) {
  const t = useSurfaceTokens()
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: t.space.xl }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <FileDrop
          renderLabel={
            <div style={{ padding: t.space.xl, textAlign: 'center' }}>
              <IconUploadLine size="large" />
              <div>
                <Heading level="h3" variant="titleCardRegular">
                  Drag a file here, or
                </Heading>
              </div>
              <span style={{ color: t.linkColor }}>Choose a file to upload</span>
            </div>
          }
          // The prototype does not read the chosen file. It starts the sample upload.
          onDropAccepted={onPick}
        />
      </div>
      <Text>or</Text>
      <div style={{ display: 'flex', flexDirection: 'column', gap: t.gapButtons, minWidth: '10rem' }}>
        <Button display="block" renderIcon={<IconImageLine />} interaction="readonly">
          Webcam Photo
        </Button>
        <Button display="block" renderIcon={<IconFolderLine />} interaction="readonly">
          Canvas Files
        </Button>
      </div>
    </div>
  )
}

// One row of the file list before submit. `scanState` only applies to the file under review.
function BeforeRow({
  file,
  uploading,
  progress,
  scanState,
  onRemove,
}: {
  file: SampleFile
  uploading: boolean
  progress: number
  scanState: ScanState
  onRemove: () => void
}) {
  const t = useSurfaceTokens()
  const help = uploading ? null : securityHelp(scanState)
  return (
    <Table.Row themeOverride={transparent}>
      <Table.Cell themeOverride={transparent}>
        <SecurityFileIcon kind={file.kind} uploading={uploading} />
      </Table.Cell>
      <Table.Cell themeOverride={transparent}>
        {/* Plain text before submit. The name is not a link in the existing list either. */}
        <Text>{file.name}</Text>
        {help && (
          <div>
            <Text size="small" color="secondary">
              {help}
            </Text>
          </div>
        )}
      </Table.Cell>
      <Table.Cell themeOverride={transparent}>
        {uploading ? (
          <ProgressBar
            screenReaderLabel={`Uploading ${file.name}`}
            valueNow={progress}
            valueMax={100}
            size="x-small"
          />
        ) : scanState === 'available' ? (
          // Existing "upload complete" treatment. Returns once the file is Available.
          <span style={{ color: t.successTextColor, display: 'inline-flex' }}>
            <IconCheckMarkSolid title="Upload complete" />
          </span>
        ) : (
          <SecurityFileStatus state={scanState} />
        )}
      </Table.Cell>
      <Table.Cell themeOverride={transparent}>
        {/* Removing is always possible. It is the recovery path before submit. */}
        <IconButton
          withBackground={false}
          withBorder={false}
          screenReaderLabel={`Remove ${file.name}`}
          onClick={onRemove}
        >
          <IconTrashLine />
        </IconButton>
      </Table.Cell>
    </Table.Row>
  )
}

function BeforeSubmit({ proto, actions }: { proto: PrototypeState; actions: SubmissionActions }) {
  const t = useSurfaceTokens()
  const panel = usePanelBackground()
  const [confirm, setConfirm] = useState(false)
  const { uploadPhase } = proto
  const uploading = uploadPhase === 'uploading'
  const files = (uploadPhase === 'empty' ? [] : submissionFilesFor(proto, true)).map((f) => ({
    ...f,
    uploading: f.review && uploading,
  }))
  // Flagged files are named in the dialog. Existing requirement modeled here: at least one usable file.
  // Checking files are part of the submission.
  const flagged = files.filter((f) => !f.uploading && isProblem(f.state))
  const usable = files.filter((f) => !isProblem(f.state))
  const meetsRequirements = usable.length >= 1
  const submitEnabled = files.length > 0 && !uploading && meetsRequirements

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: t.space.xl }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: t.space.md }}>
        <Text weight="bold">Choose a submission type</Text>
        <SubmissionTypeButtons />
      </div>

      {/* The panel behind the list and the upload area. Tables sit on it with no fill of their own. */}
      <div style={{ background: panel, padding: t.space.lg, borderRadius: t.radiusMd }}>
        {files.length > 0 && (
          <Table caption={() => 'Files to submit'} themeOverride={transparent}>
            <Table.Head themeOverride={transparent}>
              <Table.Row themeOverride={transparent}>
                <Table.ColHeader id="icon" themeOverride={transparent}>
                  <span style={hidden}>Type</span>
                </Table.ColHeader>
                <Table.ColHeader id="name" themeOverride={transparent}>
                  File Name
                </Table.ColHeader>
                <Table.ColHeader id="status" themeOverride={transparent}>
                  Status
                </Table.ColHeader>
                <Table.ColHeader id="remove" themeOverride={transparent}>
                  <span style={hidden}>Remove</span>
                </Table.ColHeader>
              </Table.Row>
            </Table.Head>
            <Table.Body themeOverride={transparent}>
              {files.map((f) => (
                <BeforeRow
                  key={f.file.id}
                  file={f.file}
                  uploading={f.uploading}
                  progress={proto.uploadProgress}
                  scanState={f.state}
                  onRemove={() => actions.removeFile(f.file.id)}
                />
              ))}
            </Table.Body>
          </Table>
        )}
        {uploadPhase !== 'uploading' && (
          <div style={{ marginTop: files.length ? t.space.xl : 0 }}>
            <UploadArea onPick={actions.simulateUpload} />
          </div>
        )}
      </div>

      {uploading && (
        <Text size="small" color="secondary">
          Submit is available once the upload completes.
        </Text>
      )}
      {!uploading && files.length > 0 && !meetsRequirements && (
        <Text size="small" color="secondary">
          Submit is unavailable: none of the files can be submitted. Remove the flagged file and upload a different one.
        </Text>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          color="primary"
          interaction={submitEnabled ? 'enabled' : 'disabled'}
          onClick={() => (flagged.length > 0 ? setConfirm(true) : actions.submit())}
        >
          Submit Assignment
        </Button>
      </div>

      <SecurityFlaggedDialog
        open={confirm && flagged.length > 0}
        title="Some files can’t be submitted"
        intro="These files can’t be opened, so they can’t be part of your submission. Submit without them, or go back to remove or replace them. Your other files, including files that are still being checked, stay in the submission."
        files={flagged.map((f) => ({ id: f.file.id, name: f.file.name, state: f.state }))}
        confirmLabel="Submit without these files"
        backLabel="Go back"
        onConfirm={() => {
          setConfirm(false)
          actions.submit(flagged.map((f) => f.file.id))
        }}
        onBack={() => setConfirm(false)}
      />

      {flagged.length > 0 && <SecurityReviewNote show={proto.showNotes}>{OPEN_NOTES.submitRequirements}</SecurityReviewNote>}
    </div>
  )
}

// The document preview area under the file table. Precedence: the security state decides first.
// Only an Available file can show the existing preview behavior (ready, still processing, error).
function PreviewArea({
  file,
  state,
  mode,
  neutral,
}: {
  file: SampleFile
  state: ScanState
  mode: PrototypeState['docPreview']
  neutral: boolean
}) {
  const t = useSurfaceTokens()
  const panel = usePanelBackground()
  const secure = isInteractive(state)
  return (
    <div
      role="region"
      aria-label={`Preview of ${file.name}`}
      style={{
        background: panel,
        borderRadius: t.radiusMd,
        minHeight: '18rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: t.space.md,
        padding: t.space.xl,
        textAlign: 'center',
      }}
    >
      {!secure && (
        // Security wording only. Never the "Document is still processing" message.
        <>
          <SecurityFileStatus state={state} />
          <Text size="large">{neutral ? neutralHelp(state) : securityHelp(state)}</Text>
        </>
      )}
      {secure && mode === 'processing' && <Text size="large">{PREVIEW_COPY.processing}</Text>}
      {secure && mode === 'error' && <Text size="large">{PREVIEW_COPY.error}</Text>}
      {secure && mode === 'ready' && (
        // Stand-in for the rendered document. Synthetic text.
        <div
          style={{
            alignSelf: 'stretch',
            background: t.containerColor,
            border: `${t.borderWidth} solid ${t.borderColor}`,
            borderRadius: t.radiusMd,
            padding: t.space.xl,
            textAlign: 'start',
          }}
        >
          <Heading level="h3" variant="titleCardRegular">
            Field notes, week 3
          </Heading>
          <Text as="p">
            Counted 14 species along the north transect. Sample plots A and C showed the highest variety, with
            moss and lichen dominant near the stream bed.
          </Text>
          <Text as="p">Next visit: repeat the counts after the first frost and compare against plot D.</Text>
        </div>
      )}
    </div>
  )
}

// After submit: the submitted attempt. One security state drives, for each file: whether the name is a link,
// the Download button, the preview and the status text. The attempt and its original time stay visible for
// the student and the teacher, whatever happens to the files afterwards.
function AfterSubmit({ proto, actions }: { proto: PrototypeState; actions: SubmissionActions }) {
  const t = useSurfaceTokens()
  const panel = usePanelBackground()
  const teacher = proto.submissionViewer === 'teacher'
  const rows = submissionFilesFor(proto, true)
  const help = (state: ScanState) => (teacher ? neutralHelp(state) : securityHelp(state))
  const review = rows.find((r) => r.review)
  const anyProblem = rows.some((r) => isProblem(r.state))
  // The remaining files still have to meet the existing requirements (modeled: at least one usable file).
  const needsCorrection = rows.length > 0 && rows.every((r) => isProblem(r.state))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: t.space.xl }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: t.space.xs }}>
        {teacher && <Text size="small">Student: Sam Rivera</Text>}
        <Text weight="bold">Attempt 1</Text>
        <Text size="small">Submitted on Nov 14, 2026 1:12pm</Text>
        <Text size="small" weight="bold">
          {proto.newAttemptAllowed ? 'Unlimited Attempts Allowed' : 'No attempts remaining'}
        </Text>
      </div>

      {needsCorrection && (
        <FigmaAlert variant="warning" type="inline">
          {teacher
            ? 'This submission needs to be corrected by the student. None of the submitted files can be opened.'
            : proto.newAttemptAllowed
              ? 'Your submission needs to be corrected. None of the submitted files can be opened. Start a new attempt to submit a different file.'
              : 'Your submission needs to be corrected. None of the submitted files can be opened, and a new attempt isn’t available. Please contact your teacher.'}
        </FigmaAlert>
      )}

      {/* "Details": the assignment itself (teacher-provided content), not the student's files. Synthetic text. */}
      <ToggleDetails summary="Details" defaultExpanded>
        <div style={{ display: 'flex', flexDirection: 'column', gap: t.space.sm, marginInlineStart: t.space.lg }}>
          <Heading level="h3" variant="titleCardRegular">
            Lab report instructions
          </Heading>
          <Text as="p">
            Submit your completed lab report and supporting data files. Make sure your report includes your
            observations, results, and conclusion.
          </Text>
        </div>
      </ToggleDetails>

      <div style={{ background: panel, padding: t.space.lg, borderRadius: t.radiusMd }}>
        <Table caption={() => 'Submitted files'} themeOverride={transparent}>
          <Table.Head themeOverride={transparent}>
            <Table.Row themeOverride={transparent}>
              <Table.ColHeader id="icon" themeOverride={transparent}>
                <span style={hidden}>Type</span>
              </Table.ColHeader>
              <Table.ColHeader id="name" themeOverride={transparent}>
                File Name
              </Table.ColHeader>
              <Table.ColHeader id="size" themeOverride={transparent}>
                Size
              </Table.ColHeader>
              <Table.ColHeader id="download" themeOverride={transparent}>
                <span style={hidden}>Download</span>
              </Table.ColHeader>
            </Table.Row>
          </Table.Head>
          <Table.Body themeOverride={transparent}>
            {rows.map(({ file, state }) => {
              const open = isInteractive(state)
              const text = help(state)
              return (
                <Table.Row key={file.id} themeOverride={transparent}>
                  <Table.Cell themeOverride={transparent}>
                    <SecurityFileIcon kind={file.kind} />
                  </Table.Cell>
                  <Table.Cell themeOverride={transparent}>
                    {/* Checking, Blocked and Unable to verify: visible but not a link. */}
                    {open ? <Link href="#">{file.name}</Link> : <Text>{file.name}</Text>}
                    {!open && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: t.space.xs }}>
                        <SecurityFileStatus state={state} />
                        {text && (
                          <Text size="small" color="secondary">
                            {text}
                          </Text>
                        )}
                      </div>
                    )}
                  </Table.Cell>
                  <Table.Cell themeOverride={transparent}>
                    <Text size="small">{file.size}</Text>
                  </Table.Cell>
                  <Table.Cell themeOverride={transparent}>
                    <Button
                      size="small"
                      renderIcon={<IconDownloadLine />}
                      interaction={open ? 'enabled' : 'disabled'}
                    >
                      Download
                    </Button>
                  </Table.Cell>
                </Table.Row>
              )
            })}
          </Table.Body>
        </Table>
      </div>

      {review && <PreviewArea file={FILE_UNDER_REVIEW} state={review.state} mode={proto.docPreview} neutral={teacher} />}

      {/* New Attempt: the next step when the existing attempt and due date rules allow it. */}
      {!teacher && proto.newAttemptAllowed && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button color="primary" onClick={actions.newAttempt}>
            New Attempt
          </Button>
        </div>
      )}

      {!teacher &&
        rows
          .filter((r) => isProblem(r.state))
          .map((r) => (
            <SecuritySimulatedEmail
              key={r.file.id}
              show={proto.showNotes}
              state={r.state}
              fileName={r.file.name}
              subject={`${r.file.name} in your Lab report 2 submission could not be made available`}
              destination="Open your Lab report 2 submission"
            />
          ))}

      {review && !isInteractive(review.state) && <SecurityReviewNote show={proto.showNotes}>{OPEN_NOTES.previewProcessing}</SecurityReviewNote>}
      {anyProblem && <SecurityReviewNote show={proto.showNotes}>{OPEN_NOTES.assignmentAfter}</SecurityReviewNote>}
      {teacher && anyProblem && <SecurityReviewNote show={proto.showNotes}>{OPEN_NOTES.teacherAccess}</SecurityReviewNote>}
    </div>
  )
}

export default function SecuritySubmission({ proto, actions }: { proto: PrototypeState; actions: SubmissionActions }) {
  return proto.stage === 'before' ? (
    <BeforeSubmit proto={proto} actions={actions} />
  ) : (
    <AfterSubmit proto={proto} actions={actions} />
  )
}
