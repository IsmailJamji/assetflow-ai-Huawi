"use client"

import { useState, useEffect } from "react"
import { useQuery, useMutation } from "@tanstack/react-query"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { permissionsApi, usersApi } from "@/lib/api"
import { useAuthStore } from "@/store/auth-store"
import { useToast } from "@/components/ui/use-toast"
import { Shield, Save } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"

const modules = [
  { id: "it_assets", label: "IT Assets" },
  { id: "telecom", label: "Telecom" },
  { id: "projects", label: "Projects" },
  { id: "finance", label: "Finance" },
  { id: "ai_assistant", label: "AI Assistant" },
]

const permissions = [
  { id: "can_view", label: "View" },
  { id: "can_edit", label: "Edit" },
  { id: "can_create", label: "Create" },
  { id: "can_delete", label: "Delete" },
]

export default function PermissionsPage() {
  const { user } = useAuthStore()
  const { toast } = useToast()
  const [selectedUser, setSelectedUser] = useState<number | null>(null)
  const [userPermissions, setUserPermissions] = useState<Record<string, Record<string, boolean>>>({})

  const { data: usersResponse, isLoading: usersLoading } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const response = await usersApi.list()
      // Backend returns array directly, not wrapped in data
      return Array.isArray(response.data) ? response.data : response.data?.data || []
    },
    enabled: user?.is_superuser || user?.role === "admin",
  })

  const users = usersResponse || []

  const { data: permissionsResponse, isLoading: permissionsLoading, refetch: refetchPermissions } = useQuery({
    queryKey: ["user-permissions", selectedUser],
    queryFn: async () => {
      if (!selectedUser) return []
      const response = await permissionsApi.getUserPermissions(selectedUser)
      // Backend returns array directly, not wrapped in data
      return Array.isArray(response.data) ? response.data : response.data?.data || []
    },
    enabled: !!selectedUser && (user?.is_superuser || user?.role === "admin"),
  })

  const permissionsData = permissionsResponse || []

  // Load permissions when user is selected or permissions data changes
  useEffect(() => {
    if (selectedUser && permissionsData.length > 0) {
      const perms: Record<string, Record<string, boolean>> = {}
      permissionsData.forEach((p: any) => {
        if (!perms[p.module]) perms[p.module] = {}
        if (p.can_view) perms[p.module]["can_view"] = true
        if (p.can_edit) perms[p.module]["can_edit"] = true
        if (p.can_create) perms[p.module]["can_create"] = true
        if (p.can_delete) perms[p.module]["can_delete"] = true
      })
      setUserPermissions(perms)
    } else if (selectedUser && permissionsData.length === 0) {
      // Reset permissions if no permissions found for this user
      setUserPermissions({})
    }
  }, [selectedUser, permissionsData])

  const saveMutation = useMutation({
    mutationFn: (data: any) => permissionsApi.create(data),
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Permissions saved successfully",
      })
      refetchPermissions()
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.response?.data?.detail || "Failed to save permissions",
        variant: "destructive",
      })
    },
  })

  const handlePermissionChange = (module: string, permission: string, checked: boolean) => {
    setUserPermissions((prev) => ({
      ...prev,
      [module]: {
        ...prev[module],
        [permission]: checked,
      },
    }))
  }

  const handleSave = async () => {
    if (!selectedUser) return

    // Save all permissions in sequence
    const promises = (Array.isArray(modules) ? modules : []).map((module) => {
      const modulePerms = userPermissions[module.id] || {}
      const hasAnyPermission = Object.values(modulePerms).some((v) => v)

      if (hasAnyPermission) {
        return permissionsApi.create({
          user_id: selectedUser,
          module: module.id,
          can_view: modulePerms.can_view || false,
          can_edit: modulePerms.can_edit || false,
          can_create: modulePerms.can_create || false,
          can_delete: modulePerms.can_delete || false,
        })
      }
      return Promise.resolve()
    })

    try {
      await Promise.all(promises)
      toast({
        title: "Success",
        description: "All permissions saved successfully",
      })
      refetchPermissions()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.response?.data?.detail || "Failed to save some permissions",
        variant: "destructive",
      })
    }
  }

  if (!(user?.is_superuser || user?.role === "admin")) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Admin access required.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <Shield className="h-7 w-7 text-amber-500" />
          <span className="bg-gradient-to-r from-amber-500 to-yellow-500 bg-clip-text text-transparent">Permissions</span>
        </h1>
        <p className="text-muted-foreground">Manage user permissions and access control</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Select User
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {usersLoading ? (
              <p className="text-sm text-muted-foreground text-center py-4">Loading users...</p>
            ) : users.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No users found</p>
            ) : (
              (Array.isArray(users) ? users : []).map((u: any) => (
                <Button
                  key={u.id}
                  variant={selectedUser === u.id ? "default" : "outline"}
                  className="w-full justify-start"
                  onClick={() => {
                    setSelectedUser(u.id)
                  }}
                >
                  {u.full_name || u.username} ({u.role})
                </Button>
              ))
            )}
          </CardContent>
        </Card>

        {selectedUser && (
          <Card>
            <CardHeader>
              <CardTitle>User Permissions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {permissionsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <p className="text-sm text-muted-foreground">Loading permissions...</p>
                </div>
              ) : (
                <>
                  {(Array.isArray(modules) ? modules : []).map((module) => (
                    <div key={module.id} className="space-y-2 p-3 border rounded-lg">
                      <p className="font-medium">{module.label}</p>
                      <div className="grid grid-cols-2 gap-2">
                        {(Array.isArray(permissions) ? permissions : []).map((perm) => (
                          <div key={perm.id} className="flex items-center space-x-2">
                            <Checkbox
                              id={`${module.id}-${perm.id}`}
                              checked={userPermissions[module.id]?.[perm.id] || false}
                              onCheckedChange={(checked: boolean | "indeterminate") =>
                                handlePermissionChange(module.id, perm.id, Boolean(checked))
                              }
                            />
                            <label
                              htmlFor={`${module.id}-${perm.id}`}
                              className="text-sm font-medium cursor-pointer"
                            >
                              {perm.label}
                            </label>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                  <Button onClick={handleSave} className="w-full" disabled={saveMutation.isPending}>
                    <Save className="mr-2 h-4 w-4" />
                    {saveMutation.isPending ? "Saving..." : "Save Permissions"}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}

