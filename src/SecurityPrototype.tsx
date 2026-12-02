import { Button, IconEditLine, Text } from '@instructure/ui/v11_7'
import DesktopWrapper from './DesktopWrapper'
import SecurityFiles from './SecurityFiles'
import SecurityInbox from './SecurityInbox'
import SecurityRce from './SecurityRce'
import SecuritySubmission from './SecuritySubmission'
import { SAMPLE_COURSE } from './sampleCourse'
import { PATTERNS } from './securityState'
import type { PrototypeActions, PrototypeState } from './securityState'
import { useAppThemeKey } from './appTheme'

// The prototype page: one wrapper, the screen for the selected pattern inside it.
// Local state only (no router). Stage 1 builds the Assignment submission structure.
// The other three patterns are placeholders until their stages.

const ASSIGNMENT_COURSE = {
  ...SAMPLE_COURSE,
  name: 'Field Biology 101',
  items: SAMPLE_COURSE.items.map((item) => ({ ...item, current: item.label === 'Assignments' })),
}

export default function SecurityPrototype({ proto, actions }: { proto: PrototypeState; actions: PrototypeActions }) {
  const modern = useAppThemeKey() !== 'legacy'
  const pattern = PATTERNS.find((p) => p.value === proto.pattern)!

  if (proto.pattern === 'attachment') return <SecurityInbox proto={proto} actions={actions} />

  if (proto.pattern === 'files') return <SecurityFiles proto={proto} actions={actions} />

  if (proto.pattern === 'rce') {
    const editing = proto.rceScreen === 'edit'
    return (
      <DesktopWrapper
        pageTitle={editing ? 'Edit Assignment' : 'Lab report 2'}
        breadcrumb={['Field Biology 101', 'Assignments']}
        activeNav="Courses"
        course={ASSIGNMENT_COURSE}
        fullWidth={false}
        actions={
          editing ? undefined : (
            <Button renderIcon={<IconEditLine />} onClick={actions.rceEdit}>
              Edit
            </Button>
          )
        }
      >
        <SecurityRce proto={proto} actions={actions} />
      </DesktopWrapper>
    )
  }

  if (proto.pattern !== 'upload') {
    return (
      <DesktopWrapper
        pageTitle={pattern.surface}
        breadcrumb={modern ? ['Home'] : []}
        activeNav={modern ? 'Courses' : 'Dashboard'}
        fullWidth={false}
      >
        <Text as="p">
          {pattern.label} ({pattern.surface}) is built in a later stage. Switch the pattern in the review panel.
        </Text>
      </DesktopWrapper>
    )
  }

  return (
    <DesktopWrapper
      pageTitle="Lab report 2"
      breadcrumb={['Field Biology 101', 'Assignments']}
      activeNav="Courses"
      course={ASSIGNMENT_COURSE}
      fullWidth={false}
      description="Submit your field notes and lab report for this assignment."
    >
      <SecuritySubmission proto={proto} actions={actions} />
    </DesktopWrapper>
  )
}
