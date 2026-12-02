import { Text } from '@instructure/ui/v11_7'
import { useSurfaceTokens } from './appTheme'

// A review annotation that marks an open question where it affects the design.
// Prototype only, never Canvas UI. Hidden when "Review notes" is off.
export default function SecurityReviewNote({ show, children }: { show: boolean; children: React.ReactNode }) {
  const t = useSurfaceTokens()
  if (!show) return null
  return (
    <div
      role="note"
      style={{
        border: `${t.borderWidth} dashed ${t.strokeBase}`,
        borderRadius: t.radiusMd,
        padding: t.paddingCardMd,
        background: t.containerColor,
      }}
    >
      <Text size="small" weight="bold">
        Review note{' '}
      </Text>
      <Text size="small">{children}</Text>
    </div>
  )
}
