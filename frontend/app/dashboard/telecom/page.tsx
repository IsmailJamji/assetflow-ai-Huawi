"use client"

import { useMemo, useRef, useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { modulesApi } from "@/lib/api"
import { useAuthStore } from "@/store/auth-store"
import { useCurrencyStore } from "@/store/currency-store"
import { useToast } from "@/components/ui/use-toast"
import { formatCurrency } from "@/lib/currencies"
import MappingPreviewDialog from "@/components/import/MappingPreviewDialog"
import { Phone, Plus, Trash2, Upload, Download } from "lucide-react"

export default function TelecomPage() {
  const { hasPermission } = useAuthStore()
  const { currency } = useCurrencyStore()
  const { toast } = useToast()
  const importInputRef = useRef<HTMLInputElement | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [formData, setFormData] = useState<any>({
    providers: "",
    sim_number: "",
    pin_code: "",
    puk_code: "",
    owner_name: "",
    company: "",
    post_activity: "",
    subscription_type: "",
    subscription_cost: "",
    subscription_date: "",
    phone_name: "",
    ram: "",
    storage: "",
    imei: "",
    custom_fields: {},
  })
  const [customKey, setCustomKey] = useState("")
  const [customValue, setCustomValue] = useState("")
  const [filters, setFilters] = useState({ provider: "", year: "" })
  const [selected, setSelected] = useState<number[]>([])
  const [mappingPreviewOpen, setMappingPreviewOpen] = useState(false)
  const [proposedMapping, setProposedMapping] = useState<any>({})
  const [sampleRows, setSampleRows] = useState<any[]>([])
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [translatedHeaders, setTranslatedHeaders] = useState<Record<string,string> | null>(null)
  const [mappingConfidence, setMappingConfidence] = useState<number | null>(null)
  const [mappingReasoning, setMappingReasoning] = useState<string | null>(null)

  const { data: telecom, refetch } = useQuery({
    queryKey: ["telecom"],
    queryFn: () => modulesApi.listTelecom(),
    enabled: hasPermission("telecom", "can_view"),
    staleTime: 30000, // Cache for 30 seconds
    gcTime: 300000, // Keep in cache for 5 minutes
    refetchOnWindowFocus: false, // Disabled to reduce unnecessary requests
    placeholderData: (previousData) => previousData, // Keep previous data while loading
  })

  // Optimized filtering with early returns
  const filtered = useMemo(()=> {
    const data = telecom?.data
    // Ensure data is an array
    const all = Array.isArray(data) ? data : (Array.isArray(telecom) ? telecom : [])
    if (!Array.isArray(all) || !all.length) return []
    
    const providerFilter = filters.provider?.toLowerCase().trim() || ""
    const yearFilter = filters.year?.trim() || ""
    
    if (!providerFilter && !yearFilter) return all
    
    return all.filter((r:any)=> {
      if (providerFilter && !(r.providers || r.provider || "").toLowerCase().includes(providerFilter)) return false
      if (yearFilter && !(r.subscription_date || "").startsWith(yearFilter)) return false
      return true
    })
  }, [telecom, filters])

  const deleteMutation = useMutation({
    mutationFn: (id:number) => modulesApi.deleteTelecom(id),
    onSuccess: ()=> { setSelected([]); refetch() },
  })

  const createMutation = useMutation({
    mutationFn: (data:any)=> modulesApi.createTelecom(data),
    onSuccess: ()=> { setShowForm(false); setFormData({ providers: "", custom_fields: {} }); refetch() },
  })

  const [aiProcessing, setAiProcessing] = useState(false)

  // AI-Enhanced Import Functions - Rebuilt from scratch
  const onAIImportDryRun = async (file: File, model?: string, options?: { translateTo?: string; autoFit?: boolean }) => {
    setAiProcessing(true)
    try {
      const resp = await modulesApi.importTelecom(file, { 
        dryRun: true, 
        model, 
        translateTo: options?.translateTo, 
        autoFit: options?.autoFit 
      })
      
      const data = resp?.data || resp
      setProposedMapping(data?.proposed_mapping || {})
      setSampleRows(data?.sample || [])
      setTranslatedHeaders(data?.translated_headers || null)
      setMappingConfidence(data?.mapping_confidence || null)
      setMappingReasoning(data?.mapping_reasoning || null)
      setPendingFile(file)
      setMappingPreviewOpen(true)
      
      toast({ 
        title: "AI Analysis Complete", 
        description: "Telecom file analyzed and columns mapped successfully" 
      })
    } catch (e: any) {
      console.error("AI import analysis error:", e)
      toast({ 
        title: "AI Analysis Failed", 
        description: e.response?.data?.detail || e.message || "Failed to analyze Excel file", 
        variant: "destructive" 
      })
    } finally {
      setAiProcessing(false)
    }
  }

  const onAIConfirmImport = async (mapping: any, options?: { translateTo?: string; autoFit?: boolean }) => {
    if (!pendingFile) return
    setAiProcessing(true)
    try {
      const form = new FormData()
      form.append("file", pendingFile)
      form.append("mapping", JSON.stringify(mapping))
      
      await modulesApi.importTelecomWithForm(form, { 
        translateTo: options?.translateTo, 
        autoFit: options?.autoFit 
      })
      
      setMappingPreviewOpen(false)
      setPendingFile(null)
      toast({ 
        title: "Import Successful", 
        description: "Telecom records imported with AI intelligence" 
      })
      refetch()
    } catch (e: any) {
      toast({ title: "Import failed", description: e.response?.data?.detail || e.message, variant: "destructive" })
    }
  }

  const onExport = async () => {
    const resp = await modulesApi.exportTelecom('csv', false, true) // Enable streaming
    const url = window.URL.createObjectURL(new Blob([resp.data]))
    const link = document.createElement("a")
    link.href = url
    link.setAttribute("download", "telecom.csv")
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  if (!hasPermission("telecom", "can_view")) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">You don't have permission to access this module.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Phone className="h-7 w-7 text-purple-500" />
              <span className="bg-gradient-to-r from-purple-500 to-pink-500 bg-clip-text text-transparent">Telecom</span>
            </h1>
            <p className="text-muted-foreground">Manage telecom subscriptions and lines</p>
          </div>
          <div className="flex items-center gap-2">
            {hasPermission("telecom", "can_create") && (
              <Button onClick={()=> setShowForm(true)} className="bg-green-600 hover:bg-green-700 text-white"><Plus className="h-4 w-4 mr-1"/>Add</Button>
            )}
            <input ref={importInputRef} type="file" accept=".csv,.xlsx" className="hidden" onChange={(e)=> e.target.files?.[0] && onAIImportDryRun(e.target.files[0])} />
            <Button onClick={()=> importInputRef.current?.click()} className="bg-blue-600 hover:bg-blue-700 text-white"><Upload className="h-4 w-4 mr-1"/>AI Import Excel</Button>
            <Button onClick={async ()=>{
              const resp = await modulesApi.exportTelecom('xlsx', false, true) // Enable streaming
              const url = window.URL.createObjectURL(new Blob([resp.data]))
              const link = document.createElement('a'); link.href = url; link.setAttribute('download', 'telecom_ai.xlsx'); document.body.appendChild(link); link.click(); link.remove()
            }} className="bg-red-600 hover:bg-red-700 text-white"><Download className="h-4 w-4 mr-1"/>AI Export Excel</Button>
            <Button onClick={onExport} className="bg-red-600 hover:bg-red-700 text-white"><Download className="h-4 w-4 mr-1"/>Export CSV</Button>
            <MappingPreviewDialog open={mappingPreviewOpen} onOpenChange={setMappingPreviewOpen} proposedMapping={proposedMapping} sample={sampleRows} translatedHeaders={translatedHeaders} mappingConfidence={mappingConfidence} mappingReasoning={mappingReasoning} onConfirm={onAIConfirmImport} onRegenerate={onAIImportDryRun} />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Input placeholder="Provider" value={filters.provider} onChange={(e)=> setFilters({...filters, provider: e.target.value})} />
          <Input placeholder="Year" value={filters.year} onChange={(e)=> setFilters({...filters, year: e.target.value})} />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Telecom Records</CardTitle>
        </CardHeader>
        <CardContent>
          {showForm && hasPermission("telecom", "can_create") && (
            <Card className="mb-4">
              <CardHeader>
                <CardTitle>Add Telecom Record</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={(e)=>{ e.preventDefault(); createMutation.mutate(formData) }} className="space-y-4">
                  <div className="grid grid-cols-3 gap-4">
                    <div><label className="text-sm font-medium">Provider</label><Input value={formData.providers} onChange={(e)=> setFormData({...formData, providers: e.target.value})} /></div>
                    <div><label className="text-sm font-medium">SIM Number</label><Input value={formData.sim_number} onChange={(e)=> setFormData({...formData, sim_number: e.target.value})} /></div>
                    <div><label className="text-sm font-medium">PIN</label><Input value={formData.pin_code} onChange={(e)=> setFormData({...formData, pin_code: e.target.value})} /></div>
                    <div><label className="text-sm font-medium">PUK</label><Input value={formData.puk_code} onChange={(e)=> setFormData({...formData, puk_code: e.target.value})} /></div>
                    <div><label className="text-sm font-medium">Owner Name</label><Input value={formData.owner_name} onChange={(e)=> setFormData({...formData, owner_name: e.target.value})} /></div>
                    <div><label className="text-sm font-medium">Company</label><Input value={formData.company} onChange={(e)=> setFormData({...formData, company: e.target.value})} /></div>
                    <div><label className="text-sm font-medium">Post/Activity</label><Input value={formData.post_activity} onChange={(e)=> setFormData({...formData, post_activity: e.target.value})} /></div>
                    <div><label className="text-sm font-medium">Subscription Type</label><Input value={formData.subscription_type} onChange={(e)=> setFormData({...formData, subscription_type: e.target.value})} /></div>
                    <div><label className="text-sm font-medium">Subscription Cost</label><Input type="number" value={formData.subscription_cost} onChange={(e)=> setFormData({...formData, subscription_cost: e.target.value})} /></div>
                    <div><label className="text-sm font-medium">Subscription Date</label><Input type="date" value={formData.subscription_date} onChange={(e)=> setFormData({...formData, subscription_date: e.target.value})} /></div>
                    <div><label className="text-sm font-medium">Phone Name</label><Input value={formData.phone_name} onChange={(e)=> setFormData({...formData, phone_name: e.target.value})} /></div>
                    <div><label className="text-sm font-medium">RAM</label><Input value={formData.ram} onChange={(e)=> setFormData({...formData, ram: e.target.value})} /></div>
                    <div><label className="text-sm font-medium">Storage</label><Input value={formData.storage} onChange={(e)=> setFormData({...formData, storage: e.target.value})} /></div>
                    <div><label className="text-sm font-medium">IMEI</label><Input value={formData.imei} onChange={(e)=> setFormData({...formData, imei: e.target.value})} /></div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Custom Fields</label>
                    <div className="flex gap-2">
                      <Input placeholder="Key" value={customKey} onChange={(e)=> setCustomKey(e.target.value)} />
                      <Input placeholder="Value" value={customValue} onChange={(e)=> setCustomValue(e.target.value)} />
                      <Button type="button" variant="outline" onClick={()=>{ if(!customKey) return; setFormData((p:any)=> ({...p, custom_fields: {...(p.custom_fields||{}), [customKey]: customValue}})); setCustomKey(""); setCustomValue("") }}>Add</Button>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button type="submit" className="bg-green-600 hover:bg-green-700 text-white">Create</Button>
                    <Button type="button" variant="outline" onClick={()=> setShowForm(false)}>Cancel</Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}
          <div className="space-y-4">
            {filtered.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">
                No telecom records found
              </p>
            ) : (
              filtered.map((record: any) => (
                <div
                  key={record.id}
                  className="flex items-center justify-between p-4 border rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <input type="checkbox" checked={selected.includes(record.id)} onChange={(e)=> setSelected((prev)=> e.target.checked ? [...prev, record.id] : prev.filter(id=> id!==record.id))} />
                    <Phone className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <p className="font-medium">{record.providers || record.provider}</p>
                      <p className="text-sm text-muted-foreground">
                        {record.subscription_type || record.plan_type} • {formatCurrency(record.subscription_cost || record.monthly_cost, currency.code)}
                      </p>
                    </div>
                  </div>
                  {hasPermission("telecom", "can_delete") && (
                    <Button variant="outline" size="sm" onClick={()=> deleteMutation.mutate(record.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}


