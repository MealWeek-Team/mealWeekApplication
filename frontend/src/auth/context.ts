import { createContext } from 'react'

export type User = { id: string; name: string; email: string; role: 'user' | 'admin' }

export type AuthValue = {
  user: User | null
  loading: boolean
  registerWithPassword: (name: string, email: string, password: string) => Promise<User>
  loginWithGoogle: (credential: string) => Promise<void>
  loginWithPassword: (email: string, password: string) => Promise<User>
  signOut: () => void
}

export const AuthContext = createContext<AuthValue | null>(null)