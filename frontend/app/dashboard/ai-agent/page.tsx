'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertCircle, CheckCircle, Clock, TrendingUp, Settings, Upload, Download, Calculator } from 'lucide-react';
import { useAuthStore } from '@/store/auth-store';

interface AIAgentStatus {
  deepseek_api_configured: boolean;
  huawei_api_configured: boolean;
  api_url_configured: boolean;
  overall_status: string;
  available_models: string[];
  recommended_models: Record<string, string>;
}

interface AIModelPerformance {
  model_name: string;
  operation_type: string;
  total_requests: number;
  successful_requests: number;
  failed_requests: number;
  average_response_time_ms: number;
  average_confidence_score: number;
}

interface AIAgentOperation {
  id: number;
  operation_type: string;
  module: string;
  status: string;
  processing_time_seconds: number;
  record_count: number;
  validation_score: number;
  created_at: string;
}

export default function AIAgentDashboard() {
  const [agentStatus, setAgentStatus] = useState<AIAgentStatus | null>(null);
  const [modelPerformance, setModelPerformance] = useState<AIModelPerformance[]>([]);
  const [recentOperations, setRecentOperations] = useState<AIAgentOperation[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  
  const { user } = useAuthStore();

  useEffect(() => {
    fetchAIAgentStatus();
    fetchModelPerformance();
    fetchRecentOperations();
  }, []);

  const fetchAIAgentStatus = async () => {
    try {
      const response = await fetch('/api/v1/ai-config/config-status', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        setAgentStatus(data);
      }
    } catch (error) {
      console.error('Failed to fetch AI agent status:', error);
    }
  };

  const fetchModelPerformance = async () => {
    try {
      // This would be a new endpoint to fetch model performance data
      // For now, we'll use mock data
      const mockPerformance: AIModelPerformance[] = [
        {
          model_name: 'qwen3-32b',
          operation_type: 'import',
          total_requests: 150,
          successful_requests: 145,
          failed_requests: 5,
          average_response_time_ms: 2500,
          average_confidence_score: 0.85,
        },
        {
          model_name: 'deepseek-v3.1',
          operation_type: 'export',
          total_requests: 200,
          successful_requests: 195,
          failed_requests: 5,
          average_response_time_ms: 1800,
          average_confidence_score: 0.92,
        },
        {
          model_name: 'deepseek-chat',
          operation_type: 'chat',
          total_requests: 500,
          successful_requests: 490,
          failed_requests: 10,
          average_response_time_ms: 800,
          average_confidence_score: 0.78,
        },
      ];
      setModelPerformance(mockPerformance);
    } catch (error) {
      console.error('Failed to fetch model performance:', error);
    }
  };

  const fetchRecentOperations = async () => {
    try {
      // This would be a new endpoint to fetch recent operations
      // For now, we'll use mock data
      const mockOperations: AIAgentOperation[] = [
        {
          id: 1,
          operation_type: 'import',
          module: 'IT_ASSETS',
          status: 'success',
          processing_time_seconds: 3.5,
          record_count: 150,
          validation_score: 0.92,
          created_at: new Date(Date.now() - 3600000).toISOString(),
        },
        {
          id: 2,
          operation_type: 'budget',
          module: 'FINANCE',
          status: 'success',
          processing_time_seconds: 5.2,
          record_count: 0,
          validation_score: 0.88,
          created_at: new Date(Date.now() - 7200000).toISOString(),
        },
        {
          id: 3,
          operation_type: 'export',
          module: 'TELECOM',
          status: 'failed',
          processing_time_seconds: 2.1,
          record_count: 75,
          validation_score: 0.65,
          created_at: new Date(Date.now() - 10800000).toISOString(),
        },
      ];
      setRecentOperations(mockOperations);
    } catch (error) {
      console.error('Failed to fetch recent operations:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'failed':
      case 'error':
        return <AlertCircle className="h-5 w-5 text-red-500" />;
      default:
        return <Clock className="h-5 w-5 text-yellow-500" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'healthy':
        return <Badge variant="default" className="bg-green-500">Healthy</Badge>;
      case 'degraded':
        return <Badge variant="default" className="bg-yellow-500">Degraded</Badge>;
      case 'unhealthy':
        return <Badge variant="default" className="bg-red-500">Unhealthy</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">AI Agent Dashboard</h1>
          <p className="text-muted-foreground">Monitor and manage your AI-powered operations</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm">
            <Settings className="h-4 w-4 mr-2" />
            Configure
          </Button>
          <Button size="sm">
            <TrendingUp className="h-4 w-4 mr-2" />
            View Analytics
          </Button>
        </div>
      </div>

      {/* Status Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">System Status</CardTitle>
            {agentStatus && getStatusBadge(agentStatus.overall_status)}
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">DeepSeek API</span>
                <Badge variant={agentStatus?.deepseek_api_configured ? "default" : "destructive"}>
                  {agentStatus?.deepseek_api_configured ? "Connected" : "Not Configured"}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Huawei API</span>
                <Badge variant={agentStatus?.huawei_api_configured ? "default" : "destructive"}>
                  {agentStatus?.huawei_api_configured ? "Connected" : "Not Configured"}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Model Performance</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {modelPerformance.length > 0 
                ? `${Math.round((modelPerformance.reduce((acc, model) => acc + model.successful_requests, 0) / modelPerformance.reduce((acc, model) => acc + model.total_requests, 0)) * 100)}%`
                : '0%'
              }
            </div>
            <p className="text-xs text-muted-foreground">Success Rate</p>
            <div className="mt-2">
              <Progress value={modelPerformance.length > 0 
                ? (modelPerformance.reduce((acc, model) => acc + model.successful_requests, 0) / modelPerformance.reduce((acc, model) => acc + model.total_requests, 0)) * 100
                : 0
              } className="h-2" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Recent Operations</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{recentOperations.length}</div>
            <p className="text-xs text-muted-foreground">Operations Today</p>
            <div className="mt-2 space-y-1">
              <div className="flex justify-between text-xs">
                <span>Success</span>
                <span className="text-green-500">{recentOperations.filter(op => op.status === 'success').length}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span>Failed</span>
                <span className="text-red-500">{recentOperations.filter(op => op.status === 'failed').length}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="operations">Operations</TabsTrigger>
          <TabsTrigger value="models">Models</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
              <CardDescription>Common AI agent operations</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Button variant="outline" className="justify-start">
                  <Upload className="h-4 w-4 mr-2" />
                  Import IT Assets
                </Button>
                <Button variant="outline" className="justify-start">
                  <Upload className="h-4 w-4 mr-2" />
                  Import Telecom
                </Button>
                <Button variant="outline" className="justify-start">
                  <Download className="h-4 w-4 mr-2" />
                  Export Data
                </Button>
                <Button variant="outline" className="justify-start">
                  <Calculator className="h-4 w-4 mr-2" />
                  Calculate Budget
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Available Models</CardTitle>
              <CardDescription>AI models configured for your system</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {agentStatus?.available_models?.map((model, index) => (
                  <div key={index} className="flex items-center justify-between p-2 border rounded-lg">
                    <span className="font-medium">{model}</span>
                    <Badge variant="secondary">Available</Badge>
                  </div>
                )) || (
                  <p className="text-muted-foreground">No models configured</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="operations" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Operations</CardTitle>
              <CardDescription>Latest AI agent activities</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {recentOperations.map((operation) => (
                  <div key={operation.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center space-x-3">
                      {getStatusIcon(operation.status)}
                      <div>
                        <p className="font-medium capitalize">{operation.operation_type} - {operation.module}</p>
                        <p className="text-sm text-muted-foreground">
                          {new Date(operation.created_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium">{operation.processing_time_seconds}s</p>
                      {operation.record_count > 0 && (
                        <p className="text-xs text-muted-foreground">{operation.record_count} records</p>
                      )}
                      {operation.validation_score && (
                        <p className="text-xs text-muted-foreground">
                          {Math.round(operation.validation_score * 100)}% validation
                        </p>
                      )}
                    </div>
                  </div>
                ))}
                {recentOperations.length === 0 && (
                  <p className="text-center text-muted-foreground py-8">No recent operations</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="models" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Model Performance</CardTitle>
              <CardDescription>AI model usage and performance metrics</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {modelPerformance.map((model, index) => (
                  <div key={index} className="border rounded-lg p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <h4 className="font-medium">{model.model_name}</h4>
                        <p className="text-sm text-muted-foreground capitalize">{model.operation_type}</p>
                      </div>
                      <Badge variant="secondary">
                        {Math.round((model.successful_requests / model.total_requests) * 100)}% success
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-muted-foreground">Total Requests</p>
                        <p className="font-medium">{model.total_requests}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Avg Response Time</p>
                        <p className="font-medium">{Math.round(model.average_response_time_ms)}ms</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Confidence Score</p>
                        <p className="font-medium">{Math.round(model.average_confidence_score * 100)}%</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Failed Requests</p>
                        <p className="font-medium text-red-500">{model.failed_requests}</p>
                      </div>
                    </div>
                  </div>
                ))}
                {modelPerformance.length === 0 && (
                  <p className="text-center text-muted-foreground py-8">No model performance data available</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Performance Analytics</CardTitle>
              <CardDescription>AI agent performance trends and insights</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8">
                <TrendingUp className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">Advanced analytics coming soon...</p>
                <p className="text-sm text-muted-foreground mt-2">
                  Performance charts and detailed analytics will be available in future updates.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}