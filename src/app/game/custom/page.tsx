'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Splash } from '@/components/Splash'

/** The table builder's old address. It is the table settings at Play Bots now. */
export default function Page() {
  const router = useRouter()
  useEffect(() => router.replace('/game/bots'), [router])
  return <Splash />
}
