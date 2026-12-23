'use client'

// A question from the lesson that was tapped, in the lesson's own words: the
// shortest one Webb asks with cards on the table. Loaded on its own, so nobody
// else's page carries the course.

import { LessonPicture } from '@/components/membership/Pictures'
import { Stage } from '@/components/membership/Stage'
import { LESSONS, tappedLesson } from '@/config/lessons'

export function TappedLesson({ search }: { search: string }) {
  const lesson = tappedLesson(search) ?? LESSONS.find((l) => l.membersOnly)
  const beat = lesson?.beats
    .filter((b) => b.ask && b.scene)
    .toSorted((a, b) => a.say.length - b.say.length)[0]
  if (!beat?.scene || !beat.ask) return null
  return (
    <Stage className="p-4">
      <LessonPicture
        sample={{
          say: beat.say,
          hole: [...beat.scene.hero],
          board: [...(beat.scene.board ?? [])],
          ask: beat.ask.prompt,
        }}
      />
    </Stage>
  )
}
