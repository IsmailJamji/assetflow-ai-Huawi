"use client"

import { useState } from "react"
import { useQuery, useMutation } from "@tanstack/react-query"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { modulesApi } from "@/lib/api"
import { useAuthStore } from "@/store/auth-store"
import { useToast } from "@/components/ui/use-toast"
import { Plus, DollarSign, FileDown, Server, Phone, TrendingUp, Loader2, Sparkles } from "lucide-react"
import { useCurrencyStore } from "@/store/currency-store"
import { formatCurrency } from "@/lib/currencies"

export default function FinancePage() {
  const { hasPermission } = useAuthStore()
  const { toast } = useToast()
  const { currency } = useCurrencyStore()
  const [showForm, setShowForm] = useState(false)
  const [activeTab, setActiveTab] = useState<'budget'|'invoices'>("budget")
  const [formData, setFormData] = useState({
    category: "",
    amount: "",
    transaction_type: "",
    date: "",
  })
  const [invoice, setInvoice] = useState<any>({ number: "", date: "", company: "", client: "", items: [{ description: "", qty: 1, price: 0 }], notes: "" })

  const { data: finance, refetch } = useQuery({
    queryKey: ["finance"],
    queryFn: () => modulesApi.listFinance(),
    enabled: hasPermission("finance", "can_view"),
    staleTime: 30000, // Cache for 30 seconds
    gcTime: 300000, // Keep in cache for 5 minutes
    refetchOnWindowFocus: false, // Disabled to reduce unnecessary requests
    placeholderData: (previousData) => previousData, // Keep previous data while loading
  })

  // Real-time budget calculation - optimized for performance
  const { data: budgetData, isLoading: budgetLoading, refetch: refetchBudget } = useQuery({
    queryKey: ["budget"],
    queryFn: () => modulesApi.calculateBudget(),
    enabled: hasPermission("finance", "can_view") && activeTab === "budget",
    refetchOnWindowFocus: false,
    refetchOnMount: false, // Don't refetch on mount
    refetchInterval: false, // Disable auto-refetch for better performance
    staleTime: 120000, // Cache for 2 minutes
    gcTime: 600000, // 10 minutes
    placeholderData: (previousData) => previousData, // Keep previous data
  })

  const createMutation = useMutation({
    mutationFn: (data: any) => modulesApi.createFinance(data),
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Finance record created successfully",
      })
      refetch()
      setShowForm(false)
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.response?.data?.detail || "Failed to create record",
        variant: "destructive",
      })
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (hasPermission("finance", "can_create")) {
      createMutation.mutate(formData)
    }
  }

  if (!hasPermission("finance", "can_view")) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">You don't have permission to access this module.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <DollarSign className="h-7 w-7 text-green-500" />
            <span className="bg-gradient-to-r from-green-500 to-emerald-500 bg-clip-text text-transparent">Finance</span>
          </h1>
          <p className="text-muted-foreground">Manage financial records and transactions</p>
        </div>
        <div className="flex gap-2">
          <Button variant={activeTab==='budget'? 'default':'outline'} onClick={()=> setActiveTab('budget')}>Budget</Button>
          <Button variant={activeTab==='invoices'? 'default':'outline'} onClick={()=> setActiveTab('invoices')}>Invoices</Button>
        </div>
      </div>

      {activeTab==='budget' && showForm && hasPermission("finance", "can_create") && (
        <Card>
          <CardHeader>
            <CardTitle>Add New Finance Record</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Category</label>
                  <Input
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Amount</label>
                  <Input
                    type="number"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Transaction Type</label>
                  <Input
                    value={formData.transaction_type}
                    onChange={(e) => setFormData({ ...formData, transaction_type: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Date</label>
                  <Input
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={createMutation.isPending} className="bg-green-600 hover:bg-green-700 text-white">
                  {createMutation.isPending ? "Creating..." : "Create"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {activeTab==='budget' && (
        <div className="space-y-6">
          {/* Budget Calculation - Real-time */}
          {budgetLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <span className="ml-3 text-muted-foreground">Calculating budget...</span>
              </CardContent>
            </Card>
          ) : budgetData?.data ? (
            <>
              {/* Total Budget Card */}
              <Card className="border-2 border-primary">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    Total Budget
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-4xl font-bold text-primary">
                    {formatCurrency(budgetData.data.total_budget || 0, currency)}
                  </div>
                  <p className="text-sm text-muted-foreground mt-2">
                    Combined IT Assets + Telecom (Annual)
                  </p>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* IT Assets Budget */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Server className="h-5 w-5" />
                      IT Assets Budget
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <div className="text-3xl font-bold text-primary">
                        {formatCurrency(budgetData.data.it_assets?.total || 0, currency)}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {budgetData.data.it_assets?.count || 0} assets
                      </p>
                    </div>

                    {/* By Type */}
                    {budgetData.data.it_assets?.by_type && Object.keys(budgetData.data.it_assets.by_type).length > 0 && (
                      <div>
                        <h4 className="text-sm font-semibold mb-2">By Type</h4>
                        <div className="space-y-1">
                          {Object.entries(budgetData.data.it_assets.by_type).map(([type, amount]: [string, any]) => (
                            <div key={type} className="flex justify-between text-sm">
                              <span className="text-muted-foreground">{type || 'Unknown'}</span>
                              <span className="font-medium">{formatCurrency(amount || 0, currency)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* By Company */}
                    {budgetData.data.it_assets?.by_company && Object.keys(budgetData.data.it_assets.by_company).length > 0 && (
                      <div>
                        <h4 className="text-sm font-semibold mb-2">By Company</h4>
                        <div className="space-y-1">
                          {Object.entries(budgetData.data.it_assets.by_company).map(([company, amount]: [string, any]) => (
                            <div key={company} className="flex justify-between text-sm">
                              <span className="text-muted-foreground">{company || 'Unknown'}</span>
                              <span className="font-medium">{formatCurrency(amount || 0, currency)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Telecom Budget */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Phone className="h-5 w-5" />
                      Telecom Budget
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <div className="text-3xl font-bold text-primary">
                        {formatCurrency(budgetData.data.telecom?.total_annual || 0, currency)}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Annual • {budgetData.data.telecom?.count || 0} subscriptions
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Monthly: {formatCurrency(budgetData.data.telecom?.total_monthly || 0, currency)}
                      </p>
                    </div>

                    {/* By Provider */}
                    {budgetData.data.telecom?.by_provider && Object.keys(budgetData.data.telecom.by_provider).length > 0 && (
                      <div>
                        <h4 className="text-sm font-semibold mb-2">By Provider</h4>
                        <div className="space-y-1">
                          {Object.entries(budgetData.data.telecom.by_provider).map(([provider, data]: [string, any]) => (
                            <div key={provider} className="flex justify-between text-sm">
                              <span className="text-muted-foreground">{provider || 'Unknown'}</span>
                              <span className="font-medium">{formatCurrency(data?.annual || 0, currency)}/yr</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* By Company */}
                    {budgetData.data.telecom?.by_company && Object.keys(budgetData.data.telecom.by_company).length > 0 && (
                      <div>
                        <h4 className="text-sm font-semibold mb-2">By Company</h4>
                        <div className="space-y-1">
                          {Object.entries(budgetData.data.telecom.by_company).map(([company, data]: [string, any]) => (
                            <div key={company} className="flex justify-between text-sm">
                              <span className="text-muted-foreground">{company || 'Unknown'}</span>
                              <span className="font-medium">{formatCurrency(data?.annual || 0, currency)}/yr</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* AI Insights */}
              {budgetData.data.insights && (
                <Card className="bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Sparkles className="h-5 w-5 text-primary" />
                      AI-Powered Insights
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="prose prose-sm max-w-none text-muted-foreground whitespace-pre-wrap">
                      {budgetData.data.insights}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Finance Records */}
              <Card>
                <CardHeader>
                  <CardTitle>Finance Records</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {finance?.data?.length === 0 ? (
                      <p className="text-muted-foreground text-center py-8">
                        No finance records found
                      </p>
                    ) : (
                      (Array.isArray(finance?.data) ? finance.data : []).map((record: any) => (
                        <div
                          key={record.id}
                          className="flex items-center justify-between p-4 border rounded-lg"
                        >
                          <div className="flex items-center gap-3">
                            <DollarSign className="h-5 w-5 text-muted-foreground" />
                            <div>
                              <p className="font-medium">{record.category}</p>
                              <p className="text-sm text-muted-foreground">
                                {record.transaction_type} • {formatCurrency(record.amount || 0, currency)} • {record.date}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            </>
          ) : (
            <Card>
              <CardContent className="text-center py-8">
                <p className="text-muted-foreground">No budget data available</p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {activeTab==='budget' && hasPermission("finance", "can_create") && (
        <Button onClick={() => setShowForm(!showForm)} className="bg-green-600 hover:bg-green-700 text-white">
          <Plus className="mr-2 h-4 w-4" />
          Add Record
        </Button>
      )}

      {activeTab==='invoices' && (
        <Card>
          <CardHeader><CardTitle>Create Invoice</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-4 gap-3">
              <div><label className="text-sm">Invoice #</label><Input value={invoice.number} onChange={(e)=> setInvoice({...invoice, number: e.target.value})} /></div>
              <div><label className="text-sm">Date</label><Input type="date" value={invoice.date} onChange={(e)=> setInvoice({...invoice, date: e.target.value})} /></div>
              <div><label className="text-sm">Company</label><Input value={invoice.company} onChange={(e)=> setInvoice({...invoice, company: e.target.value})} /></div>
              <div><label className="text-sm">Client</label><Input value={invoice.client} onChange={(e)=> setInvoice({...invoice, client: e.target.value})} /></div>
            </div>
            <div className="space-y-2">
              <div className="text-sm font-medium">Items</div>
              {(Array.isArray(invoice.items) ? invoice.items : []).map((it:any, idx:number)=> (
                <div key={idx} className="grid grid-cols-6 gap-2">
                  <Input className="col-span-3" placeholder="Description" value={it.description} onChange={(e)=> {
                    const items=[...invoice.items]; items[idx].description=e.target.value; setInvoice({...invoice, items})
                  }} />
                  <Input type="number" placeholder="Qty" value={it.qty} onChange={(e)=> { const items=[...invoice.items]; items[idx].qty=Number(e.target.value); setInvoice({...invoice, items}) }} />
                  <Input type="number" placeholder="Price" value={it.price} onChange={(e)=> { const items=[...invoice.items]; items[idx].price=Number(e.target.value); setInvoice({...invoice, items}) }} />
                  <Button variant="outline" onClick={()=> setInvoice({...invoice, items: invoice.items.filter((_:any,i:number)=> i!==idx)})}>Remove</Button>
                </div>
              ))}
              <Button variant="outline" onClick={()=> setInvoice({...invoice, items: [...invoice.items, { description: "", qty: 1, price: 0 }]})} className="bg-green-600 hover:bg-green-700 text-white border-green-600">Add Item</Button>
            </div>
            <div>
              <label className="text-sm">Notes</label>
              <Input value={invoice.notes} onChange={(e)=> setInvoice({...invoice, notes: e.target.value})} />
            </div>
            <div className="flex gap-2">
              <Button type="button" onClick={async ()=>{
                const resp = await modulesApi.generateInvoicePDF(invoice)
                const url = window.URL.createObjectURL(new Blob([resp.data], { type: 'application/pdf' }))
                const link = document.createElement('a'); link.href = url; link.setAttribute('download', `invoice_${invoice.number||'new'}.pdf`); document.body.appendChild(link); link.click(); link.remove()
              }} className="bg-red-600 hover:bg-red-700 text-white">Export as PDF <FileDown className="h-4 w-4 ml-1"/></Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}


