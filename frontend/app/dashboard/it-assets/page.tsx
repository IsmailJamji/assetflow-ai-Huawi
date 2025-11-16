"use client"

import { useMemo, useRef, useState, useEffect } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { modulesApi, filesApi, extractErrorMessage } from "@/lib/api"
import { useAuthStore } from "@/store/auth-store"
import { useToast } from "@/components/ui/use-toast"
import { useRouter } from "next/navigation"
import { Plus, Server, Edit, Trash2, Filter, Upload, Download, Image as ImageIcon, Eye, CheckCircle2, Loader2, X } from "lucide-react"
import Image from "next/image"

export default function ITAssetsPage() {
  const { hasPermission, user } = useAuthStore()
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const router = useRouter()
  const [showForm, setShowForm] = useState(false)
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
  const [customKey, setCustomKey] = useState("")
  const [customValue, setCustomValue] = useState("")
  const [filters, setFilters] = useState({ type: "", manufacture: "", year: "" })
  const [selected, setSelected] = useState<number[]>([])
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const importInputRef = useRef<HTMLInputElement | null>(null)
  const [aiProcessing, setAiProcessing] = useState(false)
  const [imageUploadState, setImageUploadState] = useState<"idle" | "uploading" | "uploaded" | "error">("idle")
  const [imagePreview, setImagePreview] = useState<string>("")

  // Reset form and image state when form is closed/opened
  const handleToggleForm = () => {
    if (showForm) {
      // Reset form data
      setFormData({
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
      // Clean up preview URL
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview)
        setImagePreview("")
      }
      setImageUploadState("idle")
    }
    setShowForm(!showForm)
  }

  const typeOptions = [
    "laptop","desktop","printers","routers","switch","Personal Printers","tablets","cameras"
  ]
  const accessoriesOptions = ["Mouse","adapter","Screen","keyboard","headphone"]

  // Component to handle asset thumbnail with URL conversion
  const AssetThumbnail = ({ imageUrl, assetName }: { imageUrl?: string; assetName?: string }) => {
    const [url, setUrl] = useState<string>(imageUrl || "")

    useEffect(() => {
      if (!imageUrl) {
        setUrl("")
        return
      }

      // Check if URL is a download endpoint (needs conversion to presigned URL)
      const downloadUrlPattern = /\/api\/v1\/files\/(\d+)\/download/
      const match = imageUrl.match(downloadUrlPattern)
      
      if (match) {
        // Extract file ID and load as blob with auth
        const fileId = parseInt(match[1])
        const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8077"
        const downloadUrl = `${apiBaseUrl}/api/v1/files/${fileId}/download`
        
        // Get auth token
        const token = localStorage.getItem('access_token') || ''
        const headers: HeadersInit = {}
        if (token) {
          headers['Authorization'] = `Bearer ${token}`
        }
        
        // Fetch as blob with authentication
        fetch(downloadUrl, { 
          credentials: 'include',
          headers: headers
        })
          .then(res => {
            if (!res.ok) {
              return res.text().then(text => {
                console.error("Thumbnail fetch error:", res.status, text.substring(0, 100))
                throw new Error(`HTTP error! status: ${res.status}`)
              })
            }
            return res.blob()
          })
          .then(blob => {
            if (blob && blob.size > 0) {
              const blobUrl = URL.createObjectURL(blob)
              setUrl(blobUrl)
            } else {
              throw new Error("Empty blob received")
            }
          })
          .catch(err => {
            console.error("Failed to load thumbnail as blob:", err)
            // Fallback: try presigned URL
            filesApi.getUrl(fileId)
              .then((response) => {
                if (response?.data?.url) {
                  setUrl(response.data.url)
                } else {
                  setUrl("")
                }
              })
              .catch(() => {
                setUrl("")
              })
          })
      } else {
        // Already a presigned URL or external URL, use as-is
        setUrl(imageUrl)
      }
      
      // Cleanup blob URL on unmount or when imageUrl changes
      return () => {
        if (url && url.startsWith('blob:')) {
          URL.revokeObjectURL(url)
        }
      }
    }, [imageUrl])

    return (
      <div className="relative w-12 h-12 rounded-md overflow-hidden border bg-muted flex-shrink-0">
        {url ? (
          <>
            <img
              src={url}
              alt={assetName || "Asset"}
              className="w-full h-full object-cover"
              onError={(e) => {
                // Hide image on error to show fallback icon
                e.currentTarget.style.display = "none"
                const fallback = e.currentTarget.nextElementSibling as HTMLElement
                if (fallback) fallback.style.display = "flex"
              }}
            />
            <div className="absolute inset-0 flex items-center justify-center hidden">
              <Server className="h-6 w-6 text-muted-foreground" />
            </div>
          </>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <Server className="h-6 w-6 text-muted-foreground" />
          </div>
        )}
      </div>
    )
  }

  const { data: assets, refetch, isLoading } = useQuery({
    queryKey: ["it-assets"],
    queryFn: () => modulesApi.listITAssets(),
    enabled: hasPermission("it_assets", "can_view"),
    staleTime: 60000, // Increased to 60 seconds
    gcTime: 600000, // 10 minutes
    refetchOnWindowFocus: false,
    refetchOnMount: false, // Don't refetch on mount if data exists
    placeholderData: (previousData) => previousData,
  })

  const createMutation = useMutation({
    mutationFn: (data: any) => modulesApi.createITAsset(data),
    onSuccess: () => {
      toast({
        title: "Success",
        description: "IT Asset created successfully",
      })
      // Invalidate and refetch
      queryClient.invalidateQueries({ queryKey: ["it-assets"] })
      refetch()
      // Clean up preview URL
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview)
        setImagePreview("")
      }
      setImageUploadState("idle")
      setShowForm(false)
      setFormData({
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
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.response?.data?.detail || "Failed to create asset",
        variant: "destructive",
      })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => {
      console.log("Deleting asset with ID:", id)
      return modulesApi.deleteITAsset(id)
    },
    onSuccess: (data, deletedId) => {
      console.log("Delete successful for asset ID:", deletedId, data)
      toast({ 
        title: "✅ Deleted", 
        description: `IT Asset deleted successfully`,
        duration: 3000
      })
      setSelected((prev) => prev.filter(id => id !== deletedId))
      // Force refresh the asset list
      queryClient.invalidateQueries({ queryKey: ["it-assets"] })
      queryClient.removeQueries({ queryKey: ["it-assets"] })
      refetch()
    },
    onError: (error: any) => {
      console.error("Delete error:", error)
      toast({ 
        title: "Delete Failed", 
        description: error.response?.data?.detail || error.message || "Failed to delete asset. Please check console for details.", 
        variant: "destructive",
        duration: 5000
      })
    }
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) =>
      modulesApi.updateITAsset(id, data),
    onSuccess: () => {
      toast({
        title: "Success",
        description: "IT Asset updated successfully",
      })
      queryClient.invalidateQueries({ queryKey: ["it-assets"] })
      refetch()
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.response?.data?.detail || "Failed to update asset",
        variant: "destructive",
      })
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (hasPermission("it_assets", "can_create")) {
      createMutation.mutate(formData)
    }
  }

  // Optimized filtering with early returns
  const filteredAssets = useMemo(() => {
    const data = assets?.data
    // Ensure data is an array
    const all = Array.isArray(data) ? data : (Array.isArray(assets) ? assets : [])
    if (!Array.isArray(all) || !all.length) return []
    
    const typeFilter = filters.type?.toLowerCase().trim() || ""
    const manFilter = filters.manufacture?.toLowerCase().trim() || ""
    const yearFilter = filters.year?.trim() || ""
    
    if (!typeFilter && !manFilter && !yearFilter) return all
    
    return all.filter((a: any) => {
      if (typeFilter && !(a.type || "").toLowerCase().includes(typeFilter)) return false
      if (manFilter && !(a.manufacture || "").toLowerCase().includes(manFilter)) return false
      if (yearFilter && !(a.purchase_date || "").startsWith(yearFilter)) return false
      return true
    })
  }, [assets, filters])

  const onUploadImage = async (file: File) => {
    // Create preview URL
    const previewUrl = URL.createObjectURL(file)
    setImagePreview(previewUrl)
    setImageUploadState("uploading")
    
    try {
      const res = await filesApi.upload(file, "asset image")
      const id = res.data.file.id
      
      // Get the file URL (presigned URL for OBS files)
      try {
        const urlRes = await filesApi.getUrl(id)
        const url = urlRes.data.url
        setFormData((p: any) => ({ ...p, image_url: url }))
      } catch (urlError: any) {
        // Fallback to download endpoint if URL endpoint fails
        const url = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8077"}/api/v1/files/${id}/download`
        setFormData((p: any) => ({ ...p, image_url: url }))
      }
      
      setImageUploadState("uploaded")
      toast({ title: "Image uploaded", description: "Image uploaded successfully", duration: 3000 })
    } catch (e: any) {
      setImageUploadState("error")
      // Clean up preview on error
      if (previewUrl) URL.revokeObjectURL(previewUrl)
      setImagePreview("")
      toast({ title: "Image upload failed", description: e.response?.data?.detail || e.message, variant: "destructive" })
    }
  }



  if (!hasPermission("it_assets", "can_view")) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">You don't have permission to access this module.</p>
      </div>
    )
  }

  // Check permissions
  const canCreate = hasPermission("it_assets", "can_create")

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Server className="h-7 w-7 text-blue-500" />
            <span className="bg-gradient-to-r from-blue-500 to-indigo-500 bg-clip-text text-transparent">IT Assets</span>
          </h1>
          <p className="text-muted-foreground">Manage IT assets and inventory</p>
        </div>
        <div className="flex gap-2">
          {canCreate ? (
            <Button onClick={handleToggleForm} className="bg-green-600 hover:bg-green-700 text-white">
              <Plus className="mr-2 h-4 w-4" />
              Add Asset
            </Button>
          ) : (
            <Button variant="outline" disabled title={`Cannot create: No permission`}>
              <Plus className="mr-2 h-4 w-4" />
              Add Asset (No Permission)
            </Button>
          )}
          {/* AI-Enhanced Excel Import/Export */}
          <div className="flex items-center gap-2">
            <input 
              ref={importInputRef} 
              type="file" 
              accept=".xlsx,.csv" 
              className="hidden" 
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) return
                
                // Prevent multiple simultaneous imports
                if (aiProcessing) {
                  toast({
                    title: "Import in progress",
                    description: "Please wait for the current import to complete",
                    variant: "default"
                  })
                  return
                }
                
                // Auto-import with AI analysis (no preview)
                setAiProcessing(true)
                const form = new FormData()
                form.append("file", file)
                form.append("dry_run", "false")  // Direct import, no preview
                
                modulesApi.importITAssetsWithForm(form, { 
                  autoFit: true,
                  useAI: true
                }).then((resp: any) => {
                  const data = resp?.data || resp
                  const importedCount = data?.imported || 0
                  
                  // Reset file input
                  if (importInputRef.current) importInputRef.current.value = ""
                  
                  toast({ 
                    title: "Import Successful", 
                    description: `AI analyzed and created ${importedCount} asset(s) from Excel file automatically.`,
                    duration: 5000
                  })
                  
                  // Refresh the asset list
                  refetch()
                }).catch((e: any) => {
                  console.error("Auto import error:", e)
                  toast({ 
                    title: "Import Failed", 
                    description: e.response?.data?.detail || e.message || "Failed to import assets. Please check the file format.",
                    variant: "destructive" 
                  })
                }).finally(() => {
                  setAiProcessing(false)
                  // Reset file input
                  if (importInputRef.current) importInputRef.current.value = ""
                })
              }}
            />
            <Button 
              onClick={() => {
                if (!importInputRef.current) return
                importInputRef.current.click()
              }} 
              className="bg-blue-600 hover:bg-blue-700 text-white"
              disabled={aiProcessing}
            >
              <Upload className="mr-2 h-4 w-4" /> 
              {aiProcessing ? "Analyzing..." : "AI Import Excel"}
            </Button>
            <Button onClick={async ()=>{
              try {
                const resp = await modulesApi.exportITAssets('xlsx', true)  // Include AI insights
                if (!resp || !resp.data) { 
                  throw new Error("No data received from server") 
                }
                
                // resp.data should already be a Blob due to responseType: "blob"
                const blob = resp.data instanceof Blob ? resp.data : new Blob([resp.data], { 
                  type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" 
                })
                
                if (blob.size === 0) { 
                  throw new Error("Received empty file") 
                }
                
                const url = window.URL.createObjectURL(blob)
                const link = document.createElement('a')
                link.href = url
                link.setAttribute('download', `it_assets_${new Date().toISOString().slice(0,10)}.xlsx`)
                document.body.appendChild(link)
                link.click()
                link.remove()
                setTimeout(() => window.URL.revokeObjectURL(url), 100)
                
                toast({
                  title: "Export Successful",
                  description: "IT Assets exported to Excel successfully.",
                })
              } catch (e: any) {
                console.error("Export error:", e)
                console.error("Error details:", e.response)
                
                // Try to extract error message from blob response if it's an error
                let errorMessage = "Failed to export assets"
                if (e.response?.data instanceof Blob) {
                  try {
                    const text = await e.response.data.text()
                    const json = JSON.parse(text)
                    // Use extractErrorMessage to handle validation errors
                    const tempError = { response: { data: { detail: json.detail } } }
                    errorMessage = extractErrorMessage(tempError)
                  } catch {
                    // If parsing fails, use extractErrorMessage on the original error
                    errorMessage = extractErrorMessage(e)
                  }
                } else {
                  // Use extractErrorMessage helper to properly handle FastAPI validation errors
                  errorMessage = extractErrorMessage(e)
                }
                
                toast({ 
                  title: "Export failed", 
                  description: errorMessage, 
                  variant: "destructive" 
                })
              }
            }} className="bg-red-600 hover:bg-red-700 text-white">
              <Download className="mr-2 h-4 w-4" /> AI Export Excel
            </Button>
          </div>
        </div>
      </div>

      {showForm && hasPermission("it_assets", "can_create") && (
        <Card>
          <CardHeader>
            <CardTitle>Add New IT Asset</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Name</label>
                  <Input
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Status</label>
                  <Input
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Type</label>
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={formData.type}
                    onChange={(e)=> setFormData({ ...formData, type: e.target.value })}
                  >
                    <option value="">Select type</option>
                    {typeOptions.map((opt)=> (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium">Manufacture</label>
                  <Input value={formData.manufacture} onChange={(e) => setFormData({ ...formData, manufacture: e.target.value })} />
                </div>
                <div>
                  <label className="text-sm font-medium">Model</label>
                  <Input value={formData.model} onChange={(e) => setFormData({ ...formData, model: e.target.value })} />
                </div>
                <div>
                  <label className="text-sm font-medium">Host Name</label>
                  <Input value={formData.host_name} onChange={(e) => setFormData({ ...formData, host_name: e.target.value })} />
                </div>
                <div>
                  <label className="text-sm font-medium">Serial Number</label>
                  <Input value={formData.serial_number} onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })} />
                </div>
                <div>
                  <label className="text-sm font-medium">Owner Name</label>
                  <Input value={formData.owner_name} onChange={(e) => setFormData({ ...formData, owner_name: e.target.value })} />
                </div>
                <div>
                  <label className="text-sm font-medium">Company</label>
                  <Input value={formData.company} onChange={(e) => setFormData({ ...formData, company: e.target.value })} />
                </div>
                <div>
                  <label className="text-sm font-medium">Post/Activity</label>
                  <Input value={formData.post_activity} onChange={(e) => setFormData({ ...formData, post_activity: e.target.value })} />
                </div>
                <div>
                  <label className="text-sm font-medium">Purchase Date</label>
                  <Input
                    type="date"
                    value={formData.purchase_date}
                    onChange={(e) => setFormData({ ...formData, purchase_date: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Purchase Price</label>
                  <Input type="number" value={formData.purchase_price} onChange={(e) => setFormData({ ...formData, purchase_price: e.target.value })} />
                </div>
                <div>
                  <label className="text-sm font-medium">Warranty Date</label>
                  <Input type="date" value={formData.warranty_date} onChange={(e) => setFormData({ ...formData, warranty_date: e.target.value })} />
                </div>
              </div>

              {["laptop","desktop"].includes((formData.type||"").toLowerCase()) && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Accessories</label>
                  <div className="grid grid-cols-5 gap-2">
                    {accessoriesOptions.map(opt => (
                      <label key={opt} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={(formData.accessories||[]).includes(opt)}
                          onChange={(e)=> {
                            const current = new Set(formData.accessories||[])
                            if (e.target.checked) current.add(opt); else current.delete(opt)
                            setFormData({ ...formData, accessories: Array.from(current) })
                          }}
                        /> {opt}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {(["laptop","desktop","tablet"].includes((formData.type||"").toLowerCase())) && (
                <div className="grid grid-cols-4 gap-4">
                  <div>
                    <label className="text-sm font-medium">RAM</label>
                    <Input value={formData.specs?.RAM || ""} onChange={(e) => setFormData({ ...formData, specs: { ...formData.specs, RAM: e.target.value } })} />
                  </div>
                  <div>
                    <label className="text-sm font-medium">CPU</label>
                    <Input value={formData.specs?.CPU || ""} onChange={(e) => setFormData({ ...formData, specs: { ...formData.specs, CPU: e.target.value } })} />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Storage</label>
                    <Input value={formData.specs?.Storage || ""} onChange={(e) => setFormData({ ...formData, specs: { ...formData.specs, Storage: e.target.value } })} />
                  </div>
                  <div>
                    <label className="text-sm font-medium">OS</label>
                    <Input value={formData.specs?.OS || ""} onChange={(e) => setFormData({ ...formData, specs: { ...formData.specs, OS: e.target.value } })} />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm font-medium flex items-center gap-2">
                  Asset Image
                  <Button 
                    type="button" 
                    variant="outline" 
                    size="sm" 
                    onClick={() => fileInputRef.current?.click()}
                    disabled={imageUploadState === "uploading"}
                  >
                    <ImageIcon className="h-4 w-4 mr-1" /> 
                    {imageUploadState === "uploading" ? "Uploading..." : "Upload"}
                  </Button>
                </label>
                <input 
                  ref={fileInputRef} 
                  type="file" 
                  accept="image/*" 
                  className="hidden" 
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) onUploadImage(file)
                    // Reset input to allow selecting same file again
                    if (e.target) e.target.value = ""
                  }} 
                />
                
                {/* Upload Status */}
                {imageUploadState === "uploading" && (
                  <div className="flex items-center gap-2 text-sm text-blue-600">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Uploading image...</span>
                  </div>
                )}
                
                {imageUploadState === "uploaded" && (
                  <div className="flex items-center gap-2 text-sm text-green-600">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Image uploaded successfully</span>
                  </div>
                )}
                
                {imageUploadState === "error" && (
                  <div className="flex items-center gap-2 text-sm text-red-600">
                    <X className="h-4 w-4" />
                    <span>Upload failed. Please try again.</span>
                  </div>
                )}
                
                {/* Image Preview */}
                {(imagePreview || formData.image_url) && (
                  <div className="mt-4 space-y-2">
                    <p className="text-sm font-medium text-muted-foreground">Preview:</p>
                    <div className="relative w-full max-w-md h-48 border rounded-lg overflow-hidden bg-muted">
                      {imagePreview ? (
                        // Use regular img tag for blob URLs (local preview)
                        <img
                          src={imagePreview}
                          alt="Asset preview"
                          className="w-full h-full object-contain"
                          onError={(e) => {
                            // If preview fails, try the actual URL
                            if (formData.image_url) {
                              setImagePreview("")
                            }
                          }}
                        />
                      ) : (
                        // Use Next.js Image for remote URLs
                        <Image
                          src={formData.image_url || ""}
                          alt="Asset preview"
                          fill
                          className="object-contain"
                          unoptimized={formData.image_url?.startsWith("http://localhost") || formData.image_url?.startsWith("http://127.0.0.1")}
                          onError={(e) => {
                            console.error("Image load error:", e)
                          }}
                        />
                      )}
                    </div>
                    {formData.image_url && (
                      <p className="text-xs text-muted-foreground">
                        Image URL: <span className="font-mono text-xs break-all">{formData.image_url}</span>
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Custom Fields</label>
                <div className="flex gap-2">
                  <Input placeholder="Field label" value={customKey} onChange={(e)=> setCustomKey(e.target.value)} />
                  <Input placeholder="Value" value={customValue} onChange={(e)=> setCustomValue(e.target.value)} />
                  <Button type="button" variant="outline" onClick={()=>{
                    if(!customKey) return
                    setFormData((p:any)=> ({...p, custom_fields: {...(p.custom_fields||{}), [customKey]: customValue}}))
                    setCustomKey(""); setCustomValue("")
                  }}>Add Field</Button>
                </div>
                {formData.custom_fields && Object.keys(formData.custom_fields).length>0 && (
                  <div className="grid grid-cols-2 gap-2">
                    {Object.entries(formData.custom_fields).map(([k,v]:any)=> (
                      <div key={k} className="flex flex-col border rounded px-2 py-2">
                        <label className="text-sm mb-1">{k}</label>
                        <Input value={String(v)} onChange={(e)=> setFormData((p:any)=> ({...p, custom_fields: {...(p.custom_fields||{}), [k]: e.target.value}}))} />
                        <div className="flex justify-end mt-1">
                          <Button type="button" variant="ghost" size="sm" onClick={()=> setFormData((p:any)=>{ const cf={...(p.custom_fields||{})}; delete cf[k]; return {...p, custom_fields: cf}})}>Remove</Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={createMutation.isPending} className="bg-green-600 hover:bg-green-700 text-white">
                  {createMutation.isPending ? "Creating..." : "Create"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleToggleForm}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Assets List</CardTitle>
            <div className="flex items-center gap-2">
              <Input placeholder="Filter by type" value={filters.type} onChange={(e)=> setFilters({...filters, type: e.target.value})} />
              <Input placeholder="Manufacture" value={filters.manufacture} onChange={(e)=> setFilters({...filters, manufacture: e.target.value})} />
              <Input placeholder="Year" value={filters.year} onChange={(e)=> setFilters({...filters, year: e.target.value})} />
              {selected.length>0 && hasPermission("it_assets", "can_delete") && (
                <Button variant="destructive" onClick={async ()=> {
                  if (confirm(`Are you sure you want to delete ${selected.length} asset(s)?`)) {
                    try {
                      // Delete all selected assets sequentially
                      for (const id of selected) {
                        await deleteMutation.mutateAsync(id)
                      }
                      setSelected([])
                    } catch (error) {
                      console.error("Bulk delete error:", error)
                    }
                  }
                }}>
                  <Trash2 className="h-4 w-4 mr-1" /> Delete Selected ({selected.length})
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <p className="text-muted-foreground">Loading assets...</p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredAssets.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">
                  No assets found. Create your first asset using the "Add Asset" button above.
                </p>
              ) : (
                filteredAssets.map((asset: any) => (
                <div
                  key={asset.id}
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-3 flex-1">
                    <input type="checkbox" checked={selected.includes(asset.id)} onChange={(e)=> setSelected((prev)=> e.target.checked ? [...prev, asset.id] : prev.filter(id=> id!==asset.id))} />
                    {/* Asset Image Thumbnail */}
                    <AssetThumbnail imageUrl={asset.image_url} assetName={asset.name} />
                    <div className="flex-1 cursor-pointer" onClick={() => router.push(`/dashboard/it-assets/${asset.id}`)}>
                      <p className="font-medium hover:text-primary">{asset.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {(asset.type || "")} • {(asset.manufacture || "")} • {(asset.status || asset.post_activity || "")}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => router.push(`/dashboard/it-assets/${asset.id}`)}
                      title="View details"
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    {hasPermission("it_assets", "can_edit") && (
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => router.push(`/dashboard/it-assets/${asset.id}/edit`)}
                        title="Edit asset"
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                    )}
                    {hasPermission("it_assets", "can_delete") && (
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={async () => {
                          if (confirm(`Are you sure you want to delete "${asset.name}"?`)) {
                            try {
                              await deleteMutation.mutateAsync(asset.id)
                            } catch (error) {
                              console.error("Delete error:", error)
                            }
                          }
                        }}
                        title="Delete asset"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

