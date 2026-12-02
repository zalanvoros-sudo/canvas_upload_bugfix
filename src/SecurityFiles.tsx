import { useState } from 'react'
import {
  Breadcrumb,
  Button,
  Checkbox,
  IconButton,
  IconFolderLine,
  IconMoreLine,
  IconLinkLine,
  IconPlusLine,
  IconPublishSolid,
  IconSearchLine,
  IconTrashLine,
  IconDownloadLine,
  IconOffLine,
  IconUploadLine,
  IconXLine,
  Link,
  Menu,
  ProgressBar,
  ScreenReaderContent,
  Table,
  Text,
  TextInput,
} from '@instructure/ui/v11_7'
import DesktopWrapper from './DesktopWrapper'
import SecurityFileIcon from './SecurityFileIcon'
import SecurityFileStatus from './SecurityFileStatus'
import SecurityReviewNote from './SecurityReviewNote'
import SecuritySimulatedEmail from './SecuritySimulatedEmail'
import { FILE_UNDER_REVIEW, OPEN_NOTES, isInteractive, isProblem, securityHelp } from './securityState'
import type { FileVisibility, PrototypeActions, PrototypeState, SampleFile, ScanState } from './securityState'
import { useSurfaceTokens } from './appTheme'
import { SAMPLE_COURSE } from './sampleCourse'

// Pattern 4, File management. Surface: the Files page (Figma board "Files old and new": the new Files table
// with Name, Created, Last Modified, Modified By, Size, Status, Actions, the upload progress area and the
// selection toolbar).
//
// Files is a persistent surface, so the security state is a persistent file status, not an upload message.
// The same four shared states are used. Nothing new is invented.
//
// DECIDED: the existing Status column is the Canvas visibility of the file (Published, only available to
// students with the link, Unpublished). It is never a security status and its icon never changes because of
// the security state. The two are independent: a Published file can be Blocked, a link-only file can be
// Unable to verify.
// DECIDED: the security status sits in the Name cell, under the file name, only for Checking, Blocked and
// Unable to verify. Available rows are the normal existing row with no badge.
// DECIDED: a file that isn't Available can't be opened or downloaded (name, row menu Download, bulk Download).
// DECIDED: Blocked and Unable to verify keep Delete only (where permissions allow). Rename, Move to and Edit
// permissions are unavailable. Checking keeps all existing management actions. No Replace action: delete, then upload.
// The visibility icons are fixed per row, so the mixed list shows that visibility and security are independent.

const transparent = { background: 'transparent' }

const FILES_COURSE = {
  ...SAMPLE_COURSE,
  name: 'Field Biology 101',
  items: SAMPLE_COURSE.items.map((item) => ({ ...item, current: item.label === 'Files', unpublished: false })),
}

type Row = {
  id: string
  name: string
  kind: 'folder' | SampleFile['kind']
  size: string
  created: string
  modified: string
  by: string
  visibility: FileVisibility // existing Canvas status, independent of `state`
  state: ScanState
  review: boolean
}

// Synthetic sample rows. In "Mixed states" the other rows show fixed states so all four can be seen together.
function rowsFor(proto: PrototypeState): Row[] {
  const mixed = proto.filesRows === 'mixed'
  const by = 'Dr. Ana Moreno'
  const base = (r: Omit<Row, 'created' | 'modified' | 'by' | 'review'>): Row => ({
    ...r,
    created: 'Nov 12, 2026',
    modified: 'Nov 12, 2026',
    by,
    review: false,
  })
  const rows: Row[] = [
    { ...base({ id: 'folder', name: 'Field photos', kind: 'folder', size: '--', visibility: 'published', state: 'available' }) },
    base({ id: 'a', name: 'Lab report draft.docx', kind: 'doc', size: '86 KB', visibility: 'published', state: 'available' }),
    base({ id: 'b', name: 'Sample counts.pdf', kind: 'pdf', size: '1.2 MB', visibility: 'published', state: mixed ? 'blocked' : 'available' }),
    base({ id: 'c', name: 'Habitat survey.docx', kind: 'doc', size: '214 KB', visibility: 'link', state: mixed ? 'unableToVerify' : 'available' }),
    base({ id: 'd', name: 'Species list.csv', kind: 'other', size: '18 KB', visibility: 'unpublished', state: 'available' }),
  ]
  if (proto.uploadPhase === 'uploaded' && !proto.removedIds.includes('review')) {
    rows.push({
      id: FILE_UNDER_REVIEW.id,
      name: FILE_UNDER_REVIEW.name,
      kind: FILE_UNDER_REVIEW.kind,
      size: FILE_UNDER_REVIEW.size,
      created: 'Nov 14, 2026',
      modified: 'Nov 14, 2026',
      by,
      visibility: 'published',
      state: proto.scanState,
      review: true,
    })
  }
  return rows
}

