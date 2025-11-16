"use client"

import { useMemo, useState, useEffect, useCallback, memo } from "react"
import { useQuery } from "@tanstack/react-query"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { modulesApi } from "@/lib/api"
import { useAuthStore } from "@/store/auth-store"
import { 
  Server, 
  Phone, 
  FolderKanban, 
  DollarSign, 
  TrendingUp, 
  Activity,
  Shield,
  LayoutDashboard
} from "lucide-react"
import dynamic from "next/dynamic"

// Lazy load heavy chart components
const ResponsiveContainer = dynamic<any>(() => import("recharts").then(mod => ({ default: (mod as any).ResponsiveContainer })), { ssr: false })
const AreaChart = dynamic<any>(() => import("recharts").then(mod => ({ default: (mod as any).AreaChart })), { ssr: false })
const Area = dynamic<any>(() => import("recharts").then(mod => ({ default: (mod as any).Area })), { ssr: false })
const BarChart = dynamic<any>(() => import("recharts").then(mod => ({ default: (mod as any).BarChart })), { ssr: false })
const Bar = dynamic<any>(() => import("recharts").then(mod => ({ default: (mod as any).Bar })), { ssr: false })
const CartesianGrid = dynamic<any>(() => import("recharts").then(mod => ({ default: (mod as any).CartesianGrid })), { ssr: false })
const XAxis = dynamic<any>(() => import("recharts").then(mod => ({ default: (mod as any).XAxis })), { ssr: false })
const YAxis = dynamic<any>(() => import("recharts").then(mod => ({ default: (mod as any).YAxis })), { ssr: false })
const Tooltip = dynamic<any>(() => import("recharts").then(mod => ({ default: (mod as any).Tooltip })), { ssr: false })

