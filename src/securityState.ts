// Shared model for the file security prototype (SEC-23463, net-new uploads only).
// Prototype only: no real scanning. The reviewer picks the state in the review panel.
//
// Uploading and security checking are two separate phases. Upload progress is existing Canvas
// behavior (`UploadPhase`). The security result (`ScanState`) only exists once the upload is complete.
//
// DECIDED (all patterns)
// - Checking does not block the parent workflow once the upload has completed (Submit, Send, Save and
//   Save and Publish proceed). The file itself is only opened, downloaded or previewed when Available.
// - Blocked and Unable to verify get their own status and explanation. Access is denied for both.
//   Recovery is another file, or a later new upload where that makes sense. Re-checking the same
//   uploaded file and automatic retry are out of scope.
// - Parent action with a file that is ALREADY Blocked or Unable to verify: the flagged files are named,
//   and the user chooses "continue without these files" or goes back. Nothing is dropped silently.
// - The uploader gets an email about a final failure (Blocked, Unable to verify), linking to the right
//   Canvas view. The prototype simulates it. The status also stays visible on screen.

export type ScanState = 'checking' | 'available' | 'blocked' | 'unableToVerify'

export const SCAN_STATES: { value: ScanState; label: string }[] = [
  { value: 'checking', label: 'Checking' },
  { value: 'available', label: 'Available' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'unableToVerify', label: 'Unable to verify' },
]

// The four upload patterns from the Figma board.
export type PatternKey = 'upload' | 'attachment' | 'rce' | 'files'

export const PATTERNS: { value: PatternKey; label: string; surface: string }[] = [
  { value: 'upload', label: 'Upload component', surface: 'Assignment submission' },
  { value: 'attachment', label: 'Attachment', surface: 'Inbox' },
  { value: 'rce', label: 'RCE file upload', surface: 'Assignment or Page RCE' },
  { value: 'files', label: 'File management', surface: 'Files' },
]

// Assignment submission: before the student submits, or the submitted attempt.
export type SubmitStage = 'before' | 'after'
// Assignment submission: a submission with only the file under review, or with several files.
export type SubmissionFiles = 'one' | 'several'
export type SubmissionViewer = 'student' | 'teacher'

// Existing upload behavior, shown only as context for the security phase.
export type UploadPhase = 'empty' | 'uploading' | 'uploaded'

// Existing document preview behavior (Canvas shows these while it processes a submitted document).
// This is NOT the security check. It only applies once the file is Available.
export type PreviewMode = 'ready' | 'processing' | 'error'

// Attachment pattern, Inbox: the compose dialog, the inbox with no new message, or the sent message.
export type InboxScreen = 'compose' | 'inbox' | 'sent'
// Who looks at the sent message: the sender (Sent mailbox) or the recipient (Inbox mailbox).
export type InboxViewer = 'sender' | 'recipient'

// RCE pattern (Assignment description): the editor, or the saved content.
export type RceScreen = 'edit' | 'published'

// Files pattern: one file under review, or a mix of states across rows.
export type FilesRows = 'mixed' | 'single'

// The existing Canvas Files visibility (Status column). Independent of the security state.
export type FileVisibility = 'published' | 'link' | 'unpublished'

// Every action the prototype screens can trigger. Built in App.tsx.
export type PrototypeActions = {
  simulateUpload: () => void // pick a file: upload progress runs, then the file is Checking
  removeFile: (id: string) => void // remove a file from the current surface (review file: id 'review')
  submit: (excludeIds?: string[]) => void // Assignment submission: Submit, optionally without the listed files
  newAttempt: () => void // Assignment submission: New Attempt
  compose: () => void // Inbox: open a new message
  cancelCompose: () => void // Inbox: close the dialog without sending
  send: (excludeIds?: string[]) => void // Inbox: Send, optionally without the listed attachments
  rceEdit: () => void // RCE: open the saved content for editing
  rceSave: (publish: boolean, excludeIds?: string[]) => void // RCE: Save or Save and Publish
  rceCancel: () => void // RCE: leave the editor without saving
}

