import { IconCodeLine, IconDocumentLine, IconPaperclipLine, IconPdfLine } from '@instructure/ui/v11_7'
import type { SampleFile } from './securityState'

// File type icon shared by the upload patterns. A paperclip while the upload is running, then the type icon.
export default function SecurityFileIcon({
  kind,
  uploading,
  size,
}: {
  kind: SampleFile['kind']
  uploading?: boolean
  size?: 'x-small' | 'small' | 'medium' | 'large' | 'x-large'
}) {
  if (uploading) return <IconPaperclipLine size={size} />
  if (kind === 'pdf') return <IconPdfLine size={size} />
  if (kind === 'doc') return <IconDocumentLine size={size} />
  return <IconCodeLine size={size} />
}
