"use client"

import { ThemeProvider } from "@/components/theme-provider"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useState } from "react"

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        refetchOnMount: false,
        refetchOnReconnect: false,
        staleTime: 60000, // Increased to 60 seconds for better caching
        gcTime: 600000, // 10 minutes garbage collection
        retry: 1, // Only retry once on failure
        retryDelay: 500, // Reduced to 500ms for faster retries
        // Enable request deduplication
        structuralSharing: true,
  // Use placeholder data to prevent loading states
  placeholderData: (previousData: any) => previousData,
      },
      mutations: {
        retry: 0, // Don't retry mutations
        // Optimize mutation performance
        networkMode: 'online',
      },
    },
  }))

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
      >
        {children}
      </ThemeProvider>
    </QueryClientProvider>
  )
}