// Existing Canvas upload area (Figma): file name, progress bar, cancel. This is the upload phase only.
function UploadArea({ proto, actions }: { proto: PrototypeState; actions: PrototypeActions }) {
  const t = useSurfaceTokens()
  if (proto.uploadPhase !== 'uploading') return null
  return (
    <div
      style={{
        border: `${t.borderWidth} dashed ${t.strokeBase}`,
        borderRadius: t.radiusMd,
        padding: t.space.lg,
        display: 'flex',
        alignItems: 'center',
        gap: t.space.lg,
      }}
    >
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: t.space.sm }}>
        <Text>{FILE_UNDER_REVIEW.name}</Text>
        <ProgressBar
          screenReaderLabel={`Uploading ${FILE_UNDER_REVIEW.name}`}
          valueNow={proto.uploadProgress}
          valueMax={100}
          size="x-small"
        />
      </div>
      <IconButton
        size="small"
        withBackground={false}
        withBorder={false}
        screenReaderLabel={`Cancel upload of ${FILE_UNDER_REVIEW.name}`}
        renderIcon={<IconXLine />}
        onClick={() => actions.removeFile('review')}
      />
    </div>
  )
}

// The existing Status column: the Canvas visibility of the file. Not a security status.
function VisibilityStatus({ visibility }: { visibility: FileVisibility }) {
  if (visibility === 'published') return <IconPublishSolid color="success" title="Published" />
  if (visibility === 'link') return <IconLinkLine title="Only available to students with link" />
  return <IconOffLine title="Unpublished" />
}

// Security status and its one-line explanation. Nothing for Available.
function SecurityStatus({ state }: { state: ScanState }) {
  const t = useSurfaceTokens()
  if (isInteractive(state)) return null
  const help = securityHelp(state)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: t.space.xs, alignItems: 'flex-start' }}>
      <SecurityFileStatus state={state} />
      {help && (
        <Text size="small" color="secondary">
          {help}
        </Text>
      )}
    </div>
  )
}

