"use client"

import { useState, useEffect } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useParams, useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { modulesApi, filesApi } from "@/lib/api"
import { useAuthStore } from "@/store/auth-store"
import { useToast } from "@/components/ui/use-toast"
import { ArrowLeft, Save, X, Image as ImageIcon } from "lucide-react"

export default function EditAssetPage() {
  const params = useParams()
  const router = useRouter()
  const assetId = parseInt(params.id as string)
  const { hasPermission } = useAuthStore()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const { data: assetResponse, isLoading } = useQuery({
    queryKey: ["it-assets", assetId],
    queryFn: async () => {
      const response = await modulesApi.getITAsset(assetId)
      return response.data || response
    },
    enabled: hasPermission("it_assets", "can_view") && !isNaN(assetId),
  })

  const asset = assetResponse

  const [formData, setFormData] = useState<any>({
    name: "",
    status: "",
    type: "",
    manufacture: "",
    model: "",
    host_name: "",
    serial_number: "",
    owner_name: "",
    company: "",
    post_activity: "",
    purchase_date: "",
    purchase_price: "",
    warranty_date: "",
    accessories: [],
    specs: { RAM: "", CPU: "", Storage: "", OS: "" },
    image_url: "",
    custom_fields: {},
  })

  const [accessoryInput, setAccessoryInput] = useState("")

  useEffect(() => {
    if (asset) {
      setFormData({
        name: asset.name || "",
        status: asset.status || "",
        type: asset.type || "",
        manufacture: asset.manufacture || "",
        model: asset.model || "",
        host_name: asset.host_name || "",
        serial_number: asset.serial_number || "",
        owner_name: asset.owner_name || "",
        company: asset.company || "",
        post_activity: asset.post_activity || "",
        purchase_date: asset.purchase_date || "",
        purchase_price: asset.purchase_price || "",
        warranty_date: asset.warranty_date || "",
        accessories: asset.accessories || [],
        specs: asset.specs || { RAM: "", CPU: "", Storage: "", OS: "" },
        image_url: asset.image_url || "",
        custom_fields: asset.custom_fields || {},
      })
    }
  }, [asset])

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => modulesApi.updateITAsset(id, data),
    onSuccess: () => {
      toast({ title: "✅ Updated", description: "Asset updated successfully" })
      queryClient.invalidateQueries({ queryKey: ["it-assets"] })
      router.push(`/dashboard/it-assets/${assetId}`)
    },
    onError: (error: any) => {
      toast({ 
        title: "Update Failed", 
        description: error.response?.data?.detail || "Failed to update asset", 
        variant: "destructive" 
      })
    }
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!hasPermission("it_assets", "can_edit")) {
      toast({ 
        title: "Permission Denied", 
        description: "You don't have permission to edit assets", 
        variant: "destructive" 
      })
      return
    }

    const submitData = {
      ...formData,
      purchase_price: formData.purchase_price ? parseFloat(formData.purchase_price) : null,
    }
    updateMutation.mutate({ id: assetId, data: submitData })
  }

  const addAccessory = () => {
    if (accessoryInput.trim()) {
      setFormData({
        ...formData,
        accessories: [...(formData.accessories || []), accessoryInput.trim()]
      })
      setAccessoryInput("")
    }
  }

  const removeAccessory = (index: number) => {
    setFormData({
      ...formData,
      accessories: formData.accessories.filter((_: any, i: number) => i !== index)
    })
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      const response = await filesApi.upload(file, `Asset image for ${formData.name}`)
      setFormData({ ...formData, image_url: response.data.url || response.data.file_path })
      toast({ title: "Image uploaded", description: "Image uploaded successfully" })
    } catch (error: any) {
      toast({ 
        title: "Upload failed", 
        description: error.response?.data?.detail || "Failed to upload image", 
        variant: "destructive" 
      })
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Loading asset...</p>
      </div>
    )
  }

  if (!asset) {
    return (
      <div className="space-y-4">
        <Button variant="outline" onClick={() => router.push("/dashboard/it-assets")}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to Assets
        </Button>
        <Card>
          <CardContent className="py-8">
            <p className="text-center text-muted-foreground">Asset not found</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!hasPermission("it_assets", "can_edit")) {
    return (
      <div className="space-y-4">
        <Button variant="outline" onClick={() => router.push(`/dashboard/it-assets/${assetId}`)}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
        <Card>
          <CardContent className="py-8">
            <p className="text-center text-muted-foreground">You don't have permission to edit this asset</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const typeOptions = ["laptop", "desktop", "printer", "router", "switch", "Personal Printers", "tablet", "camera"]
  const statusOptions = ["in use", "available", "retired", "maintenance", "repair"]

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={() => router.push(`/dashboard/it-assets/${assetId}`)}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back
          </Button>
          <h1 className="text-3xl font-bold">Edit Asset</h1>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Basic Information */}
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="name">Asset Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="type">Type</Label>
                  <Select value={formData.type} onValueChange={(value) => setFormData({ ...formData, type: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {typeOptions.map((type) => (
                        <SelectItem key={type} value={type}>{type}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="post_activity">Status</Label>
                  <Select value={formData.post_activity} onValueChange={(value) => setFormData({ ...formData, post_activity: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      {statusOptions.map((status) => (
                        <SelectItem key={status} value={status}>{status}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="manufacture">Manufacturer</Label>
                  <Input
                    id="manufacture"
                    value={formData.manufacture}
                    onChange={(e) => setFormData({ ...formData, manufacture: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="model">Model</Label>
                  <Input
                    id="model"
                    value={formData.model}
                    onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="serial_number">Serial Number</Label>
                <Input
                  id="serial_number"
                  value={formData.serial_number}
                  onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="host_name">Host Name</Label>
                <Input
                  id="host_name"
                  value={formData.host_name}
                  onChange={(e) => setFormData({ ...formData, host_name: e.target.value })}
                />
              </div>
            </CardContent>
          </Card>

          {/* Ownership & Assignment */}
          <Card>
            <CardHeader>
              <CardTitle>Ownership & Assignment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="owner_name">Owner Name</Label>
                <Input
                  id="owner_name"
                  value={formData.owner_name}
                  onChange={(e) => setFormData({ ...formData, owner_name: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="company">Company/Department</Label>
                <Input
                  id="company"
                  value={formData.company}
                  onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                />
              </div>
            </CardContent>
          </Card>

          {/* Financial Information */}
          <Card>
            <CardHeader>
              <CardTitle>Financial Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="purchase_price">Purchase Price</Label>
                <Input
                  id="purchase_price"
                  type="number"
                  step="0.01"
                  value={formData.purchase_price}
                  onChange={(e) => setFormData({ ...formData, purchase_price: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="purchase_date">Purchase Date</Label>
                  <Input
                    id="purchase_date"
                    type="date"
                    value={formData.purchase_date}
                    onChange={(e) => setFormData({ ...formData, purchase_date: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="warranty_date">Warranty Date</Label>
                  <Input
                    id="warranty_date"
                    type="date"
                    value={formData.warranty_date}
                    onChange={(e) => setFormData({ ...formData, warranty_date: e.target.value })}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Technical Specifications */}
          <Card>
            <CardHeader>
              <CardTitle>Technical Specifications</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="ram">RAM</Label>
                <Input
                  id="ram"
                  value={formData.specs.RAM}
                  onChange={(e) => setFormData({ 
                    ...formData, 
                    specs: { ...formData.specs, RAM: e.target.value } 
                  })}
                  placeholder="e.g., 16GB DDR4"
                />
              </div>
              <div>
                <Label htmlFor="cpu">CPU</Label>
                <Input
                  id="cpu"
                  value={formData.specs.CPU}
                  onChange={(e) => setFormData({ 
                    ...formData, 
                    specs: { ...formData.specs, CPU: e.target.value } 
                  })}
                  placeholder="e.g., Intel Core i7-11800H"
                />
              </div>
              <div>
                <Label htmlFor="storage">Storage</Label>
                <Input
                  id="storage"
                  value={formData.specs.Storage}
                  onChange={(e) => setFormData({ 
                    ...formData, 
                    specs: { ...formData.specs, Storage: e.target.value } 
                  })}
                  placeholder="e.g., 512GB SSD"
                />
              </div>
              <div>
                <Label htmlFor="os">Operating System</Label>
                <Input
                  id="os"
                  value={formData.specs.OS}
                  onChange={(e) => setFormData({ 
                    ...formData, 
                    specs: { ...formData.specs, OS: e.target.value } 
                  })}
                  placeholder="e.g., Windows 11 Pro"
                />
              </div>
            </CardContent>
          </Card>

          {/* Accessories */}
          <Card>
            <CardHeader>
              <CardTitle>Accessories</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Input
                  value={accessoryInput}
                  onChange={(e) => setAccessoryInput(e.target.value)}
                  onKeyPress={(e) => e.key === "Enter" && (e.preventDefault(), addAccessory())}
                  placeholder="Add accessory"
                />
                <Button type="button" onClick={addAccessory}>Add</Button>
              </div>
              {formData.accessories && formData.accessories.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {formData.accessories.map((acc: string, idx: number) => (
                    <Badge key={idx} variant="secondary" className="flex items-center gap-1">
                      {acc}
                      <button
                        type="button"
                        onClick={() => removeAccessory(idx)}
                        className="ml-1 hover:text-destructive"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Image */}
          <Card>
            <CardHeader>
              <CardTitle>Asset Image</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {formData.image_url && (
                <div>
                  <img 
                    src={formData.image_url} 
                    alt={formData.name} 
                    className="w-full h-48 object-cover rounded-lg border"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none"
                    }}
                  />
                </div>
              )}
              <div>
                <Label htmlFor="image_url">Image URL</Label>
                <Input
                  id="image_url"
                  value={formData.image_url}
                  onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                  placeholder="Enter image URL"
                />
              </div>
              <div>
                <Label htmlFor="image_upload">Or Upload Image</Label>
                <Input
                  id="image_upload"
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex items-center justify-end gap-4 mt-6">
          <Button type="button" variant="outline" onClick={() => router.push(`/dashboard/it-assets/${assetId}`)}>
            Cancel
          </Button>
          <Button type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? "Saving..." : (
              <>
                <Save className="mr-2 h-4 w-4" /> Save Changes
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}

