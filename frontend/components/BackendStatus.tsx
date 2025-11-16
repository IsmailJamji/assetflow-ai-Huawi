"use client"

import { useState, useEffect } from "react"
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { checkBackendHealth } from "@/lib/api"

export function BackendStatus() {
  const [status, setStatus] = useState<"checking" | "online" | "offline">("checking")
  const [lastCheck, setLastCheck] = useState<Date>(new Date())

  useEffect(() => {
    const checkStatus = async () => {
      setStatus("checking")
      const isHealthy = await checkBackendHealth()
      setStatus(isHealthy ? "online" : "offline")
      setLastCheck(new Date())
    }

    // Check immediately
    checkStatus()

    // Check every 10 seconds
    const interval = setInterval(checkStatus, 10000)

    return () => clearInterval(interval)
  }, [])

  if (status === "online") {
    return null // Don't show anything if backend is online
  }

  return (
    <Alert variant={status === "offline" ? "destructive" : "default"} className="mb-4">
      {status === "checking" ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : status === "offline" ? (
        <AlertCircle className="h-4 w-4" />
      ) : (
        <CheckCircle2 className="h-4 w-4" />
      )}
      <AlertTitle>
        {status === "checking" 
          ? "Checking backend status..." 
          : status === "offline"
          ? "Backend Server Offline"
          : "Backend Server Online"}
      </AlertTitle>
      <AlertDescription>
        {status === "offline" && (
          <>
            The backend server is not reachable. Please ensure it's running on{" "}
            <code className="text-xs bg-muted px-1 py-0.5 rounded">http://localhost:8077</code>
            <br />
            <span className="text-xs mt-2 block">
              Start it by running: <code className="bg-muted px-1 py-0.5 rounded">quick-start.bat</code> or{" "}
              <code className="bg-muted px-1 py-0.5 rounded">backend\start-backend-robust.bat</code>
            </span>
          </>
        )}
  {status === "checking" && "Verifying connection to backend server..."}
      </AlertDescription>
    </Alert>
  )
}


