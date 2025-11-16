"use client"

import { useState, useRef, useEffect } from "react"
import { useMutation } from "@tanstack/react-query"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { aiApi } from "@/lib/api"
import { useAuthStore } from "@/store/auth-store"
import { useToast } from "@/components/ui/use-toast"
import { Send, Bot, Loader2 } from "lucide-react"

export default function AIAssistantPage() {
  const { hasPermission } = useAuthStore()
  const { toast } = useToast()
  const [message, setMessage] = useState("")
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const [messages, setMessages] = useState<Array<{ role: string; content: string }>>([
    { role: "assistant", content: "Hello! I'm your AI assistant powered by DeepSeek. How can I help you with IT assets, finance, projects, or any other questions today?" },
  ])

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  const chatMutation = useMutation({
    mutationFn: async (msg: string) => {
      const userMessage = { role: "user", content: msg }
      const updatedMessages = [...messages, userMessage]
      return aiApi.chat(updatedMessages)
    },
    onSuccess: (response) => {
      const newMessages = [
        ...messages,
        { role: "user", content: message },
        { role: "assistant", content: response.data.response },
      ]
      setMessages(newMessages)
      setMessage("")
    },
    onError: (error: any) => {
      const statusCode = error.response?.status
      const errorMsg = error.response?.data?.detail || error.message || "Failed to get AI response"
      
      // Handle 401 Unauthorized - token expired or invalid
      if (statusCode === 401) {
        toast({
          title: "Authentication Error",
          description: "Your session has expired. Please log in again.",
          variant: "destructive",
        })
        // Don't add error message to chat for auth errors - user will be redirected
        setMessage("")
        return
      }
      
      // Check for specific error types
      if (errorMsg.includes("API") || errorMsg.includes("key") || errorMsg.includes("DeepSeek")) {
        if (errorMsg.includes("content filter") || errorMsg.includes("sensitive") || errorMsg.includes("rephrase")) {
          // Content filtering error - provide helpful message
          toast({
            title: "Content Filtered",
            description: "Your message was flagged. Please rephrase and try again.",
            variant: "default",
          })
          setMessages([
            ...messages,
            { role: "user", content: message },
            { role: "assistant", content: "I apologize, but your message was flagged by content filters. Could you please rephrase your question? Try to avoid including sensitive information, personal data, or potentially harmful content. I'm here to help with IT assets, finance, projects, and general questions!" },
          ])
        } else {
          toast({
            title: "DeepSeek API Error",
            description: "Please configure your DeepSeek API key in Settings (Admin only).",
            variant: "destructive",
          })
          setMessages([
            ...messages,
            { role: "user", content: message },
            { role: "assistant", content: `Sorry, I encountered an error: ${errorMsg}. Please check your DeepSeek API configuration in Settings.` },
          ])
        }
      } else if (errorMsg.includes("rate limit")) {
        toast({
          title: "Rate Limit Exceeded",
          description: "Please wait a moment and try again.",
          variant: "default",
        })
        setMessages([
          ...messages,
          { role: "user", content: message },
          { role: "assistant", content: "I'm currently experiencing high demand. Please wait a moment and try again. Thank you for your patience!" },
        ])
      } else {
        toast({
          title: "Error",
          description: errorMsg,
          variant: "destructive",
        })
        setMessages([
          ...messages,
          { role: "user", content: message },
          { role: "assistant", content: `Sorry, I encountered an error: ${errorMsg}. Please try rephrasing your question or check your DeepSeek API configuration in Settings.` },
        ])
      }
      setMessage("")
    },
  })

  const handleSend = () => {
    if (!message.trim() || chatMutation.isPending) return
    chatMutation.mutate(message)
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  if (!hasPermission("ai_assistant", "can_view")) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">You don't have permission to access this module.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-3 mb-2">
          <Bot className="h-7 w-7 text-violet-500" />
          <span className="bg-gradient-to-r from-violet-500 to-purple-500 bg-clip-text text-transparent">AI Assistant</span>
        </h1>
        <p className="text-muted-foreground">
          Powered by DeepSeek AI - Ask questions about IT assets, finance, projects, and more
        </p>
      </div>

      <Card className="min-h-[600px] max-h-[calc(100vh-250px)] flex flex-col border-0 shadow-xl glass-effect animate-3d-hover">
        <CardHeader className="border-b border-border/50 flex-shrink-0">
          <CardTitle className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-violet-500 icon-3d" />
            Chat with DeepSeek AI
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 flex flex-col p-4 min-h-0">
          <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-2 min-h-0">
            {(Array.isArray(messages) ? messages : []).map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"} slide-in`}
                style={{ animationDelay: `${idx * 50}ms` }}
              >
                <div
                  className={`max-w-[80%] rounded-lg p-4 shadow-md ${
                    msg.role === "user"
                      ? "bg-gradient-to-r from-blue-500 to-cyan-500 text-white"
                      : "bg-card border border-border glass-effect"
                  }`}
                >
                  {msg.role === "assistant" && (
                    <div className="flex items-center gap-2 mb-2">
                      <Bot className="h-4 w-4 text-violet-500" />
                      <span className="text-xs font-semibold text-muted-foreground">DeepSeek AI</span>
                    </div>
                  )}
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                </div>
              </div>
            ))}
            {chatMutation.isPending && (
              <div className="flex justify-start">
                <div className="bg-card border border-border rounded-lg p-4 shadow-md glass-effect">
                  <div className="flex items-center gap-2">
                    <Bot className="h-4 w-4 text-violet-500" />
                    <Loader2 className="h-4 w-4 animate-spin text-violet-500" />
                    <span className="text-sm text-muted-foreground">Thinking...</span>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
          <div className="flex gap-2 pt-4 border-t border-border/50 flex-shrink-0">
            <Input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Ask me anything about IT assets, finance, projects..."
              disabled={chatMutation.isPending}
              className="flex-1"
            />
            <Button
              onClick={handleSend}
              disabled={chatMutation.isPending || !message.trim()}
              className="bg-gradient-to-r from-violet-500 to-purple-500 hover:from-violet-600 hover:to-purple-600"
            >
              {chatMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}


