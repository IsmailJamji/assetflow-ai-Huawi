"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { authApi } from "@/lib/api"
import { useAuthStore } from "@/store/auth-store"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useToast } from "@/components/ui/use-toast"
import { BackendStatus } from "@/components/BackendStatus"

export default function LoginPage() {
  const router = useRouter()
  const { setAuth } = useAuthStore()
  const { toast } = useToast()
  const { register, handleSubmit, formState: { errors } } = useForm()
  const [loading, setLoading] = useState(false)

  const onSubmit = async (data: any) => {
    try {
      setLoading(true)
      console.log("Attempting login for:", data.email)
      
      // Check backend health before attempting login
      const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8077"
      let healthCheckPassed = false
      
      try {
        const healthResponse = await fetch(`${API_URL}/health`, {
          method: "GET",
          signal: AbortSignal.timeout(3000),
        })
        healthCheckPassed = healthResponse.ok
      } catch (e) {
        console.warn("Health check failed:", e)
      }
      
      if (!healthCheckPassed) {
        throw new Error("Backend server is not reachable. Please ensure the backend is running on http://localhost:8077")
      }
      
      const response = await authApi.login(data.email, data.password)
      console.log("Login API response:", response)
      
      if (!response || !response.data || !response.data.access_token) {
        throw new Error("Invalid response from server")
      }
      
      const token = response.data.access_token
      console.log("Login successful, token received")
      
      // Store token immediately
      localStorage.setItem("access_token", token)
      
      // Get user info with explicit token
      try {
        const userResponse = await authApi.getMe()
        console.log("User info response:", userResponse)
        const user = userResponse.data
        
        if (!user) {
          throw new Error("Failed to get user information")
        }
        
        console.log("User info retrieved:", user)
        
        // Set auth state (token already stored above)
        setAuth(user, token)
        router.push("/dashboard")
        
        toast({
          title: "Success",
          description: "Logged in successfully",
        })
      } catch (meError: any) {
        console.error("Error getting user info:", meError)
        // Token might be valid but /me endpoint failed
        // Still redirect to dashboard
        setAuth({ email: data.email } as any, token)
        router.push("/dashboard")
        toast({
          title: "Warning",
          description: "Logged in but could not fetch user details",
        })
      }
    } catch (error: any) {
      console.error("Login error:", error)
      console.error("Error response:", error?.response)
      console.error("Error message:", error?.message)
      console.error("Error code:", error?.code)
      
      let errorMessage = "Login failed"
      if (error?.response?.data?.detail) {
        errorMessage = error.response.data.detail
      } else if (error?.message) {
        errorMessage = error.message
      } else if (error?.code === "ERR_NETWORK" || error?.code === "ECONNREFUSED" || error?.backendUnreachable) {
        errorMessage = "Cannot connect to backend server. Please ensure the backend is running on http://localhost:8077. You can start it by running 'quick-start.bat' or 'backend\\start-backend-robust.bat'"
      } else if (!error?.response) {
        errorMessage = "Network error - backend server may not be running. Please check if the backend is started."
      }
      
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-6">
        {/* App Name at Top */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-purple-500 to-pink-500 bg-clip-text text-transparent">
            AssetFlow AI
          </h1>
        </div>

        {/* Backend Status */}
        <BackendStatus />

        {/* Login Card - Centered */}
        <Card className="mx-auto">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold">Login</CardTitle>
            <CardDescription className="text-center">
              Enter your credentials to access the system
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label htmlFor="email" className="text-sm font-medium">
                  Email
                </label>
                <Input
                  id="email"
                  type="email"
                  {...register("email", { required: "Email is required" })}
                  className="mt-1"
                />
                {errors.email && (
                  <p className="text-sm text-destructive mt-1">
                    {errors.email.message as string}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="password" className="text-sm font-medium">
                  Password
                </label>
                <Input
                  id="password"
                  type="password"
                  {...register("password", { required: "Password is required" })}
                  className="mt-1"
                />
                {errors.password && (
                  <p className="text-sm text-destructive mt-1">
                    {errors.password.message as string}
                  </p>
                )}
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Logging in..." : "Login"}
              </Button>
              <div className="text-center text-sm">
                Don't have an account?{" "}
                <Link href="/register" className="text-primary hover:underline">
                  Register
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