// Everything the review panel controls. Lives in App.tsx and is passed down.
export type PrototypeState = {
  pattern: PatternKey
  stage: SubmitStage
  uploadPhase: UploadPhase
  uploadProgress: number // 0 to 100, only while uploadPhase is 'uploading'
  scanState: ScanState // the state of the one file under review (Field notes.pdf)
  // Scenario: Sample counts.pdf is Blocked too, so a flagged-file list with two names can be seen.
  secondFileBlocked: boolean
  // Files removed from the current surface (Sample counts.pdf and so on), or left out of a parent action.
  removedIds: string[]
  docPreview: PreviewMode // existing document preview behavior, separate from the security state
  showNotes: boolean // review annotations (open questions, simulated email), prototype only
  // Assignment submission
  submissionFiles: SubmissionFiles
  submissionViewer: SubmissionViewer
  // Scenario: the existing Canvas attempt and due date rules allow a new attempt, or not.
  newAttemptAllowed: boolean
  // Attachment pattern, Inbox
  inboxScreen: InboxScreen
  inboxViewer: InboxViewer
  // RCE pattern
  rceScreen: RceScreen
  rcePublished: boolean // the saved content was published (Save and Publish) or only saved (Save)
  // Files pattern
  filesRows: FilesRows // mixed: other rows show fixed states so all four are visible together
}

export const INITIAL_PROTOTYPE_STATE: PrototypeState = {
  pattern: 'upload',
  stage: 'before',
  uploadPhase: 'uploaded',
  uploadProgress: 60,
  scanState: 'checking',
  secondFileBlocked: false,
  removedIds: [],
  docPreview: 'ready',
  showNotes: true,
  submissionFiles: 'several',
  submissionViewer: 'student',
  newAttemptAllowed: true,
  inboxScreen: 'compose',
  inboxViewer: 'sender',
  rceScreen: 'edit',
  rcePublished: true,
  filesRows: 'mixed',
}

// A file is only opened, downloaded or previewed once the check has passed.
export const isInteractive = (state: ScanState) => state === 'available'
// Blocked and Unable to verify are the final failures: access denied, the uploader is emailed.
export const isProblem = (state: ScanState) => state === 'blocked' || state === 'unableToVerify'

// Synthetic sample data only.
export type SampleFile = { id: string; name: string; size: string; kind: 'pdf' | 'doc' | 'other' }

export const FILE_UNDER_REVIEW: SampleFile = { id: 'review', name: 'Field notes.pdf', size: '412 KB', kind: 'pdf' }

export const OTHER_FILES: SampleFile[] = [
  { id: 'a', name: 'Lab report draft.docx', size: '86 KB', kind: 'doc' },
  { id: 'b', name: 'Sample counts.pdf', size: '1.2 MB', kind: 'pdf' },
]

// The state of one sample file on the Assignment, Inbox and RCE surfaces.
export const stateOf = (proto: PrototypeState, fileId: string): ScanState =>
  fileId === FILE_UNDER_REVIEW.id ? proto.scanState : fileId === 'b' && proto.secondFileBlocked ? 'blocked' : 'available'

// Removes files from the surface, or leaves them out of a parent action (Submit, Send, Save).
// `uploadPhase` is unchanged: 'empty' still means "nothing was added yet".
export function withRemoved(p: PrototypeState, ids: string[]): PrototypeState {
  return { ...p, removedIds: [...p.removedIds, ...ids.filter((id) => !p.removedIds.includes(id))] }
}

// User-facing wording. PLACEHOLDER: the exact Blocked wording and how much to reveal are open Product and
// Security decisions. Keep every string here so it is easy to swap.
// `help` is for the person who can fix it (uploader, author). `neutral` is for people who can't (a recipient,
// a teacher, a reader of published content): the state and what it means, no recovery action.
export const COPY = {
  checking: { label: 'Checking', help: 'Checking this file. It can’t be opened yet.', neutral: 'Checking this file. It can’t be opened yet.' },
  blocked: {
    label: 'Blocked',
    help: 'This file can’t be opened or downloaded. Upload a different file.',
    neutral: 'This file can’t be opened or downloaded.',
  },
  unableToVerify: {
    label: 'Unable to verify',
    help: 'This file couldn’t be checked and can’t be opened. Upload a different file, or try uploading it again later.',
    neutral: 'This file couldn’t be checked, so it can’t be opened.',
  },
} as const

// The one-line explanation under a file name for the person who can fix it. Null when Available.
export const securityHelp = (state: ScanState): string | null => (state === 'available' ? null : COPY[state].help)
// The same for everybody else.
export const neutralHelp = (state: ScanState): string | null => (state === 'available' ? null : COPY[state].neutral)

