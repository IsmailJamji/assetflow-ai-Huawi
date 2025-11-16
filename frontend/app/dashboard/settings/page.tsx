"use client"

import { useState, useEffect } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { settingsApi } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useToast } from "@/components/ui/use-toast"
import { Settings, Key, Save, Eye, EyeOff, AlertCircle, CheckCircle2, Zap, Bot, Cloud, Loader2 } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

// Available AI models
const AI_MODELS = [
  { value: "deepseek-v3.1", label: "DeepSeek V3.1 (Fast, Balanced)", category: "default" },
  { value: "deepseek-v3", label: "DeepSeek V3 (Fast, Reliable)", category: "default" },
  { value: "qwen-3-32b", label: "Qwen3 32B (Powerful Analysis)", category: "analysis" },
  { value: "qwen-3-128b", label: "Qwen3 128B (Expert Analysis)", category: "analysis" },
  { value: "claude-3-opus", label: "Claude 3 Opus (Premium)", category: "analysis" },
  { value: "gpt-4-turbo", label: "GPT-4 Turbo (Advanced)", category: "analysis" },
]

const DEFAULT_MODELS = AI_MODELS.filter(m => m.category === "default")
const ANALYSIS_MODELS = AI_MODELS.filter(m => m.category === "analysis")

export default function SettingsPage() {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [apiKey, setApiKey] = useState("")
  const [modelDefault, setModelDefault] = useState("")
  const [modelAnalysis, setModelAnalysis] = useState("")
  const [showApiKey, setShowApiKey] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  
  // OBS Configuration State
  const [obsEnabled, setObsEnabled] = useState(false)
  const [obsAccessKeyId, setObsAccessKeyId] = useState("")
  const [obsSecretKey, setObsSecretKey] = useState("")
  const [obsServer, setObsServer] = useState("https://obs.ap-southeast-3.myhuaweicloud.com")
  const [obsBucketName, setObsBucketName] = useState("assetflow-ai")
  const [obsRegion, setObsRegion] = useState("ap-southeast-3")
  const [showObsSecret, setShowObsSecret] = useState(false)
  const [isSavingOBS, setIsSavingOBS] = useState(false)

  // Fetch current DeepSeek API key
  const { data: settings, isLoading } = useQuery({
    queryKey: ["settings", "deepseek_api_key"],
    queryFn: async () => {
      try {
        const response = await settingsApi.get("deepseek_api_key")
        return response.data
      } catch (error: any) {
        // If setting doesn't exist, return null
        if (error.response?.status === 404) {
          return null
        }
        throw error
      }
    },
    staleTime: 30000,
    gcTime: 300000,
    refetchOnWindowFocus: false,
  })

  // Update API key when settings load
  useEffect(() => {
    if (settings?.value) {
      setApiKey(settings.value)
    }
  }, [settings])

  // Fetch model settings (default & analysis)
  const { data: modelDefaultSetting } = useQuery({
    queryKey: ["settings", "deepseek_model_default"],
    queryFn: async () => {
      try {
        const res = await settingsApi.get("deepseek_model_default")
        return res.data
      } catch (e: any) {
        if (e.response?.status === 404) return null
        throw e
      }
    },
    enabled: true,
    refetchOnWindowFocus: false,
  })

  const { data: modelAnalysisSetting } = useQuery({
    queryKey: ["settings", "deepseek_model_analysis"],
    queryFn: async () => {
      try {
        const res = await settingsApi.get("deepseek_model_analysis")
        return res.data
      } catch (e: any) {
        if (e.response?.status === 404) return null
        throw e
      }
    },
    enabled: true,
    refetchOnWindowFocus: false,
  })

  useEffect(() => {
    if (modelDefaultSetting?.value) setModelDefault(modelDefaultSetting.value)
  }, [modelDefaultSetting])

  useEffect(() => {
    if (modelAnalysisSetting?.value) setModelAnalysis(modelAnalysisSetting.value)
  }, [modelAnalysisSetting])

  // Fetch OBS settings
  const { data: obsSettings } = useQuery({
    queryKey: ["settings", "obs_config"],
    queryFn: async () => {
      try {
        const response = await settingsApi.get("obs_config")
        if (response.data?.value) {
          const config = JSON.parse(response.data.value)
          return { ...response.data, parsed: config }
        }
        return response.data
      } catch (error: any) {
        if (error.response?.status === 404) {
          return null
        }
        throw error
      }
    },
    refetchOnWindowFocus: false,
  })

  useEffect(() => {
    if (obsSettings?.parsed) {
      setObsEnabled(obsSettings.parsed.enabled || false)
      setObsAccessKeyId(obsSettings.parsed.access_key_id || "")
      setObsSecretKey(obsSettings.parsed.secret_key || "")
      setObsServer(obsSettings.parsed.server || "https://obs.ap-southeast-3.myhuaweicloud.com")
      setObsBucketName(obsSettings.parsed.bucket_name || "assetflow-ai")
      setObsRegion(obsSettings.parsed.region || "ap-southeast-3")
    }
  }, [obsSettings])

  const handleSave = async () => {
    if (!apiKey.trim()) {
      toast({
        title: "Error",
        description: "API key cannot be empty",
        variant: "destructive",
      })
      return
    }

    setIsSaving(true)
    try {
      // Update API key
      await settingsApi.update("deepseek_api_key", {
        value: apiKey.trim(),
        description: "DeepSeek AI API Key for AI Assistant features",
      })

      // Update model settings (create or update)
      if (modelDefault.trim()) {
        await settingsApi.update("deepseek_model_default", { value: modelDefault.trim(), description: "Default model for interactive AI/chat" })
      }
      if (modelAnalysis.trim()) {
        await settingsApi.update("deepseek_model_analysis", { value: modelAnalysis.trim(), description: "Analysis model for heavy AI tasks (Excel, analysis)" })
      }

      queryClient.invalidateQueries({ queryKey: ["settings"] })
      toast({ title: "Success", description: "Settings updated successfully!", variant: "default" })
    } catch (error: any) {
      toast({ title: "Error", description: error.response?.data?.detail || "Failed to update settings", variant: "destructive" })
    } finally {
      setIsSaving(false)
    }
  }

  const maskedApiKey = apiKey ? `${apiKey.substring(0, 8)}${"*".repeat(Math.max(0, apiKey.length - 12))}${apiKey.substring(apiKey.length - 4)}` : ""

  const handleModelChange = async (modelType: "default" | "analysis", value: string) => {
    try {
      if (modelType === "default") {
        setModelDefault(value)
        await settingsApi.update("deepseek_model_default", { value, description: "Default model for interactive AI/chat" })
      } else {
        setModelAnalysis(value)
        await settingsApi.update("deepseek_model_analysis", { value, description: "Analysis model for heavy AI tasks (Excel, analysis)" })
      }
      queryClient.invalidateQueries({ queryKey: ["settings"] })
      toast({
        title: "Model Updated",
        description: `${modelType === "default" ? "Default" : "Analysis"} model changed to ${AI_MODELS.find(m => m.value === value)?.label || value}`,
        variant: "default",
      })
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.response?.data?.detail || "Failed to update model",
        variant: "destructive",
      })
    }
  }

  const handleSaveOBS = async () => {
    setIsSavingOBS(true)
    try {
      const obsConfig = {
        enabled: obsEnabled,
        access_key_id: obsAccessKeyId.trim(),
        secret_key: obsSecretKey.trim(),
        server: obsServer.trim(),
        bucket_name: obsBucketName.trim(),
        region: obsRegion.trim(),
      }

      await settingsApi.update("obs_config", {
        value: JSON.stringify(obsConfig),
        description: "Huawei Cloud OBS Configuration",
      })

      queryClient.invalidateQueries({ queryKey: ["settings", "obs_config"] })
      
      const message = obsEnabled 
        ? "OBS configuration saved and enabled! Configuration is automatically applied."
        : "OBS configuration saved and disabled. Files will be stored locally."
      
      toast({
        title: "Success",
        description: message,
        variant: "default",
      })
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.response?.data?.detail || "Failed to save OBS configuration",
        variant: "destructive",
      })
    } finally {
      setIsSavingOBS(false)
    }
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <Settings className="h-7 w-7 text-slate-500" />
          <span className="bg-gradient-to-r from-slate-500 to-gray-500 bg-clip-text text-transparent">Settings</span>
        </h1>
        <p className="text-muted-foreground">Manage application settings (Admin only)</p>
      </div>

      {/* DeepSeek API Key Configuration */}
      <Card className="border-2 shadow-lg">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-gradient-to-br from-violet-500 to-purple-500">
              <Bot className="h-5 w-5 text-white" />
            </div>
            <div>
              <CardTitle>DeepSeek AI Configuration</CardTitle>
              <CardDescription>
                Configure your DeepSeek API key for AI Assistant features
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              Loading settings...
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="api-key">DeepSeek API Key</Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      id="api-key"
                      type={showApiKey ? "text" : "password"}
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="Enter your DeepSeek API key"
                      className="pr-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                      onClick={() => setShowApiKey(!showApiKey)}
                    >
                      {showApiKey ? (
                        <EyeOff className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <Eye className="h-4 w-4 text-muted-foreground" />
                      )}
                    </Button>
                  </div>
                  <Button
                    onClick={handleSave}
                    disabled={isSaving}
                    className="bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600"
                  >
                    {isSaving ? (
                      <>
                        <span className="animate-spin mr-2">⏳</span>
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4 mr-2" />
                        Save
                      </>
                    )}
                  </Button>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="model-default">Default AI Model (chat)</Label>
                  <Select value={modelDefault} onValueChange={(value: string) => handleModelChange("default", value)}>
                    <SelectTrigger id="model-default">
                      <SelectValue placeholder="Select default model for chat" />
                    </SelectTrigger>
                    <SelectContent>
                      {DEFAULT_MODELS.map((model) => (
                        <SelectItem key={model.value} value={model.value}>
                          {model.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-muted-foreground">Used for interactive chat. Fast & responsive models recommended.</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="model-analysis">Analysis AI Model (heavy tasks)</Label>
                  <Select value={modelAnalysis} onValueChange={(value: string) => handleModelChange("analysis", value)}>
                    <SelectTrigger id="model-analysis">
                      <SelectValue placeholder="Select analysis model for heavy tasks" />
                    </SelectTrigger>
                    <SelectContent>
                      {ANALYSIS_MODELS.map((model) => (
                        <SelectItem key={model.value} value={model.value}>
                          {model.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-muted-foreground">Used for Excel/template inference and data analysis. Larger, powerful models recommended.</p>
                </div>
                {apiKey && !showApiKey && (
                  <p className="text-sm text-muted-foreground font-mono">
                    {maskedApiKey}
                  </p>
                )}
              </div>

              {/* Info Alert */}
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>How to get your API key</AlertTitle>
                <AlertDescription>
                  <ol className="list-decimal list-inside space-y-1 mt-2">
                    <li>Visit <a href="https://platform.deepseek.com" target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:underline">DeepSeek Platform</a></li>
                    <li>Sign up or log in to your account</li>
                    <li>Navigate to API Keys section</li>
                    <li>Create a new API key and copy it</li>
                    <li>Paste it in the field above and click Save</li>
                  </ol>
                </AlertDescription>
              </Alert>

              {/* Success/Status Alert */}
              {settings?.value && (
                <Alert className="border-green-500 bg-green-50 dark:bg-green-950">
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  <AlertTitle className="text-green-800 dark:text-green-200">API Key Configured</AlertTitle>
                  <AlertDescription className="text-green-700 dark:text-green-300">
                    Your DeepSeek API key is configured and ready to use. The AI Assistant features are now available.
                  </AlertDescription>
                </Alert>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Huawei Cloud OBS Configuration */}
      <Card className="border-2 shadow-lg">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-500">
              <Cloud className="h-5 w-5 text-white" />
            </div>
            <div>
              <CardTitle>Huawei Cloud OBS Configuration</CardTitle>
              <CardDescription>
                Configure Huawei Cloud Object Storage Service (OBS) for file storage
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="obs_enabled"
                checked={obsEnabled}
                onChange={(e) => setObsEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300"
              />
              <label htmlFor="obs_enabled" className="text-sm font-medium">
                Enable OBS Storage
              </label>
            </div>
            
            {obsEnabled && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="obs_access_key_id">Access Key ID</Label>
                  <Input
                    id="obs_access_key_id"
                    type="text"
                    value={obsAccessKeyId}
                    onChange={(e) => setObsAccessKeyId(e.target.value)}
                    placeholder="Enter your OBS Access Key ID"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="obs_secret_key">Secret Access Key</Label>
                  <div className="flex gap-2">
                    <Input
                      id="obs_secret_key"
                      type={showObsSecret ? "text" : "password"}
                      value={obsSecretKey}
                      onChange={(e) => setObsSecretKey(e.target.value)}
                      placeholder="Enter your OBS Secret Access Key"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => setShowObsSecret(!showObsSecret)}
                    >
                      {showObsSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="obs_server">Server URL</Label>
                  <Input
                    id="obs_server"
                    type="text"
                    value={obsServer}
                    onChange={(e) => setObsServer(e.target.value)}
                    placeholder="https://obs.ap-southeast-3.myhuaweicloud.com"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="obs_bucket_name">Bucket Name</Label>
                  <Input
                    id="obs_bucket_name"
                    type="text"
                    value={obsBucketName}
                    onChange={(e) => setObsBucketName(e.target.value)}
                    placeholder="Enter your OBS bucket name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="obs_region">Region</Label>
                  <Input
                    id="obs_region"
                    type="text"
                    value={obsRegion}
                    onChange={(e) => setObsRegion(e.target.value)}
                    placeholder="ap-southeast-3"
                  />
                </div>
              </>
            )}
            
            <div className="flex gap-2">
              <Button
                onClick={handleSaveOBS}
                disabled={isSavingOBS}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
              >
                {isSavingOBS ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" />
                    Save OBS Configuration
                  </>
                )}
              </Button>
              {obsEnabled && (
                <Button
                  onClick={async () => {
                    try {
                      const { obsApi } = await import("@/lib/api")
                      const response = await obsApi.test()
                      const data = response.data
                      
                      if (data.obs_enabled && data.connection_test?.status === "success") {
                        toast({
                          title: "OBS Connection Successful",
                          description: "OBS is properly configured and connected!",
                          variant: "default",
                        })
                      } else if (data.connection_test?.status === "error") {
                        toast({
                          title: "OBS Connection Failed",
                          description: data.connection_test?.message || "Could not connect to OBS. Check your credentials.",
                          variant: "destructive",
                        })
                      } else {
                        // OBS is disabled or not configured
                        const diag = data.diagnostics || {}
                        let errorMsg = "OBS is not enabled or not properly configured."
                        
                        if (!diag.database_config_exists) {
                          errorMsg = "Please save your OBS configuration first by clicking 'Save OBS Configuration'."
                        } else if (!diag.obs_sdk_available) {
                          errorMsg = "OBS SDK is not installed. Please install it on the backend server."
                        } else if (!diag.has_access_key || !diag.has_secret_key) {
                          errorMsg = "Access Key ID or Secret Access Key is missing. Please check your credentials."
                        } else if (!diag.has_client) {
                          errorMsg = "OBS client failed to initialize. Please check your credentials and server URL."
                        }
                        
                        toast({
                          title: "OBS Not Enabled",
                          description: errorMsg,
                          variant: "destructive",
                        })
                      }
                    } catch (error: any) {
                      toast({
                        title: "Test Failed",
                        description: error.response?.data?.detail || "Failed to test OBS connection",
                        variant: "destructive",
                      })
                    }
                  }}
                  variant="outline"
                  className="flex-1"
                >
                  Test Connection
                </Button>
              )}
            </div>
            
            {obsSettings?.value && (
              <Alert className={obsEnabled ? "border-blue-500 bg-blue-50 dark:bg-blue-950" : "border-gray-300 bg-gray-50 dark:bg-gray-950"}>
                <CheckCircle2 className={`h-4 w-4 ${obsEnabled ? "text-blue-600" : "text-gray-600"}`} />
                <AlertTitle className={obsEnabled ? "text-blue-800 dark:text-blue-200" : "text-gray-800 dark:text-gray-200"}>
                  {obsEnabled ? "OBS Configured" : "OBS Disabled"}
                </AlertTitle>
                <AlertDescription className={obsEnabled ? "text-blue-700 dark:text-blue-300" : "text-gray-700 dark:text-gray-300"}>
                  {obsEnabled ? (
                    <>
                      OBS storage is configured and enabled. Files will be stored in Huawei Cloud OBS.
                      <br />
                      <strong>Note:</strong> Configuration is automatically applied. No restart needed.
                    </>
                  ) : (
                    <>
                      OBS storage is disabled. Files will be stored locally on the server.
                    </>
                  )}
                </AlertDescription>
              </Alert>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Additional Settings Info */}
      <Card className="border shadow-md">
        <CardHeader>
          <CardTitle className="text-lg">About Settings</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Settings are stored securely in the database and are only accessible to administrators.
            Changes to the DeepSeek API key will take effect immediately after saving.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}