export default function SecurityFiles({ proto, actions }: { proto: PrototypeState; actions: PrototypeActions }) {
  const t = useSurfaceTokens()
  const [deleted, setDeleted] = useState<string[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const rows = rowsFor(proto).filter((r) => !deleted.includes(r.id))
  const selectedRows = rows.filter((r) => selected.includes(r.id))

  const removeRow = (r: Row) => {
    if (r.review) actions.removeFile('review')
    else setDeleted((d) => [...d, r.id])
    setSelected((s) => s.filter((id) => id !== r.id))
  }
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  const allSelected = rows.length > 0 && selectedRows.length === rows.length

  const downloadEnabled = selectedRows.length > 0 && selectedRows.every((r) => isInteractive(r.state))
  const deleteEnabled = selectedRows.length > 0

  return (
    <DesktopWrapper
      pageTitle="Files"
      breadcrumb={['Field Biology 101']}
      activeNav="Courses"
      course={FILES_COURSE}
      fullWidth
      actions={
        <div style={{ display: 'flex', gap: t.gapButtons, flexWrap: 'wrap' }}>
          <Button>All My Files</Button>
          <Button renderIcon={<IconPlusLine />}>Folder</Button>
          <Button color="primary" renderIcon={<IconUploadLine />} onClick={actions.simulateUpload}>
            Upload
          </Button>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: t.space.xl }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: t.space.xs }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: t.space.sm }}>
            <div style={{ flex: 1 }}>
              <TextInput
                renderLabel="Search files"
                placeholder="Search files..."
                renderBeforeInput={<IconSearchLine />}
              />
            </div>
            <Button>Search</Button>
          </div>
          <Text size="x-small" color="secondary">
            Enter at least 2 characters to search
          </Text>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: t.space.lg, flexWrap: 'wrap' }}>
          <Breadcrumb label="Folder path">
            <Breadcrumb.Link href="#">Field Biology 101</Breadcrumb.Link>
            <Breadcrumb.Link>Lab files</Breadcrumb.Link>
          </Breadcrumb>
          <div style={{ display: 'flex', alignItems: 'center', gap: t.space.sm }}>
            <Text size="small">{selectedRows.length} selected</Text>
            <IconButton
              screenReaderLabel="Download selected files"
              renderIcon={<IconDownloadLine />}
              interaction={downloadEnabled ? 'enabled' : 'disabled'}
            />
            <IconButton
              screenReaderLabel="Delete selected files"
              renderIcon={<IconTrashLine />}
              interaction={deleteEnabled ? 'enabled' : 'disabled'}
              onClick={() => selectedRows.forEach(removeRow)}
            />
          </div>
        </div>

        <UploadArea proto={proto} actions={actions} />

        <Table caption={() => 'Files'} themeOverride={transparent}>
          <Table.Head themeOverride={transparent}>
            <Table.Row themeOverride={transparent}>
              <Table.ColHeader id="select" themeOverride={transparent}>
                <Checkbox
                  label={<ScreenReaderContent>Select all files</ScreenReaderContent>}
                  checked={allSelected}
                  indeterminate={selectedRows.length > 0 && !allSelected}
                  onChange={() => setSelected(allSelected ? [] : rows.map((r) => r.id))}
                />
              </Table.ColHeader>
              <Table.ColHeader id="name" themeOverride={transparent}>
                Name
              </Table.ColHeader>
              <Table.ColHeader id="created" themeOverride={transparent}>
                Created
              </Table.ColHeader>
              <Table.ColHeader id="modified" themeOverride={transparent}>
                Last Modified
              </Table.ColHeader>
              <Table.ColHeader id="by" themeOverride={transparent}>
                Modified By
              </Table.ColHeader>
              <Table.ColHeader id="size" themeOverride={transparent}>
                Size
              </Table.ColHeader>
              <Table.ColHeader id="status" themeOverride={transparent}>
                Status
              </Table.ColHeader>
              <Table.ColHeader id="actions" themeOverride={transparent}>
                Actions
              </Table.ColHeader>
            </Table.Row>
          </Table.Head>
          <Table.Body themeOverride={transparent}>
            {rows.map((r) => {
              const open = isInteractive(r.state)
              // Blocked and Unable to verify: Delete only. Checking keeps the existing management actions.
              const manage = !isProblem(r.state)
              return (
                <Table.Row key={r.id} themeOverride={transparent}>
                  <Table.Cell themeOverride={transparent}>
                    <Checkbox
                      label={<ScreenReaderContent>Select {r.name}</ScreenReaderContent>}
                      checked={selected.includes(r.id)}
                      onChange={() => toggle(r.id)}
                    />
                  </Table.Cell>
                  <Table.Cell themeOverride={transparent}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: t.space.md }}>
                      {r.kind === 'folder' ? <IconFolderLine /> : <SecurityFileIcon kind={r.kind} />}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: t.space.xs, alignItems: 'flex-start' }}>
                        {/* Checking, Blocked and Unable to verify: visible, but not a link. */}
                        {open ? <Link href="#">{r.name}</Link> : <Text color="secondary">{r.name}</Text>}
                        <SecurityStatus state={r.state} />
                      </div>
                    </div>
                  </Table.Cell>
                  <Table.Cell themeOverride={transparent}>
                    <Text size="small">{r.created}</Text>
                  </Table.Cell>
                  <Table.Cell themeOverride={transparent}>
                    <Text size="small">{r.modified}</Text>
                  </Table.Cell>
                  <Table.Cell themeOverride={transparent}>
                    <Text size="small">{r.by}</Text>
                  </Table.Cell>
                  <Table.Cell themeOverride={transparent}>
                    <Text size="small">{r.size}</Text>
                  </Table.Cell>
                  <Table.Cell themeOverride={transparent}>
                    <VisibilityStatus visibility={r.visibility} />
                  </Table.Cell>
                  <Table.Cell themeOverride={transparent}>
                    <Menu
                      placement="bottom end"
                      trigger={
                        <IconButton
                          size="small"
                          withBackground={false}
                          withBorder={false}
                          screenReaderLabel={`Actions for ${r.name}`}
                          renderIcon={<IconMoreLine />}
                        />
                      }
                    >
                      <Menu.Item disabled={!open}>Download</Menu.Item>
                      <Menu.Item disabled={!manage}>Rename</Menu.Item>
                      <Menu.Item disabled={!manage}>Move to...</Menu.Item>
                      <Menu.Item disabled={!manage}>Edit permissions</Menu.Item>
                      <Menu.Item onSelect={() => removeRow(r)}>
                        Delete
                      </Menu.Item>
                    </Menu>
                  </Table.Cell>
                </Table.Row>
              )
            })}
          </Table.Body>
        </Table>

        <div style={{ display: 'flex', flexDirection: 'column', gap: t.space.sm }}>
          {rows
            .filter((r) => r.review && isProblem(r.state))
            .map((r) => (
              <SecuritySimulatedEmail
                key={r.id}
                show={proto.showNotes}
                state={r.state}
                fileName={r.name}
                subject={`${r.name} in Lab files could not be made available`}
                destination="Open Lab files in Field Biology 101"
              />
            ))}
          <SecurityReviewNote show={proto.showNotes}>{OPEN_NOTES.filesHandoff}</SecurityReviewNote>
          <SecurityReviewNote show={proto.showNotes}>{OPEN_NOTES.filesState}</SecurityReviewNote>
        </div>
      </div>
    </DesktopWrapper>
  )
}
