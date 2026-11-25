import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { TeamTodo, TodoPriority } from '../types'

function rowToTodo(row: any): TeamTodo {
  return {
    id:               row.id,
    teamId:           row.team_id,
    text:             row.text,
    creatorId:        row.creator_id,
    priority:         row.priority,
    isPersonal:       row.is_personal,
    isCompleted:      row.is_completed,
    completedAt:      row.completed_at ?? undefined,
    assignedRoles:    row.assigned_roles ?? [],
    assignedUserIds:  row.assigned_user_ids ?? [],
    dueDate:          row.due_date ?? undefined,
    createdAt:        row.created_at ?? '',
  }
}

export function useTeamTodos(teamId: string, userId: string) {
  const [todos, setTodos]       = useState<TeamTodo[]>([])
  const [isLoading, setLoading] = useState(true)

  useEffect(() => {
    if (!teamId) { setLoading(false); return }

    async function load() {
      setLoading(true)
      const { data } = await supabase
        .from('team_todos')
        .select('*')
        .eq('team_id', teamId)
        .order('created_at', { ascending: false })
      setTodos((data ?? []).map(rowToTodo))
      setLoading(false)
    }

    load()

    const channel = supabase.channel(`team_todos:${teamId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'team_todos',
          filter: `team_id=eq.${teamId}` }, () => load())
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [teamId])

  async function addTodo(opts: {
    text: string; priority: TodoPriority; isPersonal: boolean
    assignedRoles: string[]; assignedUserIds: string[]; dueDate?: string
  }) {
    await supabase.from('team_todos').insert({
      team_id:           teamId,
      creator_id:        userId,
      text:              opts.text,
      priority:          opts.priority,
      is_personal:       opts.isPersonal,
      assigned_roles:    opts.assignedRoles,
      assigned_user_ids: opts.assignedUserIds,
      due_date:          opts.dueDate ?? null,
      is_completed:      false,
      completed_at:      null,
    })
  }

  async function toggleTodo(todo: TeamTodo) {
    const isCompleted = !todo.isCompleted
    await supabase.from('team_todos').update({
      is_completed: isCompleted,
      completed_at: isCompleted ? new Date().toISOString() : null,
    }).eq('id', todo.id)
  }

  async function deleteTodo(todoId: string) {
    await supabase.from('team_todos').delete().eq('id', todoId)
  }

  return { todos, isLoading, addTodo, toggleTodo, deleteTodo }
}
