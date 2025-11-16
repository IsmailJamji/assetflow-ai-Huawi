"use client"

import React, { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

type Mapping = { [key: string]: string }

export default function MappingPreviewDialog({
  open,
  onOpenChange,
  proposedMapping,
  sample,
  translatedHeaders,
  mappingConfidence,
  mappingReasoning,
  onConfirm,
  onRegenerate,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  proposedMapping: Mapping
  sample: any[]
  translatedHeaders?: Record<string, string> | null
  mappingConfidence?: number | null
  mappingReasoning?: string | null
  onConfirm: (mapping: Mapping, options?: { translateTo?: string; autoFit?: boolean }) => void
  onRegenerate?: (model: string, options?: { translateTo?: string; autoFit?: boolean }) => void
}) {
  const [mapping, setMapping] = useState<Mapping>(proposedMapping || {})
  const [selectedModel, setSelectedModel] = useState<string>("default")
  const [isRegenerating, setIsRegenerating] = useState(false)
  const [autoFit, setAutoFit] = useState<boolean>(true)
  const [translateTo, setTranslateTo] = useState<string>("none")

  React.useEffect(() => {
    setMapping(proposedMapping || {})
  }, [proposedMapping])

  // Load preferences from localStorage on mount
  React.useEffect(() => {
    try {
      const lastModel = localStorage.getItem("import_last_model")
      const lastAutoFit = localStorage.getItem("import_auto_fit")
      if (lastModel) setSelectedModel(lastModel)
      if (lastAutoFit !== null) setAutoFit(lastAutoFit === "true")
    } catch (e) {
      // ignore
    }
  }, [])

  // Persist preferences
  React.useEffect(() => {
    try {
      localStorage.setItem("import_last_model", selectedModel)
      localStorage.setItem("import_auto_fit", autoFit ? "true" : "false")
    } catch (e) {
      // ignore
    }
  }, [selectedModel, autoFit])

  const setPair = (src: string, val: string) => {
    setMapping((m) => ({ ...m, [src]: val }))
  }

  const removePair = (src: string) => {
    setMapping((m) => {
      const copy = { ...m }
      delete copy[src]
      return copy
    })
  }

  const handleRegenerate = async () => {
    if (onRegenerate && selectedModel && selectedModel !== "default") {
      setIsRegenerating(true)
      try {
        await onRegenerate(selectedModel, { translateTo: translateTo !== "none" ? translateTo : undefined, autoFit })
      } finally {
        setIsRegenerating(false)
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import Preview & Column Mapping</DialogTitle>
          <DialogDescription>
            Review the AI-proposed column mapping and preview of data that will be imported. You can edit the target field for any source column before confirming.
            {mappingConfidence !== null && mappingConfidence !== undefined && (
              <span className="block mt-1 text-xs">
                Mapping Confidence: <span className="font-semibold">{Math.round(mappingConfidence * 100)}%</span>
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* AI Configuration Section */}
          <div className="border rounded-lg p-4 bg-muted/50">
            <h4 className="font-medium mb-3 text-sm">AI Configuration</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium mb-2 block">AI Model</label>
                <Select value={selectedModel} onValueChange={setSelectedModel}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select model" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">Default (deepseek-chat)</SelectItem>
                    <SelectItem value="Qwen3-32B">Qwen3-32B (Powerful Analysis)</SelectItem>
                    <SelectItem value="deepseek-v3">DeepSeek V3 (Advanced)</SelectItem>
                    <SelectItem value="deepseek-reasoner">DeepSeek Reasoner (Complex Tasks)</SelectItem>
                  </SelectContent>
                </Select>
                {selectedModel !== "default" && onRegenerate && (
                  <Button 
                    onClick={handleRegenerate} 
                    disabled={isRegenerating} 
                    size="sm" 
                    variant="outline"
                    className="mt-2 w-full"
                  >
                    {isRegenerating ? "Regenerating..." : "Regenerate Mapping"}
                  </Button>
                )}
              </div>
              
              <div className="space-y-3">
                <div>
                  <label className="text-sm font-medium mb-2 block">Translation</label>
                  <Select value={translateTo} onValueChange={setTranslateTo}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="No translation" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No translation</SelectItem>
                      <SelectItem value="en">English</SelectItem>
                      <SelectItem value="fr">French</SelectItem>
                      <SelectItem value="es">Spanish</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={autoFit} 
                    onChange={(e) => setAutoFit(e.target.checked)}
                    className="cursor-pointer"
                  />
                  <span>Auto-fit column mapping</span>
                </label>
              </div>
            </div>
          </div>

          {/* Column Mapping Section */}
          <div className="border rounded-lg p-4 bg-muted/30">
            <h4 className="font-medium mb-3 text-sm">Column Mapping</h4>
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {Object.entries(mapping).length === 0 ? (
                <div className="text-sm text-muted-foreground p-2">No mapping proposed. You can map columns manually.</div>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-12 gap-2 text-xs font-semibold text-muted-foreground pb-2 border-b">
                    <div className="col-span-4">Source Column</div>
                    <div className="col-span-4">Target Field</div>
                    <div className="col-span-3">Translation</div>
                    <div className="col-span-1"></div>
                  </div>
                  {Object.entries(mapping).map(([src, tgt]) => (
                    <div key={src} className="grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-4 text-sm break-words font-medium">{src}</div>
                      <div className="col-span-4">
                        <Input 
                          className="text-sm h-8" 
                          value={tgt} 
                          onChange={(e) => setPair(src, e.target.value)}
                          placeholder="target field"
                        />
                      </div>
                      <div className="col-span-3 text-xs text-muted-foreground">
                        {translatedHeaders && translatedHeaders[src] ? translatedHeaders[src] : "—"}
                      </div>
                      <div className="col-span-1">
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => removePair(src)}
                          className="h-8 w-8 p-0"
                        >
                          ×
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {mappingReasoning && (
              <div className="mt-3 p-2 bg-blue-50 dark:bg-blue-950/20 rounded text-xs text-muted-foreground border border-blue-200 dark:border-blue-800">
                <strong>AI Reasoning:</strong> {mappingReasoning}
              </div>
            )}
          </div>

          {/* Sample rows display - Enhanced table view */}
          <div>
            <h4 className="font-medium mb-3">Preview of Data to be Imported</h4>
            {sample && sample.length > 0 ? (
              <div className="border rounded-lg overflow-hidden">
                <div className="overflow-x-auto max-h-[400px]">
                  <table className="w-full text-sm">
                    <thead className="bg-muted sticky top-0">
                      <tr>
                        {Object.keys(sample[0] || {}).map((key) => (
                          <th key={key} className="px-3 py-2 text-left font-semibold border-b text-xs whitespace-nowrap">
                            {key}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sample.map((row, i) => (
                        <tr key={i} className={i % 2 === 0 ? "bg-background" : "bg-muted/30"}>
                          {Object.keys(sample[0] || {}).map((key) => {
                            const value = row[key]
                            const displayValue = value !== null && value !== undefined && value !== "" 
                              ? String(value) 
                              : "—"
                            return (
                              <td key={key} className="px-3 py-2 border-b text-xs max-w-[200px] truncate" title={displayValue}>
                                {displayValue}
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="px-3 py-2 bg-muted/50 text-xs text-muted-foreground border-t">
                  Showing {sample.length} sample row(s) from your file. {sample.length >= 10 ? "More rows will be imported." : "All rows shown."}
                </div>
              </div>
            ) : (
              <div className="text-sm text-muted-foreground p-4 border rounded-lg bg-muted/30">
                <p className="font-medium mb-2">No sample rows available.</p>
                <p className="text-xs">The file may be empty, could not be parsed, or contains no valid data rows.</p>
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <div className="flex gap-2 w-full">
            <Button 
              variant="outline" 
              onClick={() => onOpenChange(false)}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button 
              onClick={async () => {
                // IMPORTANT: Only import when user clicks this button
                // Don't close dialog until import is confirmed
                try {
                  await onConfirm(mapping, { translateTo: translateTo !== "none" ? translateTo : undefined, autoFit })
                  // Dialog will be closed by onConfirm after successful import
                } catch (error) {
                  // Error handling is done in onConfirm
                  console.error("Import error:", error)
                  // Keep dialog open on error so user can retry or cancel
                }
              }}
              className="flex-1"
            >
              Confirm and Import
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
