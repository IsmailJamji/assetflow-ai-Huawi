"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import { useAuthStore } from "@/store/auth-store"
import { memo, useMemo, useEffect, useCallback } from "react"
import {
  LayoutDashboard,
  Server,
  Phone,
  FolderKanban,
  DollarSign,
  Bot,
  Users,
  LogOut,
  Settings,
  ListTodo,
  Sparkles,
  Zap,
  Shield,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { CurrencySelector } from "@/components/CurrencySelector"

const menuItems = [
  { icon: LayoutDashboard, label: "Dashboard", href: "/dashboard", module: null, gradient: "from-blue-500 to-cyan-500" },
  { icon: Server, label: "IT Assets", href: "/dashboard/it-assets", module: "it_assets", gradient: "from-blue-500 to-indigo-500" },
  { icon: Phone, label: "Telecom", href: "/dashboard/telecom", module: "telecom", gradient: "from-purple-500 to-pink-500" },
  { icon: FolderKanban, label: "Projects", href: "/dashboard/projects", module: "projects", gradient: "from-yellow-500 to-orange-500" },
  { icon: ListTodo, label: "Tasks", href: "/dashboard/tasks", module: "projects", gradient: "from-teal-500 to-cyan-500" },
  { icon: DollarSign, label: "Finance", href: "/dashboard/finance", module: "finance", gradient: "from-green-500 to-emerald-500" },
  { icon: Bot, label: "AI Assistant", href: "/dashboard/ai-assistant", module: "ai_assistant", gradient: "from-violet-500 to-purple-500" },
  { icon: Users, label: "Users", href: "/dashboard/users", module: "user_management", gradient: "from-rose-500 to-pink-500" },
  { icon: Shield, label: "Permissions", href: "/dashboard/permissions", module: "user_management", gradient: "from-amber-500 to-yellow-500" },
  { icon: Settings, label: "Settings", href: "/dashboard/settings", module: "user_management", gradient: "from-slate-500 to-gray-500" },
]

// Memoized menu item component for better performance with instant navigation
const MenuItem = memo(({ item, isActive, index, router }: { item: any, isActive: boolean, index: number, router: any }) => {
  const Icon = item.icon
  
  const handleMouseEnter = () => {
    // Aggressively prefetch on hover
    router.prefetch(item.href)
  }
  
  return (
    <Link
      href={item.href}
      onMouseEnter={handleMouseEnter}
      className={cn(
        "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 relative cursor-pointer w-full",
        "hover:bg-accent/50 active:scale-95",
        isActive
          ? `bg-gradient-to-r ${item.gradient} text-white shadow-lg`
          : "text-muted-foreground hover:text-accent-foreground"
      )}
      style={{ animationDelay: `${index * 30}ms` }}
      prefetch={true}
    >
      <div className={cn(
        "p-1.5 rounded-md transition-all duration-200 flex-shrink-0",
        isActive
          ? "bg-white/20 backdrop-blur-sm"
          : `bg-gradient-to-br ${item.gradient} opacity-0 group-hover:opacity-100`
      )}>
        <Icon className={cn(
          "h-4 w-4 icon-3d transition-transform duration-200",
          isActive ? "text-white" : "text-muted-foreground group-hover:text-white"
        )} />
      </div>
      <span className="relative z-10 flex-1">{item.label}</span>
      {isActive && (
        <div className="absolute right-2 top-1/2 -translate-y-1/2">
          <div className="w-2 h-2 rounded-full bg-white/80 pulse-glow" />
        </div>
      )}
    </Link>
  )
})
MenuItem.displayName = "MenuItem"

export const Sidebar = memo(function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout, hasPermission } = useAuthStore()
  const isAdmin = user?.is_superuser || user?.role === "admin"

  // Memoize visible items to prevent recalculation
  const visibleItems = useMemo(() => {
    if (!user) return []
    
    return menuItems.filter((item) => {
      // Dashboard is always visible
      if (!item.module) return true
      
      // User management requires admin
      if (item.module === "user_management") return isAdmin
      
      // For other modules, check permissions
      try {
        const hasAccess = hasPermission(item.module, "can_view")
        // If permission check returns false but user is admin, allow access
        if (!hasAccess && isAdmin) return true
        return hasAccess
      } catch (error) {
        // If permission check fails, allow access for admin, deny for others
        return isAdmin
      }
    })
  }, [isAdmin, user?.id, hasPermission]) // Include hasPermission but it should be stable

  // Aggressively prefetch all routes for instant navigation
  useEffect(() => {
    // Prefetch all visible routes immediately
    visibleItems.forEach((item) => {
      // Use setTimeout to avoid blocking initial render
      setTimeout(() => {
        router.prefetch(item.href)
      }, 0)
    })
  }, [router, visibleItems])

  return (
    <div className="flex h-screen w-64 flex-col border-r bg-card/80 glass-effect shadow-2xl">
      {/* Header */}
      <div className="p-6 border-b border-border/50">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500 to-purple-500 shadow-lg">
            <Zap className="h-5 w-5 text-white icon-3d" />
          </div>
          <h2 className="text-xl font-bold gradient-text">AssetFlow AI</h2>
        </div>
          <p className="text-xs text-muted-foreground">
            {user?.email}
          </p>
      </div>

      {/* Navigation - Optimized */}
      <nav className="flex-1 space-y-2 p-4 overflow-y-auto">
        {visibleItems.length > 0 ? (
          visibleItems.map((item, index) => (
            <MenuItem 
              key={item.href} 
              item={item} 
              isActive={pathname === item.href || (pathname?.startsWith(item.href + '/') && item.href !== '/dashboard')} 
              index={index}
              router={router}
            />
          ))
        ) : (
          <div className="text-sm text-muted-foreground p-4">
            No menu items available. Check your permissions.
          </div>
        )}
      </nav>

      {/* Currency Selector */}
      <div className="border-t border-border/50 p-4">
        <div className="mb-3">
          <CurrencySelector />
        </div>
        <Button
          variant="ghost"
          className="w-full justify-start group hover:bg-destructive/10 hover:text-destructive transition-all duration-300"
          onClick={logout}
        >
          <div className="p-1.5 rounded-md bg-gradient-to-br from-red-500 to-rose-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300 mr-2">
            <LogOut className="h-4 w-4 text-white icon-3d" />
          </div>
          <span className="font-medium">Logout</span>
        </Button>
      </div>
    </div>
  )
})


