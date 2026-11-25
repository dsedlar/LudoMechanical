import { useEffect, useState } from 'react'
import {
  collection, query, where, onSnapshot,
  addDoc, updateDoc, deleteDoc, doc, serverTimestamp,
} from 'firebase/firestore'
import { db } from '../firebase'
import type { TeamTodo, TodoPriority } from '../types'

function toIso(val: any): string {
  if (!val) return ''
  if (typeof val === 'string') return val
  if (val?.toDate) return val.toDate().toISOString()
  if (val instanceof Date) return val.toISOString()
  return String(val)
}

export function useTeamTodos(teamId: string, userId: string) {
  const [todos, setTodos]       = useState<TeamTodo[]>([])
  const [isLoading, setLoading] = useState(true)

  useEffect(() => {
    if (!teamId) { setLoading(false); return }
    const q = query(collection(db, 'teamTodos'), where('teamId', '==', teamId))
    const unsub = onSnapshot(q, snap => {
      const all = snap.docs.map(d => ({
        id: d.id,
        ...d.data(),
        createdAt:   toIso((d.data() as any).createdAt),
        completedAt: toIso((d.data() as any).completedAt) || undefined,
        dueDate:     toIso((d.data() as any).dueDate) || undefined,
      }) as TeamTodo)
      setTodos(all)
      setLoading(false)
    }, () => setLoading(false))
    return unsub
  }, [teamId])

  async function addTodo(opts: {
    text: string; priority: TodoPriority; isPersonal: boolean
    assignedRoles: string[]; assignedUserIds: string[]; dueDate?: string
  }) {
    await addDoc(collection(db, 'teamTodos'), {
      teamId,
      creatorId: userId,
      text: opts.text,
      priority: opts.priority,
      isPersonal: opts.isPersonal,
      assignedRoles: opts.assignedRoles,
      assignedUserIds: opts.assignedUserIds,
      dueDate: opts.dueDate ?? null,
      isCompleted: false,
      completedAt: null,
      createdAt: serverTimestamp(),
    })
  }

  async function toggleTodo(todo: TeamTodo) {
    const isCompleted = !todo.isCompleted
    await updateDoc(doc(db, 'teamTodos', todo.id), {
      isCompleted,
      completedAt: isCompleted ? new Date().toISOString() : null,
    })
  }

  async function deleteTodo(todoId: string) {
    await deleteDoc(doc(db, 'teamTodos', todoId))
  }

  return { todos, isLoading, addTodo, toggleTodo, deleteTodo }
}
