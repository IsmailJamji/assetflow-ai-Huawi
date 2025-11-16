"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useParams, useRouter } from "next/navigation"
import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { modulesApi, filesApi } from "@/lib/api"
import { useAuthStore } from "@/store/auth-store"
import { useToast } from "@/components/ui/use-toast"
import { ArrowLeft, Edit, Trash2, Server, Calendar, DollarSign, Shield, User, Building, Image as ImageIcon } from "lucide-react"
import { formatCurrency } from "@/lib/currencies"
import { useCurrencyStore } from "@/store/currency-store"
// Removed Next.js Image import - using regular img tag for better presigned URL compatibility

export default function AssetDetailPage() {
  const params = useParams()
  const router = useRouter()
  const assetId = parseInt(params.id as string)
  const { hasPermission } = useAuthStore()
  const { toast } = useToast()
  const { currency } = useCurrencyStore()
  const queryClient = useQueryClient()
  const [imageUrl, setImageUrl] = useState<string>("")

  const { data: assetResponse, isLoading } = useQuery({
    queryKey: ["it-assets", assetId],
    queryFn: async () => {
      const response = await modulesApi.getITAsset(assetId)
      return response.data || response
    },
    enabled: hasPermission("it_assets", "can_view") && !isNaN(assetId),
  })

  const asset = assetResponse

  // Load image as blob with authentication
  useEffect(() => {
    if (!asset?.image_url) {
      setImageUrl("")
      return
    }

    let currentBlobUrl: string | null = null
    let cancelled = false

    // Check if URL is a download endpoint (needs authentication)
    const downloadUrlPattern = /\/api\/v1\/files\/(\d+)\/download/
    const match = asset.image_url.match(downloadUrlPattern)
    
    if (match) {
      // Extract file ID
      const fileId = parseInt(match[1])
      console.log("Loading image as blob for file_id:", fileId)
      
      // First, try to get presigned URL (most efficient, no auth needed)
      filesApi.getUrl(fileId)
        .then((response) => {
          if (cancelled) return
          console.log("Presigned URL response:", response)
          if (response?.data?.url) {
            const url = response.data.url
            // Check if it's a presigned URL (starts with http/https and not localhost download endpoint)
            if (url.startsWith('http://') || url.startsWith('https://')) {
              if (!url.includes('/api/v1/files/') || !url.includes('/download')) {
                console.log("Using presigned URL:", url.substring(0, 100))
                setImageUrl(url)
                return
              }
            }
          }
          
          // If presigned URL not available or is a download endpoint, try blob fetch
          console.log("Presigned URL not available, trying blob fetch...")
          const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8077"
          const downloadUrl = `${apiBaseUrl}/api/v1/files/${fileId}/download`
          
          // Get auth token from localStorage
          const token = localStorage.getItem('access_token') || ''
          const headers: HeadersInit = {}
          if (token) {
            headers['Authorization'] = `Bearer ${token}`
          }
          
          return fetch(downloadUrl, { 
            credentials: 'include',
            headers: headers
          })
            .then(res => {
              if (cancelled) return null
              console.log("Fetch response status:", res.status, "Content-Type:", res.headers.get('content-type'))
              if (!res.ok) {
                // Try to get error message from response
                return res.text().then(text => {
                  console.error("HTTP error response:", text)
                  throw new Error(`HTTP error! status: ${res.status}, message: ${text.substring(0, 200)}`)
                })
              }
              return res.blob()
            })
            .then(blob => {
              if (cancelled || !blob) return
              if (blob.size > 0) {
                console.log("Image blob created, size:", blob.size, "bytes, type:", blob.type)
                const blobUrl = URL.createObjectURL(blob)
                console.log("Image loaded successfully as blob URL:", blobUrl.substring(0, 50))
                currentBlobUrl = blobUrl
                setImageUrl(blobUrl)
              } else {
                console.error("Received empty blob")
                setImageUrl("")
              }
            })
            .catch(error => {
              if (cancelled) return
              console.error("Blob fetch failed:", error)
              setImageUrl("")
            })
        })
        .catch(error => {
          if (cancelled) return
          console.error("All methods failed:", error)
          setImageUrl("")
        })
    } else {
      // Already a presigned URL or external URL, use as-is
      setImageUrl(asset.image_url)
    }
    
    // Cleanup blob URL on unmount or when effect re-runs
    return () => {
      cancelled = true
      if (currentBlobUrl) {
        URL.revokeObjectURL(currentBlobUrl)
      }
      // Also cleanup the current imageUrl if it's a blob
      setImageUrl(prev => {
        if (prev && prev.startsWith('blob:')) {
          URL.revokeObjectURL(prev)
        }
        return prev
      })
    }
  }, [asset?.image_url])
  
  // Additional cleanup for imageUrl when component unmounts
  useEffect(() => {
    const currentBlobUrl = imageUrl
    return () => {
      if (currentBlobUrl && currentBlobUrl.startsWith('blob:')) {
        URL.revokeObjectURL(currentBlobUrl)
      }
    }
  }, [imageUrl])

  const deleteMutation = useMutation({
    mutationFn: (id: number) => modulesApi.deleteITAsset(id),
    onSuccess: () => {
      toast({ title: "✅ Deleted", description: "Asset deleted successfully" })
      queryClient.invalidateQueries({ queryKey: ["it-assets"] })
      router.push("/dashboard/it-assets")
    },
    onError: (error: any) => {
      toast({ 
        title: "Delete Failed", 
        description: error.response?.data?.detail || "Failed to delete asset", 
        variant: "destructive" 
      })
    }
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Loading asset details...</p>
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

  const specs = asset.specs || {}
  const accessories = asset.accessories || []

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={() => router.push("/dashboard/it-assets")}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back
          </Button>
          <div>
            <h1 className="text-3xl font-bold">{asset.name || "Unnamed Asset"}</h1>
            <p className="text-muted-foreground">Asset ID: {asset.id}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hasPermission("it_assets", "can_edit") && (
            <Button onClick={() => router.push(`/dashboard/it-assets/${asset.id}/edit`)}>
              <Edit className="mr-2 h-4 w-4" /> Edit
            </Button>
          )}
          {hasPermission("it_assets", "can_delete") && (
            <Button 
              variant="destructive" 
              onClick={() => {
                if (confirm(`Are you sure you want to delete "${asset.name}"?`)) {
                  deleteMutation.mutate(asset.id)
                }
              }}
            >
              <Trash2 className="mr-2 h-4 w-4" /> Delete
            </Button>
          )}
        </div>
      </div>

      {/* Asset Image - Full Width at Top */}
      {imageUrl && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ImageIcon className="h-5 w-5" /> Asset Image
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="relative w-full h-96 rounded-lg overflow-hidden border bg-muted">
              {/* Use regular img tag for better compatibility with presigned URLs */}
              <img
                src={imageUrl}
                alt={asset.name || "Asset"}
                className="w-full h-full object-contain"
                onError={(e) => {
                  console.error("Image load error:", e)
                  console.error("Failed to load image from URL:", imageUrl)
                }}
                onLoad={() => {
                  console.log("Image loaded successfully from URL:", imageUrl.substring(0, 100))
                }}
              />
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Basic Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Server className="h-5 w-5" /> Basic Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium text-muted-foreground">Asset Name</label>
              <p className="text-lg">{asset.name || "—"}</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-muted-foreground">Type</label>
                <p>{asset.type ? <Badge>{asset.type}</Badge> : "—"}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Status</label>
                <p>{asset.post_activity ? <Badge variant={asset.post_activity === "in use" ? "default" : "secondary"}>{asset.post_activity}</Badge> : "—"}</p>
              </div>

            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-muted-foreground">Manufacturer</label>
                <p>{asset.manufacture || "—"}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Model</label>
                <p>{asset.model || "—"}</p>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground">Serial Number</label>
              <p className="font-mono text-sm">{asset.serial_number || "—"}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground">Host Name</label>
              <p className="font-mono text-sm">{asset.host_name || "—"}</p>
            </div>
          </CardContent>
        </Card>

        {/* Ownership & Assignment */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" /> Ownership & Assignment
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium text-muted-foreground">Owner</label>
              <p>{asset.owner_name || "—"}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground">Company/Department</label>
              <p>{asset.company || "—"}</p>
            </div>
          </CardContent>
        </Card>

        {/* Financial Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" /> Financial Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium text-muted-foreground">Purchase Price</label>
              <p className="text-lg font-semibold">
                {asset.purchase_price ? formatCurrency(asset.purchase_price, currency) : "—"}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-muted-foreground">Purchase Date</label>
                <p>{asset.purchase_date || "—"}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Warranty Date</label>
                <p>{asset.warranty_date || "—"}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Technical Specifications */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" /> Technical Specifications
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {specs.RAM && (
              <div>
                <label className="text-sm font-medium text-muted-foreground">RAM</label>
                <p>{specs.RAM}</p>
              </div>
            )}
            {specs.CPU && (
              <div>
                <label className="text-sm font-medium text-muted-foreground">CPU</label>
                <p>{specs.CPU}</p>
              </div>
            )}
            {specs.Storage && (
              <div>
                <label className="text-sm font-medium text-muted-foreground">Storage</label>
                <p>{specs.Storage}</p>
              </div>
            )}
            {specs.OS && (
              <div>
                <label className="text-sm font-medium text-muted-foreground">Operating System</label>
                <p>{specs.OS}</p>
              </div>
            )}
            {!specs.RAM && !specs.CPU && !specs.Storage && !specs.OS && (
              <p className="text-muted-foreground">No specifications available</p>
            )}
          </CardContent>
        </Card>

        {/* Accessories */}
        {accessories.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Accessories</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {accessories.map((acc: string, idx: number) => (
                  <Badge key={idx} variant="outline">{acc}</Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

      </div>
    </div>
  )
}


