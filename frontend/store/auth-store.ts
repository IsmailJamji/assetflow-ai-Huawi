import { create } from "zustand"
import { persist, createJSONStorage } from "zustand/middleware"

interface User {
  id: number
  email: string
  username: string
  full_name?: string
  role: string
  is_active: boolean
  is_superuser: boolean
  permissions?: Record<string, any>
}

interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  setAuth: (user: User, token: string) => void
  setUser: (user: User) => void
  logout: () => void
  hasPermission: (module: string, permission: string) => boolean
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      
      setAuth: (user, token) => {
        localStorage.setItem("access_token", token)
        set({ user, token, isAuthenticated: true })
      },
      
      setUser: (user) => set({ user }),
      
      logout: () => {
        localStorage.removeItem("access_token")
        set({ user: null, token: null, isAuthenticated: false })
      },
      
      hasPermission: (module: string, permission: string) => {
        const { user } = get()
        if (!user) return false
        
        // Superuser or admin always has all permissions
  const rawSuper = (user as any).is_superuser
  const isSuperuser = rawSuper === true || String(rawSuper) === "true" || rawSuper === 1
  const isAdmin = String(user.role).toLowerCase() === "admin"
        
        if (isSuperuser || isAdmin) {
          return true
        }
        
        // Check explicit permissions
        return user.permissions?.[module]?.[permission] === true
      },
    }),
    {
      name: "auth-storage",
      storage: createJSONStorage(() => localStorage),
    }
  )
)

