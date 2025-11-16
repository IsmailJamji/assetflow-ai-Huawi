"use client"

import { useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { modulesApi } from "@/lib/api"
import { useAuthStore } from "@/store/auth-store"
import { ListTodo } from "lucide-react"

export default function TasksPage() {
  const { hasPermission } = useAuthStore()
  const [formData, setFormData] = useState<any>({ name: "", description: "", status: "", assignee_id: "", project_id: "" })

  const { data: tasks, refetch } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => modulesApi.listTasks(),
    enabled: hasPermission("projects", "can_view"),
    staleTime: 30000, // Cache for 30 seconds
    gcTime: 300000, // Keep in cache for 5 minutes
    refetchOnWindowFocus: false, // Disabled to reduce unnecessary requests
  })

  const createMutation = useMutation({
    mutationFn: (data:any)=> modulesApi.createTask(data),
    onSuccess: ()=> { setFormData({ name: "" }); refetch() }
  })

  if (!hasPermission("projects", "can_view")) {
    return <div className="flex items-center justify-center h-64"><p className="text-muted-foreground">You don't have permission to access this module.</p></div>
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <ListTodo className="h-7 w-7 text-teal-500" />
            <span className="bg-gradient-to-r from-teal-500 to-cyan-500 bg-clip-text text-transparent">Tasks</span>
          </h1>
          <p className="text-muted-foreground">Manage tasks separately from projects</p>
        </div>
      </div>

      {hasPermission("projects", "can_create") && (
        <Card>
          <CardHeader>
            <CardTitle>Create Task</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e)=>{ e.preventDefault(); createMutation.mutate(formData) }} className="grid grid-cols-5 gap-3">
              <div className="col-span-2"><label className="text-sm">Name</label><Input value={formData.name} onChange={(e)=> setFormData({...formData, name: e.target.value})} required/></div>
              <div className="col-span-2"><label className="text-sm">Description</label><Input value={formData.description} onChange={(e)=> setFormData({...formData, description: e.target.value})}/></div>
              <div><label className="text-sm">Status</label><Input value={formData.status} onChange={(e)=> setFormData({...formData, status: e.target.value})}/></div>
              <div><label className="text-sm">Assignee ID</label><Input value={formData.assignee_id} onChange={(e)=> setFormData({...formData, assignee_id: e.target.value})}/></div>
              <div><label className="text-sm">Project ID</label><Input value={formData.project_id} onChange={(e)=> setFormData({...formData, project_id: e.target.value})}/></div>
              <div className="col-span-5"><Button type="submit" className="bg-green-600 hover:bg-green-700 text-white">Create</Button></div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>All Tasks</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-2">
            {Array.isArray(tasks?.data) && tasks.data.length > 0 ? tasks.data.map((t:any)=> (
              <div key={t.id} className="flex items-center justify-between border rounded p-3">
                <div>
                  <div className="font-medium">{t.name}</div>
                  <div className="text-sm text-muted-foreground">{t.status} • Project #{t.project_id} • Assignee #{t.assignee_id}</div>
                </div>
              </div>
            )) : <p className="text-muted-foreground">No tasks</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}







