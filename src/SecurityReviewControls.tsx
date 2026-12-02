import {
  Button,
  Checkbox,
  RadioInput,
  RadioInputGroup,
  ScreenReaderContent,
  Text,
  View,
} from '@instructure/ui/v11_7'
import SegmentedControl from './SegmentedControl'
import { PATTERNS, SCAN_STATES } from './securityState'
import type {
  InboxScreen,
  InboxViewer,
  PatternKey,
  SubmissionFiles,
  SubmissionViewer,
  FilesRows,
  PreviewMode,
  RceScreen,
  PrototypeState,
  ScanState,
  SubmitStage,
  UploadPhase,
} from './securityState'
import { useSurfaceTokens } from './appTheme'

// Review tool, not Canvas UI. Lives inside the template's Theme box (ThemeSwitcher children).
// It lets reviewers switch the pattern, the assignment screen and the state of the file under review.

type Props = {
  state: PrototypeState
  onChange: (patch: Partial<PrototypeState>) => void
  onSimulateUpload: () => void
  onReset: () => void
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const t = useSurfaceTokens()
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: t.space.sm, marginTop: t.space.lg }}>
      <Text weight="bold" size="small">
        {title}
      </Text>
      {children}
    </div>
  )
}

export default function SecurityReviewControls({ state, onChange, onSimulateUpload, onReset }: Props) {
  const t = useSurfaceTokens()
  const isUpload = state.pattern === 'upload'
  const isInbox = state.pattern === 'attachment'
  const isRce = state.pattern === 'rce'
  const isFiles = state.pattern === 'files'
  // The upload phase controls apply where a file is being added: the assignment before submit, the Inbox compose dialog.
  const showUploadControls = (isUpload && state.stage === 'before') || (isInbox && state.inboxScreen === 'compose') || (isRce && state.rceScreen === 'edit') || isFiles
  const gone = state.removedIds.includes('review')
  const fileExists = !gone && (isUpload
    ? state.stage === 'after' || state.uploadPhase === 'uploaded'
    : isInbox
      ? state.inboxScreen === 'sent' || (state.inboxScreen === 'compose' && state.uploadPhase === 'uploaded')
      : isRce || isFiles
        ? state.uploadPhase === 'uploaded'
        : true)
  const showSecondBlock =
    (isUpload && state.stage === 'before' && state.submissionFiles === 'several') ||
    (isInbox && state.inboxScreen === 'compose') ||
    (isRce && state.rceScreen === 'edit')
  return (
    <View as="div" margin="small 0 0 0">
      {/* Review tool only: keep the Theme box above an open dialog (the Inbox Compose Message modal), so the
          state can still be switched while the dialog is open. The dialog's own layer is below this value. */}
      <style>{'.theme-switcher { z-index: 20000 !important; }'}</style>
      <div style={{ borderTop: `${t.borderWidth} solid ${t.borderColor}`, paddingTop: t.space.md }}>
        <Text weight="bold">File security review</Text>
        <div>
          <Text size="x-small" color="secondary">
            Review tool only. Not Canvas UI.
          </Text>
        </div>

        <Section title="Pattern">
          <RadioInputGroup
            name="pattern"
            description={<ScreenReaderContent>Upload pattern</ScreenReaderContent>}
            size="small"
            value={state.pattern}
            onChange={(_e, value) => onChange({ pattern: value as PatternKey })}
          >
            {PATTERNS.map((p) => (
              <RadioInput key={p.value} value={p.value} label={`${p.label} (${p.surface})`} />
            ))}
          </RadioInputGroup>
        </Section>

        {isUpload && (
          <Section title="Assignment screen">
            <SegmentedControl
              label="Assignment screen"
              size="sm"
              value={state.stage}
              onChange={(value) => onChange({ stage: value as SubmitStage })}
              options={[
                { value: 'before', label: 'Before submit' },
                { value: 'after', label: 'After submit' },
              ]}
            />
            {state.stage === 'before' && (
              <>
                <Text size="x-small" color="secondary">
                  Files in the submission
                </Text>
                <SegmentedControl
                  label="Files in the submission"
                  size="sm"
                  value={state.submissionFiles}
                  onChange={(value) => onChange({ submissionFiles: value as SubmissionFiles })}
                  options={[
                    { value: 'one', label: 'One file' },
                    { value: 'several', label: 'Several files' },
                  ]}
                />
              </>
            )}
            {state.stage === 'after' && (
              <>
                <Text size="x-small" color="secondary">
                  Viewing as
                </Text>
                <SegmentedControl
                  label="Viewing as"
                  size="sm"
                  value={state.submissionViewer}
                  onChange={(value) => onChange({ submissionViewer: value as SubmissionViewer })}
                  options={[
                    { value: 'student', label: 'Student' },
                    { value: 'teacher', label: 'Teacher' },
                  ]}
                />
                <Text size="x-small" color="secondary">
                  New Attempt (existing attempt rules)
                </Text>
                <SegmentedControl
                  label="New Attempt"
                  size="sm"
                  value={state.newAttemptAllowed ? 'allowed' : 'no'}
                  onChange={(value) => onChange({ newAttemptAllowed: value === 'allowed' })}
                  options={[
                    { value: 'allowed', label: 'Allowed' },
                    { value: 'no', label: 'Not allowed' },
                  ]}
                />
                <Text size="x-small" color="secondary">
                  Document preview (existing behavior, separate from the security check). Shown only when the file is Available.
                </Text>
                <SegmentedControl
                  label="Document preview"
                  size="sm"
                  value={state.docPreview}
                  onChange={(value) => onChange({ docPreview: value as PreviewMode })}
                  options={[
                    { value: 'ready', label: 'Ready' },
                    { value: 'processing', label: 'Processing' },
                    { value: 'error', label: 'Error' },
                  ]}
                />
              </>
            )}
          </Section>
        )}

        {showUploadControls && (
          <Section title="Upload (existing Canvas behavior)">
            <SegmentedControl
              label="Upload progress"
              size="sm"
              value={state.uploadPhase}
              onChange={(value) => onChange({ uploadPhase: value as UploadPhase })}
              options={[
                { value: 'empty', label: 'Empty' },
                { value: 'uploading', label: 'Uploading' },
                { value: 'uploaded', label: 'Uploaded' },
              ]}
            />
            <Button size="small" onClick={onSimulateUpload}>
              Play sample upload
            </Button>
          </Section>
        )}

        {isInbox && (
          <Section title="Inbox screen">
            <SegmentedControl
              label="Inbox screen"
              size="sm"
              value={state.inboxScreen}
              onChange={(value) => onChange({ inboxScreen: value as InboxScreen })}
              options={[
                { value: 'compose', label: 'Compose' },
                { value: 'inbox', label: 'Inbox' },
                { value: 'sent', label: 'Sent message' },
              ]}
            />
            {state.inboxScreen === 'sent' && (
              <SegmentedControl
                label="Viewing as"
                size="sm"
                value={state.inboxViewer}
                onChange={(value) => onChange({ inboxViewer: value as InboxViewer })}
                options={[
                  { value: 'sender', label: 'Sender (Sent)' },
                  { value: 'recipient', label: 'Recipient (Inbox)' },
                ]}
              />
            )}
          </Section>
        )}

        {isRce && (
          <Section title="RCE screen">
            <SegmentedControl
              label="RCE screen"
              size="sm"
              value={state.rceScreen}
              onChange={(value) => onChange({ rceScreen: value as RceScreen })}
              options={[
                { value: 'edit', label: 'Editing' },
                { value: 'published', label: 'Published' },
              ]}
            />
            <Text size="x-small" color="secondary">
              {state.rceScreen === 'published'
                ? 'Change the file state below to see a file change after the content was published.'
                : 'Simplified stand-in for the Canvas editor: only the upload button and the file references work.'}
            </Text>
          </Section>
        )}

        {isFiles && (
          <Section title="Files screen">
            <Text size="x-small" color="secondary">
              Rows
            </Text>
            <SegmentedControl
              label="Rows"
              size="sm"
              value={state.filesRows}
              onChange={(value) => onChange({ filesRows: value as FilesRows })}
              options={[
                { value: 'mixed', label: 'Mixed states' },
                { value: 'single', label: 'One file' },
              ]}
            />
            <Text size="x-small" color="secondary">
              {state.filesRows === 'mixed'
                ? 'The other rows show fixed states. Field notes.pdf follows the state below.'
                : 'Only Field notes.pdf has a state, set below. The other rows are Available.'}
            </Text>
          </Section>
        )}

        <Section title="State of the file under review">
          <RadioInputGroup
            name="scanState"
            description={<ScreenReaderContent>File security state</ScreenReaderContent>}
            size="small"
            value={state.scanState}
            onChange={(_e, value) => onChange({ scanState: value as ScanState })}
          >
            {SCAN_STATES.map((s) => (
              <RadioInput key={s.value} value={s.value} label={s.label} disabled={!fileExists} />
            ))}
          </RadioInputGroup>
          {!fileExists && (
            <Text size="x-small" color="secondary">
              The security check starts after the upload completes.
            </Text>
          )}
        </Section>

        {showSecondBlock && (
          <Section title="Scenario">
            <Checkbox
              size="small"
              label="Also block Sample counts.pdf"
              checked={state.secondFileBlocked}
              onChange={() => onChange({ secondFileBlocked: !state.secondFileBlocked })}
            />
            <Text size="x-small" color="secondary">
              Shows a list of two flagged files in the confirmation dialog.
            </Text>
          </Section>
        )}

        <Section title="Review notes">
          <Checkbox
            size="small"
            label="Show open questions on the screen"
            checked={state.showNotes}
            onChange={() => onChange({ showNotes: !state.showNotes })}
          />
          <Button size="small" onClick={onReset}>
            Reset prototype
          </Button>
        </Section>
      </div>
    </View>
  )
}
