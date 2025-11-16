'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Brain, 
  Zap, 
  BarChart3, 
  Settings, 
  Play, 
  Pause, 
  RefreshCw,
  TestTube,
  Activity,
  Clock,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import { Progress } from '@/components/ui/progress';

interface AIAgent {
  id: string;
  name: string;
  description: string;
  status: 'active' | 'inactive' | 'error' | 'training';
  model_type: string;
  configuration: Record<string, any>;
  performance_metrics: {
    total_requests: number;
    successful_requests: number;
    average_response_time: number;
    error_rate: number;
    last_used: string;
  };
  created_at: string;
  updated_at: string;
}

interface AgentTask {
  id: string;
  agent_id: string;
  task_type: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  progress: number;
  result: any;
  error_message: string;
  created_at: string;
  started_at: string;
  completed_at: string;
}

export default function AIAgentManagement() {
  const [agents, setAgents] = useState<AIAgent[]>([]);
  const [tasks, setTasks] = useState<AgentTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);

  useEffect(() => {
    fetchAgents();
    fetchTasks();
  }, []);

  const fetchAgents = async () => {
    try {
      const response = await fetch('/api/v1/ai-agents', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        setAgents(data.agents);
      } else {
        setError('Failed to fetch AI agents');
      }
    } catch (error) {
      console.error('Failed to fetch agents:', error);
      setError('Network error occurred');
    } finally {
      setLoading(false);
    }
  };

  const fetchTasks = async () => {
    try {
      const response = await fetch('/api/v1/ai-agents/tasks', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        setTasks(data.tasks);
      }
    } catch (error) {
      console.error('Failed to fetch tasks:', error);
    }
  };

  const createAgent = async (agentData: Partial<AIAgent>) => {
    try {
      const response = await fetch('/api/v1/ai-agents', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(agentData),
      });
      
      if (response.ok) {
        await fetchAgents();
        return true;
      } else {
        const errorData = await response.json();
        setError(`Failed to create agent: ${errorData.detail}`);
        return false;
      }
    } catch (error) {
      console.error('Failed to create agent:', error);
      setError('Network error occurred');
      return false;
    }
  };

  const updateAgent = async (agentId: string, updates: Partial<AIAgent>) => {
    try {
      const response = await fetch(`/api/v1/ai-agents/${agentId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates),
      });
      
      if (response.ok) {
        await fetchAgents();
        return true;
      } else {
        const errorData = await response.json();
        setError(`Failed to update agent: ${errorData.detail}`);
        return false;
      }
    } catch (error) {
      console.error('Failed to update agent:', error);
      setError('Network error occurred');
      return false;
    }
  };

  const deleteAgent = async (agentId: string) => {
    if (!confirm('Are you sure you want to delete this AI agent?')) {
      return false;
    }

    try {
      const response = await fetch(`/api/v1/ai-agents/${agentId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
      });
      
      if (response.ok) {
        await fetchAgents();
        return true;
      } else {
        const errorData = await response.json();
        setError(`Failed to delete agent: ${errorData.detail}`);
        return false;
      }
    } catch (error) {
      console.error('Failed to delete agent:', error);
      setError('Network error occurred');
      return false;
    }
  };

  const toggleAgentStatus = async (agentId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
    return await updateAgent(agentId, { status: newStatus });
  };

  const runHealthCheck = async (agentId: string) => {
    try {
      const response = await fetch(`/api/v1/ai-agents/${agentId}/health`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        // Update agent with health check results
        await fetchAgents();
        return data;
      } else {
        const errorData = await response.json();
        setError(`Health check failed: ${errorData.detail}`);
        return null;
      }
    } catch (error) {
      console.error('Health check error:', error);
      setError('Network error during health check');
      return null;
    }
  };

  const runAgentTask = async (agentId: string, taskType: string, taskData: any) => {
    try {
      const response = await fetch(`/api/v1/ai-agents/${agentId}/run-task`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          task_type: taskType,
          task_data: taskData,
        }),
      });
      
      if (response.ok) {
        const data = await response.json();
        await fetchTasks();
        return data;
      } else {
        const errorData = await response.json();
        setError(`Task execution failed: ${errorData.detail}`);
        return null;
      }
    } catch (error) {
      console.error('Task execution error:', error);
      setError('Network error during task execution');
      return null;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'active':
        return <Play className="h-4 w-4 text-green-500" />;
      case 'inactive':
        return <Pause className="h-4 w-4 text-gray-500" />;
      case 'error':
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      case 'training':
        return <RefreshCw className="h-4 w-4 text-blue-500 animate-spin" />;
      default:
        return <Settings className="h-4 w-4 text-gray-500" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <Badge className="bg-green-500">Active</Badge>;
      case 'inactive':
        return <Badge variant="secondary">Inactive</Badge>;
      case 'error':
        return <Badge variant="destructive">Error</Badge>;
      case 'training':
        return <Badge className="bg-blue-500">Training</Badge>;
      default:
        return <Badge variant="outline">Unknown</Badge>;
    }
  };

  const getTaskStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary">Pending</Badge>;
      case 'running':
        return <Badge className="bg-blue-500">Running</Badge>;
      case 'completed':
        return <Badge className="bg-green-500">Completed</Badge>;
      case 'failed':
        return <Badge variant="destructive">Failed</Badge>;
      default:
        return <Badge variant="outline">Unknown</Badge>;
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
          <h1 className="text-3xl font-bold">AI Agent Management</h1>
          <p className="text-muted-foreground">Manage and monitor your AI agents</p>
        </div>
        <Button onClick={() => {
          // Create a new agent with default configuration
          createAgent({
            name: 'New AI Agent',
            description: 'AI agent for trade operations',
            model_type: 'deepseek-chat',
            status: 'inactive',
            configuration: {
              max_tokens: 2048,
              temperature: 0.7,
              timeout: 30,
            },
          });
        }}>
          <Brain className="h-4 w-4 mr-2" />
          Create Agent
        </Button>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Agent Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Agents</CardTitle>
            <Brain className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{agents.length}</div>
            <p className="text-xs text-muted-foreground">Active agents</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <Zap className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {agents.filter(agent => agent.status === 'active').length}
            </div>
            <p className="text-xs text-muted-foreground">Currently running</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Tasks Running</CardTitle>
            <Activity className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {tasks.filter(task => task.status === 'running').length}
            </div>
            <p className="text-xs text-muted-foreground">Active tasks</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Response</CardTitle>
            <Clock className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {agents.length > 0 
                ? (agents.reduce((sum, agent) => sum + agent.performance_metrics.average_response_time, 0) / agents.length).toFixed(1)
                : '0.0'
              }s
            </div>
            <p className="text-xs text-muted-foreground">Average response time</p>
          </CardContent>
        </Card>
      </div>

      {/* AI Agents List */}
      <Card>
        <CardHeader>
          <CardTitle>AI Agents</CardTitle>
          <CardDescription>Your configured AI agents and their status</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {agents.length === 0 ? (
              <div className="text-center py-8">
                <Brain className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No AI agents configured yet</p>
                <Button className="mt-4" onClick={() => {
                  createAgent({
                    name: 'New AI Agent',
                    description: 'AI agent for trade operations',
                    model_type: 'deepseek-chat',
                    status: 'inactive',
                    configuration: {
                      max_tokens: 2048,
                      temperature: 0.7,
                      timeout: 30,
                    },
                  });
                }}>
                  Create Your First Agent
                </Button>
              </div>
            ) : (
              agents.map((agent) => (
                <div key={agent.id} className="border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center space-x-3">
                      {getStatusIcon(agent.status)}
                      <div>
                        <h4 className="font-medium">{agent.name}</h4>
                        <p className="text-sm text-muted-foreground">{agent.description}</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      {getStatusBadge(agent.status)}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toggleAgentStatus(agent.id, agent.status)}
                      >
                        {agent.status === 'active' ? 'Pause' : 'Activate'}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => runHealthCheck(agent.id)}
                      >
                        <RefreshCw className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => deleteAgent(agent.id)}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-3">
                    <div>
                      <p className="text-xs text-muted-foreground">Model Type</p>
                      <p className="text-sm font-medium">{agent.model_type}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Total Requests</p>
                      <p className="text-sm font-medium">{agent.performance_metrics.total_requests}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Success Rate</p>
                      <p className="text-sm font-medium">
                        {agent.performance_metrics.total_requests > 0 
                          ? ((agent.performance_metrics.successful_requests / agent.performance_metrics.total_requests) * 100).toFixed(1)
                          : '0.0'
                        }%
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Avg Response</p>
                      <p className="text-sm font-medium">{agent.performance_metrics.average_response_time.toFixed(1)}s</p>
                    </div>
                  </div>

                  <div className="flex space-x-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => runAgentTask(agent.id, 'import_analysis', {
                        trade_data: 'Sample import data for analysis',
                      })}
                    >
                      <BarChart3 className="h-4 w-4 mr-1" />
                      Test Import Analysis
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => runAgentTask(agent.id, 'budget_calculation', {
                        budget_data: 'Sample budget data for calculation',
                      })}
                    >
                      <TestTube className="h-4 w-4 mr-1" />
                      Test Budget Calculation
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Agent Tasks */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Tasks</CardTitle>
          <CardDescription>Recent AI agent tasks and their status</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {tasks.length === 0 ? (
              <div className="text-center py-8">
                <TestTube className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No tasks have been run yet</p>
              </div>
            ) : (
              tasks.slice(0, 5).map((task) => (
                <div key={task.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center space-x-3">
                    {getTaskStatusBadge(task.status)}
                    <div>
                      <p className="font-medium">{task.task_type}</p>
                      <p className="text-sm text-muted-foreground">
                        {task.agent_id} • {new Date(task.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    {task.status === 'running' && (
                      <Progress value={task.progress} className="w-20" />
                    )}
                    {task.status === 'completed' && task.result && (
                      <Badge variant="outline" className="bg-green-50">
                        Completed
                      </Badge>
                    )}
                    {task.status === 'failed' && (
                      <Badge variant="destructive">
                        Failed
                      </Badge>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}