// Memoized stat card component for better performance
const StatCard = memo(({ stat, isEnabled }: { stat: any, isEnabled: boolean }) => {
  if (!isEnabled) return null
  const Icon = stat.icon
  
  return (
    <div
      className="card-3d"
      style={{ animationDelay: `${stat.delay}ms` }}
    >
      <Card className="card-3d-inner animate-3d-hover glow-on-hover border-0 shadow-xl overflow-hidden relative group">
        <div className={`absolute inset-0 bg-gradient-to-br ${stat.bgGradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 relative z-10">
          <CardTitle className="text-sm font-semibold">{stat.title}</CardTitle>
          <div className={`p-2 rounded-lg bg-gradient-to-br ${stat.gradient} shadow-lg`}>
            <Icon className="h-5 w-5 text-white icon-3d" />
          </div>
        </CardHeader>
        <CardContent className="relative z-10">
          <div className="flex items-baseline gap-2">
            <div className={`text-4xl font-bold bg-gradient-to-r ${stat.gradient} bg-clip-text text-transparent`}>
              {stat.value}
            </div>
            <TrendingUp className="h-5 w-5 text-green-500 float-animation" />
          </div>
          <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
            <Shield className="h-3 w-3" />
            Updated now
          </p>
        </CardContent>
      </Card>
    </div>
  )
})
StatCard.displayName = "StatCard"

export default function DashboardPage() {
  const { user, hasPermission } = useAuthStore()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])
  
  // Memoize navigation handler
  const handleNavigation = useCallback((path: string) => {
    window.location.href = path
  }, [])

  // Optimized queries with aggressive caching and placeholder data
  const { data: itAssets, isLoading: itAssetsLoading } = useQuery({
    queryKey: ["it-assets"],
    queryFn: () => modulesApi.listITAssets(),
    enabled: hasPermission("it_assets", "can_view") && mounted,
    staleTime: 60000, // Increased to 60 seconds
    gcTime: 600000, // 10 minutes
    refetchOnWindowFocus: false,
    placeholderData: (previousData) => previousData, // Keep previous data while loading
  })

  const { data: telecom, isLoading: telecomLoading } = useQuery({
    queryKey: ["telecom"],
    queryFn: () => modulesApi.listTelecom(),
    enabled: hasPermission("telecom", "can_view") && mounted,
    staleTime: 60000,
    gcTime: 600000,
    refetchOnWindowFocus: false,
    placeholderData: (previousData) => previousData,
  })

  const { data: projects, isLoading: projectsLoading } = useQuery({
    queryKey: ["projects"],
    queryFn: () => modulesApi.listProjects(),
    enabled: hasPermission("projects", "can_view") && mounted,
    staleTime: 60000,
    gcTime: 600000,
    refetchOnWindowFocus: false,
    placeholderData: (previousData) => previousData,
  })

  const { data: finance, isLoading: financeLoading } = useQuery({
    queryKey: ["finance"],
    queryFn: () => modulesApi.listFinance(),
    enabled: hasPermission("finance", "can_view") && mounted,
    staleTime: 60000,
    gcTime: 600000,
    refetchOnWindowFocus: false,
    placeholderData: (previousData) => previousData,
  })

  const stats = [
    { 
      title: "IT Assets", 
      value: Array.isArray(itAssets?.data) ? itAssets.data.length : (Array.isArray(itAssets) ? itAssets.length : 0), 
      icon: Server, 
      gradient: "from-blue-500 to-cyan-500",
      bgGradient: "from-blue-500/20 to-cyan-500/20",
      enabled: hasPermission("it_assets", "can_view"),
      delay: "0"
    },
    { 
      title: "Telecom", 
      value: Array.isArray(telecom?.data) ? telecom.data.length : (Array.isArray(telecom) ? telecom.length : 0), 
      icon: Phone, 
      gradient: "from-purple-500 to-pink-500",
      bgGradient: "from-purple-500/20 to-pink-500/20",
      enabled: hasPermission("telecom", "can_view"),
      delay: "100"
    },
    { 
      title: "Projects", 
      value: Array.isArray(projects?.data) ? projects.data.length : (Array.isArray(projects) ? projects.length : 0), 
      icon: FolderKanban, 
      gradient: "from-yellow-500 to-orange-500",
      bgGradient: "from-yellow-500/20 to-orange-500/20",
      enabled: hasPermission("projects", "can_view"),
      delay: "200"
    },
    { 
      title: "Finance", 
      value: Array.isArray(finance?.data) ? finance.data.length : (Array.isArray(finance) ? finance.length : 0), 
      icon: DollarSign, 
      gradient: "from-green-500 to-emerald-500",
      bgGradient: "from-green-500/20 to-emerald-500/20",
      enabled: hasPermission("finance", "can_view"),
      delay: "300"
    },
  ]

  const financeSeries = useMemo(()=> {
    const data = finance?.data
    // Ensure data is an array
    const arr = Array.isArray(data) ? data : (Array.isArray(finance) ? finance : [])
    if (!Array.isArray(arr)) return []
    
    // synthesize monthly totals from dates
    const map: Record<string, number> = {}
    arr.forEach((r: any) => {
      const key = (r.date || '').slice(0,7) || 'Unknown'
      map[key] = (map[key] || 0) + Number(r.amount || 0)
    })
    return Object.entries(map).sort(([a],[b])=> a.localeCompare(b)).map(([month, total])=> ({ month, total }))
  }, [finance])

  const assetByType = useMemo(()=> {
    const data = itAssets?.data
    // Ensure data is an array
    const arr = Array.isArray(data) ? data : (Array.isArray(itAssets) ? itAssets : [])
    if (!Array.isArray(arr)) return []
    
    const map: Record<string, number> = {}
    arr.forEach((a: any) => {
      const key = (a.type || 'unknown').toLowerCase()
      map[key] = (map[key] || 0) + 1
    })
    return Object.entries(map).map(([type, count])=> ({ type, count }))
  }, [itAssets])

  if (!mounted) return null

  return (
    <div className="space-y-8 p-6">
      {/* Header with animation */}
      <div className="slide-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold mb-2 flex items-center gap-3">
              <LayoutDashboard className="h-8 w-8 text-blue-500" />
              <span className="bg-gradient-to-r from-blue-500 to-cyan-500 bg-clip-text text-transparent">Dashboard</span>
            </h1>
            <p className="text-muted-foreground text-lg">
              Welcome, <span className="font-semibold text-primary">{user?.full_name || user?.username}</span>
            </p>
          </div>
        </div>
      </div>

      {/* KPI Cards with 3D effects - Optimized */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <StatCard key={stat.title} stat={stat} isEnabled={stat.enabled} />
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Finance Trend */}
        {hasPermission("finance","can_view") && (
          <Card className="animate-3d-hover border-0 shadow-xl glass-effect">
            <CardHeader className="border-b border-border/50">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-xl font-bold flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-green-500 icon-3d" />
                    Monthly Finance Totals
                  </CardTitle>
                  <CardDescription className="mt-1">Sum of amounts per month</CardDescription>
                </div>
                <div className="p-2 rounded-lg bg-gradient-to-br from-green-500 to-emerald-500">
                  <DollarSign className="h-5 w-5 text-white" />
                </div>
              </div>
            </CardHeader>
            <CardContent className="h-64 pt-6">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={financeSeries}>
                  <defs>
                    <linearGradient id="colorFinance" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--muted))" opacity={0.3} />
                  <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" />
                  <YAxis stroke="hsl(var(--muted-foreground))" />
                  <Tooltip 
                    contentStyle={{ 
                      background: 'hsl(var(--card))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }} 
                  />
                  <Area 
                    type="monotone" 
                    dataKey="total" 
                    stroke="#10b981" 
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#colorFinance)" 
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {/* Assets by Type */}
        {hasPermission("it_assets","can_view") && (
          <Card className="animate-3d-hover border-0 shadow-xl glass-effect">
            <CardHeader className="border-b border-border/50">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-xl font-bold flex items-center gap-2">
                    <Server className="h-5 w-5 text-blue-500 icon-3d" />
                    Assets by Type
                  </CardTitle>
                  <CardDescription className="mt-1">Distribution of asset categories</CardDescription>
                </div>
                <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500">
                  <Activity className="h-5 w-5 text-white" />
                </div>
              </div>
            </CardHeader>
            <CardContent className="h-64 pt-6">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={assetByType}>
                  <defs>
                    <linearGradient id="colorAssets" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.8}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--muted))" opacity={0.3} />
                  <XAxis dataKey="type" stroke="hsl(var(--muted-foreground))" />
                  <YAxis stroke="hsl(var(--muted-foreground))" />
                  <Tooltip 
                    contentStyle={{ 
                      background: 'hsl(var(--card))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }} 
                  />
                  <Bar 
                    dataKey="count" 
                    fill="url(#colorAssets)" 
                    radius={[8, 8, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Quick Actions with 3D effects */}
      <div>
        <h2 className="text-2xl font-bold mb-4">
          <span className="bg-gradient-to-r from-blue-500 to-cyan-500 bg-clip-text text-transparent">Quick Actions</span>
        </h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {hasPermission("it_assets","can_create") && (
            <Card 
              className="cursor-pointer animate-3d-hover glow-on-hover border-0 shadow-lg group overflow-hidden relative" 
              onClick={()=> handleNavigation('/dashboard/it-assets')}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 to-cyan-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
              <CardHeader className="relative z-10">
                <div className="flex items-center justify-between mb-2">
                  <Server className="h-8 w-8 text-blue-500 icon-3d" />
                </div>
                <CardTitle className="text-lg font-bold">Add Asset</CardTitle>
              </CardHeader>
              <CardContent className="relative z-10">
                <p className="text-sm text-muted-foreground">Create a new IT asset</p>
              </CardContent>
            </Card>
          )}
          {hasPermission("telecom","can_create") && (
            <Card 
              className="cursor-pointer animate-3d-hover glow-on-hover border-0 shadow-lg group overflow-hidden relative" 
              onClick={()=> handleNavigation('/dashboard/telecom')}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
              <CardHeader className="relative z-10">
                <div className="flex items-center justify-between mb-2">
                  <Phone className="h-8 w-8 text-purple-500 icon-3d" />
                </div>
                <CardTitle className="text-lg font-bold">Add Telecom</CardTitle>
              </CardHeader>
              <CardContent className="relative z-10">
                <p className="text-sm text-muted-foreground">Create a new telecom line</p>
              </CardContent>
            </Card>
          )}
          {hasPermission("projects","can_create") && (
            <Card 
              className="cursor-pointer animate-3d-hover glow-on-hover border-0 shadow-lg group overflow-hidden relative" 
              onClick={()=> handleNavigation('/dashboard/projects')}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-yellow-500/10 to-orange-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
              <CardHeader className="relative z-10">
                <div className="flex items-center justify-between mb-2">
                  <FolderKanban className="h-8 w-8 text-yellow-500 icon-3d" />
                </div>
                <CardTitle className="text-lg font-bold">New Project</CardTitle>
              </CardHeader>
              <CardContent className="relative z-10">
                <p className="text-sm text-muted-foreground">Start a new project</p>
              </CardContent>
            </Card>
          )}
          {hasPermission("finance","can_create") && (
            <Card 
              className="cursor-pointer animate-3d-hover glow-on-hover border-0 shadow-lg group overflow-hidden relative" 
              onClick={()=> handleNavigation('/dashboard/finance')}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-green-500/10 to-emerald-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
              <CardHeader className="relative z-10">
                <div className="flex items-center justify-between mb-2">
                  <DollarSign className="h-8 w-8 text-green-500 icon-3d" />
                </div>
                <CardTitle className="text-lg font-bold">Finance Record</CardTitle>
              </CardHeader>
              <CardContent className="relative z-10">
                <p className="text-sm text-muted-foreground">Record a transaction</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}


