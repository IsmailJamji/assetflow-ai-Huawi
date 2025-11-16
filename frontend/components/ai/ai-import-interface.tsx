'use client';

import React, { useState, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Upload, 
  FileText, 
  CheckCircle, 
  AlertCircle, 
  Clock,
  Download,
  Settings,
  BarChart3,
  RefreshCw
} from 'lucide-react';
import { useDropzone } from 'react-dropzone';

interface ImportResult {
  status: string;
  imported_count: number;
  validation_report: {
    validation_score: number;
    issues: string[];
    warnings: string[];
  };
  ai_insights: {
    structure_analysis: any;
    mapping_confidence: number;
    recommendations: string[];
  };
  warnings: string[];
  recommendations: string[];
  processing_time: number;
}

interface AIImportInterfaceProps {
  module: 'it-assets' | 'telecom';
  title: string;
  description: string;
  acceptedFormats?: string[];
  maxFileSize?: number;
}

export default function AIImportInterface({ 
  module, 
  title, 
  description, 
  acceptedFormats = ['.csv', '.xlsx', '.json'],
  maxFileSize = 50 * 1024 * 1024 // 50MB
}: AIImportInterfaceProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [importStatus, setImportStatus] = useState<'idle' | 'uploading' | 'processing' | 'completed' | 'error'>('idle');
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [progress, setProgress] = useState(0);
  const [aiMode, setAiMode] = useState<'ensemble' | 'qwen' | 'deepseek'>('ensemble');
  const [validationLevel, setValidationLevel] = useState<'strict' | 'moderate' | 'lenient'>('moderate');
  const [autoCorrect, setAutoCorrect] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (file) {
      if (file.size > maxFileSize) {
        setError(`File size exceeds maximum allowed size of ${maxFileSize / (1024 * 1024)}MB`);
        return;
      }
      setSelectedFile(file);
      setError(null);
      setImportStatus('idle');
      setImportResult(null);
    }
  }, [maxFileSize]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/json': ['.json'],
    },
    maxFiles: 1,
    multiple: false,
  });

  const handleImport = async () => {
    if (!selectedFile) return;

    setImportStatus('uploading');
    setProgress(0);
    setError(null);

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      // Simulate upload progress
      const progressInterval = setInterval(() => {
        setProgress(prev => Math.min(prev + 10, 90));
      }, 200);

      const response = await fetch(`/api/v1/ai-enhanced/${module}/import-ai`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
        body: formData,
        // Note: Don't set Content-Type header when using FormData
      });

      clearInterval(progressInterval);
      setProgress(100);

      if (response.ok) {
        const result = await response.json();
        setImportResult(result);
        setImportStatus('completed');
        
        // Reset progress after completion
        setTimeout(() => setProgress(0), 1000);
      } else {
        const errorData = await response.json();
        setError(errorData.detail || 'Import failed');
        setImportStatus('error');
        setProgress(0);
      }
    } catch (error) {
      console.error('Import error:', error);
      setError('Network error occurred during import');
      setImportStatus('error');
      setProgress(0);
    }
  };

  const resetImport = () => {
    setSelectedFile(null);
    setImportStatus('idle');
    setImportResult(null);
    setProgress(0);
    setError(null);
  };

  const downloadReport = () => {
    if (!importResult) return;

    const report = {
      module,
      import_date: new Date().toISOString(),
      file_name: selectedFile?.name,
      results: importResult,
      ai_configuration: {
        ai_mode,
        validation_level,
        auto_correct,
      },
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai_import_report_${module}_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'error':
        return <AlertCircle className="h-5 w-5 text-red-500" />;
      default:
        return <Clock className="h-5 w-5 text-yellow-500" />;
    }
  };

  const getValidationScoreColor = (score: number) => {
    if (score >= 0.9) return 'text-green-600';
    if (score >= 0.7) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <div className="space-y-6">
      {/* Configuration Panel */}
      <Card>
        <CardHeader>
          <CardTitle>AI Configuration</CardTitle>
          <CardDescription>Configure AI agent settings for optimal import results</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">AI Mode</label>
              <select 
                value={aiMode} 
                onChange={(e) => setAiMode(e.target.value as any)}
                className="w-full p-2 border rounded-md"
                disabled={importStatus !== 'idle'}
              >
                <option value="ensemble">Ensemble (Recommended)</option>
                <option value="qwen">Qwen3-32B</option>
                <option value="deepseek">DeepSeek-v3.1</option>
              </select>
              <p className="text-xs text-muted-foreground mt-1">
                Ensemble combines multiple models for best results
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Validation Level</label>
              <select 
                value={validationLevel} 
                onChange={(e) => setValidationLevel(e.target.value as any)}
                className="w-full p-2 border rounded-md"
                disabled={importStatus !== 'idle'}
              >
                <option value="strict">Strict</option>
                <option value="moderate">Moderate (Recommended)</option>
                <option value="lenient">Lenient</option>
              </select>
              <p className="text-xs text-muted-foreground mt-1">
                How strictly to validate imported data
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Auto Correction</label>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="auto-correct"
                  checked={autoCorrect}
                  onChange={(e) => setAutoCorrect(e.target.checked)}
                  disabled={importStatus !== 'idle'}
                  className="rounded border-gray-300"
                />
                <label htmlFor="auto-correct" className="text-sm">
                  Enable automatic data correction
                </label>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                AI will attempt to fix common data issues
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* File Upload Section */}
      <Card>
        <CardHeader>
          <CardTitle>Upload File</CardTitle>
          <CardDescription>
            Upload your {title.toLowerCase()} data file for AI-powered import
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div 
            {...getRootProps()} 
            className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
              isDragActive ? 'border-primary bg-primary/5' : 'border-gray-300 hover:border-gray-400'
            } ${selectedFile ? 'border-green-300 bg-green-50' : ''}`}
          >
            <input {...getInputProps()} />
            <div className="space-y-4">
              <Upload className="mx-auto h-12 w-12 text-gray-400" />
              <div>
                <p className="text-lg font-medium">
                  {isDragActive ? 'Drop your file here' : 'Drag & drop your file here'}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  or click to select a file
                </p>
              </div>
              <div className="text-xs text-muted-foreground">
                <p>Supported formats: {acceptedFormats.join(', ')}</p>
                <p>Maximum file size: {maxFileSize / (1024 * 1024)}MB</p>
              </div>
            </div>
          </div>

          {selectedFile && (
            <div className="mt-4 p-4 bg-gray-50 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <FileText className="h-5 w-5 text-blue-500" />
                  <div>
                    <p className="font-medium">{selectedFile.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {(selectedFile.size / 1024).toFixed(2)} KB
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedFile(null)}
                  disabled={importStatus !== 'idle'}
                >
                  Remove
                </Button>
              </div>
            </div>
          )}

          {error && (
            <Alert variant="destructive" className="mt-4">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Import Progress */}
      {importStatus !== 'idle' && (
        <Card>
          <CardHeader>
            <CardTitle>Import Progress</CardTitle>
            <CardDescription>AI is processing your file...</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Progress value={progress} className="w-full" />
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>
                  {importStatus === 'uploading' && 'Uploading file...'}
                  {importStatus === 'processing' && 'AI is analyzing your data...'}
                  {importStatus === 'completed' && 'Import completed successfully!'}
                  {importStatus === 'error' && 'Import failed'}
                </span>
                <span>{progress}%</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Import Results */}
      {importResult && (
        <Card>
          <CardHeader>
            <CardTitle>Import Results</CardTitle>
            <CardDescription>AI-powered analysis and recommendations</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Status Summary */}
            <div className="flex items-center space-x-3 p-4 bg-green-50 rounded-lg">
              {getStatusIcon(importResult.status)}
              <div>
                <p className="font-medium text-green-800">Import Completed Successfully</p>
                <p className="text-sm text-green-600">
                  {importResult.imported_count} records imported in {importResult.processing_time.toFixed(2)} seconds
                </p>
              </div>
            </div>

            {/* Validation Score */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="font-medium">Data Quality Score</span>
                <span className={`font-bold ${getValidationScoreColor(importResult.validation_report?.validation_score || 0)}`}>
                  {Math.round((importResult.validation_report?.validation_score || 0) * 100)}%
                </span>
              </div>
              <Progress 
                value={(importResult.validation_report?.validation_score || 0) * 100} 
                className="w-full"
              />
              <p className="text-sm text-muted-foreground">
                AI confidence: {Math.round((importResult.ai_insights?.mapping_confidence || 0) * 100)}%
              </p>
            </div>

            {/* Issues and Warnings */}
            {importResult.validation_report?.issues && importResult.validation_report.issues.length > 0 && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  <div className="space-y-1">
                    <p className="font-medium">Data Issues Found:</p>
                    {importResult.validation_report.issues.map((issue, index) => (
                      <p key={index} className="text-sm">• {issue}</p>
                    ))}
                  </div>
                </AlertDescription>
              </Alert>
            )}

            {importResult.validation_report?.warnings && importResult.validation_report.warnings.length > 0 && (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  <div className="space-y-1">
                    <p className="font-medium">Warnings:</p>
                    {importResult.validation_report.warnings.map((warning, index) => (
                      <p key={index} className="text-sm">• {warning}</p>
                    ))}
                  </div>
                </AlertDescription>
              </Alert>
            )}

            {/* AI Recommendations */}
            {importResult.ai_insights?.recommendations && importResult.ai_insights.recommendations.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-medium flex items-center">
                  <BarChart3 className="h-4 w-4 mr-2" />
                  AI Recommendations
                </h4>
                <div className="space-y-1">
                  {importResult.ai_insights.recommendations.map((recommendation, index) => (
                    <p key={index} className="text-sm text-muted-foreground">• {recommendation}</p>
                  ))}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex space-x-3">
              <Button onClick={downloadReport}>
                <Download className="h-4 w-4 mr-2" />
                Download Report
              </Button>
              <Button variant="outline" onClick={resetImport}>
                <RefreshCw className="h-4 w-4 mr-2" />
                Import Another File
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Import Button */}
      {selectedFile && importStatus === 'idle' && (
        <div className="flex justify-center">
          <Button onClick={handleImport} size="lg">
            <Upload className="h-5 w-5 mr-2" />
            Start AI-Powered Import
          </Button>
        </div>
      )}
    </div>
  );
}