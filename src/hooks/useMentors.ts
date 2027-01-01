import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export interface Mentor { player_id: string; coach_id: string; coach_name: string }

/** Who mentors whom. Staff see every row; a player sees only their own. */
export function useMentors() {
  const [mentors, setMentors] = useState<Mentor[]>([])
  useEffect(() => {
    supabase.from('player_mentors').select('player_id,coach_id,coach_name')
      .then(({ data }) => setMentors((data ?? []) as Mentor[]))
  }, [])
  return mentors
}
