"use client"

import { Suspense, useTransition, useMemo } from "react"
import { usePathname } from "next/navigation"
import { Sidebar } from "./sidebar"
import { Header } from "./header"
import { PageSkeleton } from "@/components/ui/page-loader"

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [isPending, startTransition] = useTransition()

  // Memoize sidebar to prevent re-renders and duplication
  const sidebarElement = useMemo(() => <Sidebar />, [])

  return (
    <div className="flex h-screen overflow-hidden">
      {sidebarElement}
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto p-6 relative">
          <Suspense fallback={<PageSkeleton />}>
            {isPending && (
              <div className="absolute inset-0 flex items-center justify-center bg-background/30 backdrop-blur-sm z-10 pointer-events-none">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            )}
            <div className={isPending ? "opacity-50" : "opacity-100 transition-opacity duration-200"}>
              {children}
            </div>
          </Suspense>
        </main>
      </div>
    </div>
  )
}


