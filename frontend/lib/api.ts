import axios, { AxiosInstance, AxiosResponse } from "axios"

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8077"

// Create axios instance
const apiClient: AxiosInstance = axios.create({
  baseURL: `${API_URL}/api/v1`,
  headers: {
    "Content-Type": "application/json",
  },
})

// Add request interceptor to include auth token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("access_token")
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Add response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Unauthorized - clear auth and redirect to login
      localStorage.removeItem("access_token")
      if (typeof window !== "undefined") {
        window.location.href = "/login"
      }
    }
    return Promise.reject(error)
  }
)

// Health check function
export async function checkBackendHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${API_URL}/health`, {
      method: "GET",
      signal: AbortSignal.timeout(3000),
    })
    return response.ok
  } catch {
    return false
  }
}

// Error message extraction helper
export function extractErrorMessage(error: any): string {
  if (!error) return "An unknown error occurred"
  if (typeof error === "string") return error
  if (error.response?.data?.detail) {
    const detail = error.response.data.detail
    if (typeof detail === "string") return detail
    if (Array.isArray(detail)) {
      return detail
        .map((err: any) => {
          if (typeof err === "string") return err
          if (err.msg) {
            const loc = err.loc ? err.loc.join(".") : ""
            return loc ? `${loc}: ${err.msg}` : err.msg
          }
          return JSON.stringify(err)
        })
        .join("; ")
    }
    if (typeof detail === "object") {
      if (detail.message) return detail.message
      if (detail.msg) return detail.msg
      return JSON.stringify(detail)
    }
  }
  if (error.message) return error.message
  if (error.code === "ERR_NETWORK" || error.code === "ECONNREFUSED") {
    return "Cannot connect to backend server. Please ensure the backend is running."
  }
  return "An unexpected error occurred"
}

// Auth API
export const authApi = {
  login: async (email: string, password: string) => {
    return apiClient.post("/auth/login", { email, password })
  },
  register: async (email: string, password: string, username: string, full_name?: string) => {
    return apiClient.post("/auth/register", { email, password, username, full_name })
  },
  getMe: async () => {
    return apiClient.get("/auth/me")
  },
}

// Users API
export const usersApi = {
  list: async () => {
    return apiClient.get("/users/")
  },
  get: async (id: number) => {
    return apiClient.get(`/users/${id}`)
  },
  create: async (data: any) => {
    return apiClient.post("/users/", data)
  },
  update: async (id: number, data: any) => {
    return apiClient.put(`/users/${id}`, data)
  },
  delete: async (id: number) => {
    return apiClient.delete(`/users/${id}`)
  },
}

// Permissions API
export const permissionsApi = {
  getMyPermissions: async () => {
    return apiClient.get("/permissions/my-permissions")
  },
  getUserPermissions: async (userId: number) => {
    return apiClient.get(`/permissions/user/${userId}`)
  },
  create: async (data: any) => {
    return apiClient.post("/permissions/", data)
  },
  update: async (id: number, data: any) => {
    return apiClient.put(`/permissions/${id}`, data)
  },
  delete: async (id: number) => {
    return apiClient.delete(`/permissions/${id}`)
  },
}

// Files API
export const filesApi = {
  upload: async (file: File, description?: string) => {
    const formData = new FormData()
    formData.append("file", file)
    if (description) {
      formData.append("description", description)
    }
    return apiClient.post("/files/upload", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    })
  },
  list: async () => {
    return apiClient.get("/files/")
  },
  get: async (id: number) => {
    return apiClient.get(`/files/${id}`)
  },
  getUrl: async (id: number) => {
    return apiClient.get(`/files/${id}/url`)
  },
  download: async (id: number) => {
    return apiClient.get(`/files/${id}/download`, {
      responseType: "blob",
    })
  },
  delete: async (id: number) => {
    return apiClient.delete(`/files/${id}`)
  },
}

// AI API
export const aiApi = {
  chat: async (messages: Array<{ role: string; content: string }>, context?: any) => {
    return apiClient.post("/ai/chat", { messages, context })
  },
  forecast: async (data: any) => {
    return apiClient.post("/ai/forecast", { data })
  },
  assetLifecycle: async (data: any) => {
    return apiClient.post("/ai/asset-lifecycle", { data })
  },
  taskAssignment: async (data: any) => {
    return apiClient.post("/ai/task-assignment", { data })
  },
}

// Modules API
export const modulesApi = {
  // IT Assets
  listITAssets: async () => {
    return apiClient.get("/modules/it-assets")
  },
  getITAsset: async (id: number) => {
    return apiClient.get(`/modules/it-assets/${id}`)
  },
  createITAsset: async (data: any) => {
    return apiClient.post("/modules/it-assets", data)
  },
  updateITAsset: async (id: number, data: any) => {
    return apiClient.put(`/modules/it-assets/${id}`, data)
  },
  deleteITAsset: async (id: number) => {
    return apiClient.delete(`/modules/it-assets/${id}`)
  },
  importITAssets: async (file: File, options?: { mapping?: any; dryRun?: boolean; translateTo?: string; autoFit?: boolean; useAI?: boolean }) => {
    const formData = new FormData()
    formData.append("file", file)
    if (options?.mapping) {
      formData.append("mapping", JSON.stringify(options.mapping))
    }
    if (options?.dryRun !== undefined) {
      formData.append("dry_run", String(options.dryRun))
    }
    const params = new URLSearchParams()
    if (options?.translateTo) params.append("translate_to", options.translateTo)
    if (options?.autoFit !== undefined) params.append("auto_fit", String(options.autoFit))
    const url = `/modules/it-assets/import${params.toString() ? '?' + params.toString() : ''}`
    return apiClient.post(url, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    })
  },
  importITAssetsWithForm: async (formData: FormData, options?: { translateTo?: string; autoFit?: boolean; useAI?: boolean }) => {
    const params = new URLSearchParams()
    if (options?.translateTo) params.append("translate_to", options.translateTo)
    if (options?.autoFit !== undefined) params.append("auto_fit", String(options.autoFit))
    const url = `/modules/it-assets/import${params.toString() ? '?' + params.toString() : ''}`
    return apiClient.post(url, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    })
  },
  exportITAssets: async (format: string = "xlsx", use_ai: boolean = true) => {
    return apiClient.get(`/modules/it-assets/export?format=${format}&use_ai=${use_ai}`, {
      responseType: "blob",
    })
  },
  
  // Telecom
  listTelecom: async () => {
    return apiClient.get("/modules/telecom")
  },
  createTelecom: async (data: any) => {
    return apiClient.post("/modules/telecom", data)
  },
  deleteTelecom: async (id: number) => {
    return apiClient.delete(`/modules/telecom/${id}`)
  },
  importTelecom: async (file: File, mapping?: any, dry_run?: boolean) => {
    const formData = new FormData()
    formData.append("file", file)
    if (mapping) {
      formData.append("mapping", JSON.stringify(mapping))
    }
    if (dry_run !== undefined) {
      formData.append("dry_run", String(dry_run))
    }
    return apiClient.post("/modules/telecom/import", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    })
  },
  exportTelecom: async (format: string = "csv") => {
    return apiClient.get(`/modules/telecom/export?format=${format}`, {
      responseType: "blob",
    })
  },
  
  // Finance
  listFinance: async () => {
    return apiClient.get("/modules/finance")
  },
  createFinance: async (data: any) => {
    return apiClient.post("/modules/finance", data)
  },
  calculateBudget: async () => {
    return apiClient.get("/modules/budget/calculate")
  },
  generateInvoicePDF: async (invoice: any) => {
    return apiClient.post("/modules/finance/invoices/pdf", invoice, {
      responseType: "blob",
    })
  },
  
  // Projects
  listProjects: async () => {
    return apiClient.get("/modules/projects")
  },
  createProject: async (data: any) => {
    return apiClient.post("/modules/projects", data)
  },
  
  // Tasks
  listTasks: async () => {
    return apiClient.get("/modules/tasks")
  },
  createTask: async (data: any) => {
    return apiClient.post("/modules/tasks", data)
  },
  updateTask: async (id: number, data: any) => {
    return apiClient.put(`/modules/tasks/${id}`, data)
  },
  deleteTask: async (id: number) => {
    return apiClient.delete(`/modules/tasks/${id}`)
  },
}

// Settings API
export const settingsApi = {
  list: async () => {
    return apiClient.get("/settings/")
  },
  get: async (key: string) => {
    return apiClient.get(`/settings/${key}`)
  },
  create: async (data: any) => {
    return apiClient.post("/settings/", data)
  },
  update: async (key: string, data: any) => {
    return apiClient.put(`/settings/${key}`, data)
  },
  delete: async (key: string) => {
    return apiClient.delete(`/settings/${key}`)
  },
}

// OBS Test API
export const obsApi = {
  test: async () => {
    // Add cache-busting parameter to prevent cached responses
    return apiClient.get("/obs/test", {
      params: {
        _t: Date.now()
      },
      headers: {
        "Cache-Control": "no-cache"
      }
    })
  },
  reload: async () => {
    return apiClient.post("/obs/reload")
  },
}

// AI Enhanced API
export const aiEnhancedApi = {
  importITAssets: async (data: any) => {
    return apiClient.post("/ai-enhanced/it-assets/import-ai", data)
  },
  importTelecom: async (data: any) => {
    return apiClient.post("/ai-enhanced/telecom/import-ai", data)
  },
  exportAI: async (data: any) => {
    return apiClient.post("/ai-enhanced/export-ai", data, {
      responseType: "blob",
    })
  },
  calculateBudgetAI: async (data: any) => {
    return apiClient.post("/ai-enhanced/budget/calculate-ai", data)
  },
  analyzeDataQuality: async (data: any) => {
    return apiClient.post("/ai-enhanced/analyze/data-quality", data)
  },
  analyzeBudgetOptimization: async (data: any) => {
    return apiClient.post("/ai-enhanced/analyze/budget-optimization", data)
  },
}

// AI Config API
export const aiConfigApi = {
  getConfigStatus: async () => {
    return apiClient.get("/ai-config/config-status")
  },
  testModel: async (data: any) => {
    return apiClient.post("/ai-config/test-model", data)
  },
  getModelRecommendations: async () => {
    return apiClient.get("/ai-config/model-recommendations")
  },
  healthCheck: async () => {
    return apiClient.get("/ai-config/health-check")
  },
  validateConfiguration: async (data: any) => {
    return apiClient.post("/ai-config/validate-configuration", data)
  },
}