// Inbox wording. PLACEHOLDER, like COPY.
export const INBOX_COPY = {
  // Sent message, sender: a sent message can't be edited, so the fix is a new message with another file.
  sentSender: {
    checking: COPY.checking.help,
    blocked: 'This file can’t be opened or downloaded. To replace it, send a new message with another file.',
    unableToVerify:
      'This file couldn’t be checked and can’t be opened. To replace it, send a new message with another file, or try again later.',
  },
  // Sent message, recipient: only what the state means.
  sentRecipient: {
    checking: COPY.checking.neutral,
    blocked: COPY.blocked.neutral,
    unableToVerify: COPY.unableToVerify.neutral,
  },
} as const

// RCE wording. PLACEHOLDER, like COPY. Published content is read by people who can't recover the file.
export const RCE_COPY = {
  // Existing Canvas warning when Save is used while an upload is still running (wording from Canvas).
  uploadingWarning: 'Content is still being uploaded, if you continue it will not be embedded properly.',
  published: {
    checking: COPY.checking.neutral,
    blocked: COPY.blocked.neutral,
    unableToVerify: COPY.unableToVerify.neutral,
  },
} as const

// Existing Canvas preview wording (from the Figma reference). Kept apart from the security wording.
export const PREVIEW_COPY = {
  processing: 'Document is still processing. This can take a few minutes.',
  error: 'Error while processing or retrieving the document',
} as const

// Simulated email to the uploader (synthetic address). PLACEHOLDER wording.
export const EMAIL_TO = 'sam.rivera@example.edu'
export const emailBody = (state: ScanState, fileName: string) =>
  state === 'blocked'
    ? `${fileName} was blocked by a security check. It can’t be opened or downloaded.`
    : `${fileName} couldn’t be checked. It can’t be opened or downloaded.`

// Review notes: where an open question changes the design. Shown only when "Review notes" is on.
// Every note names the owner: Product, Security or Engineering.
export const OPEN_NOTES = {
  email:
    'Simulated. Open (Product and Security): other recipients such as the teacher, other channels, the wording and how much security detail the email reveals.',
  // Assignment submission
  submitRequirements:
    'Developer review (Engineering): the existing submission requirements (required file types, minimum files) must be evaluated against the files that remain. The prototype models only “at least one file”.',
  previewProcessing:
    'Open (Engineering): whether document preview processing starts while a file is Checking. Decided: while the file is unavailable, the security status replaces the preview’s processing and error messages.',
  assignmentAfter:
    'Open (Engineering): how a scan-state change reaches an attempt that was already submitted, for the student, the teacher and grading views. Open (Product): whether a replacement after the due date needs more than the existing attempt and due date rules.',
  teacherAccess:
    'Open (Security): whether a teacher or admin can open a Blocked file. For now the teacher sees the name and the status, with no way to open or download it.',
  // Inbox
  inboxRecipient:
    'Open (Product): whether the recipient is notified, and what else they are told, when an attachment becomes unavailable. For now they see the file name and the status in the message.',
  inboxState:
    'Open (Engineering): how a scan-state change reaches a message that was already sent, in both the Sent and the Inbox mailbox.',
  // RCE
  rcePublish:
    'Open (Product and Security): whether Publish may be allowed while keeping a known-unavailable file reference. For now Save and Save and Publish offer to continue without the listed files, or to go back to the editor.',
  rceSaveUploading:
    'Existing Canvas behavior, not changed by this work: Save while content is still uploading shows a warning. The user can cancel and wait, or continue. A file that has not finished uploading may not be embedded properly.',
  rceUploadingSaved:
    'Existing Canvas behavior: the file had not finished uploading when the content was saved, so it may not be embedded properly. It is not shown here as a file reference. This is the upload phase, not the security check.',
  rceState:
    'Open (Engineering): how a scan-state change reaches content that is already saved or published, including after the author has left the page. Change the file state in the review panel to compare.',
  // Files
  filesHandoff:
    'Developer review (Engineering): check that the scan status and the access restriction stay in force during Rename, Move to and Edit permissions while a file is Checking, and that none of them makes the file openable.',
  filesState:
    'Open (Engineering): how a scan-state change reaches a Files page that is already open. Here the row and its actions change in place when you change the state in the review panel.',
} as const
