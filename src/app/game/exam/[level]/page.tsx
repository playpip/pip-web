import type { Metadata } from 'next'
import { ExamScreen } from '@/components/drills/ExamScreen'
import { EXAMS, examFor } from '@/lib/exams'

// Webb's exams, one a level of his course. Known config, so every route
// prerenders, and a level with no exam cannot be reached.
export const dynamicParams = false

export function generateStaticParams() {
  return EXAMS.map((exam) => ({ level: String(exam.level) }))
}

interface Props {
  params: Promise<{ level: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const exam = examFor(Number((await params).level))
  return { title: `${exam?.title} exam · Pip`, description: exam?.line }
}

export default async function Page({ params }: Props) {
  const exam = examFor(Number((await params).level))
  if (!exam) throw new Error('No exam at this level')
  return <ExamScreen exam={exam} />
}
