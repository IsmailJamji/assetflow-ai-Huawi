'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Progress } from '@/components/ui/progress';
import { Switch } from '@/components/ui/switch';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { 
  Brain, 
  Save, 
  RotateCcw,
  TestTube,
  Settings,
  Play,
  AlertCircle,
  CheckCircle,
  BarChart3,
  Download,
  Upload,
  Copy,
  RefreshCw,
  TrendingUp,
  DollarSign,
  Clock,
  Zap,
  Star,
  Filter,
  Search,
  ChevronDown,
  Eye,
  EyeOff
} from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

// Chart.js for performance analytics
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
);

interface AIAgentConfig {
  id?: string;
  name: string;
  description: string;
  model_type: string;
  status: 'active' | 'inactive' | 'training';
  configuration: {
    max_tokens: number;
    temperature: number;
    timeout: number;
    system_prompt?: string;
    custom_parameters?: Record<string, any>;
  };
}

interface ModelPerformance {
  model: string;
  accuracy: number;
  speed: number;
  cost: number;
  reliability: number;
}

interface ConfigurationTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  config: Partial<AIAgentConfig>;
  icon: React.ReactNode;
}

interface TestScenario {
  id: string;
  name: string;
  description: string;
  input: string;
  expectedOutput?: string;
  category: string;
}

interface UsageAnalytics {
  totalRequests: number;
  averageResponseTime: number;
  totalCost: number;
  successRate: number;
  topModels: { model: string; usage: number }[];
  dailyUsage: { date: string; requests: number }[];
}

const DEFAULT_CONFIG: AIAgentConfig = {
  name: '',
  description: '',
  model_type: 'deepseek-chat',
  status: 'inactive',
  configuration: {
    max_tokens: 2048,
    temperature: 0.7,
    timeout: 30,
    system_prompt: '',
    custom_parameters: {},
  },
};

const MODEL_TYPES = [
  { value: 'deepseek-chat', label: 'DeepSeek Chat' },
  { value: 'deepseek-coder', label: 'DeepSeek Coder' },
  { value: 'gpt-4', label: 'GPT-4' },
  { value: 'gpt-3.5-turbo', label: 'GPT-3.5 Turbo' },
  { value: 'claude-3-sonnet', label: 'Claude 3 Sonnet' },
  { value: 'claude-3-haiku', label: 'Claude 3 Haiku' },
];

const CONFIGURATION_TEMPLATES: ConfigurationTemplate[] = [
  {
    id: 'import-agent',
    name: 'Import Processing Agent',
    description: 'Optimized for data import and validation tasks',
    category: 'Data Processing',
    icon: <Upload className="h-4 w-4" />,
    config: {
      model_type: 'deepseek-coder',
      configuration: {
        max_tokens: 4096,
        temperature: 0.3,
        timeout: 60,
        system_prompt: 'You are a data processing specialist focused on accurate import validation and transformation.'
      }
    }
  },
  {
    id: 'budget-agent',
    name: 'Budget Analysis Agent',
    description: 'Specialized for financial analysis and budget planning',
    category: 'Financial',
    icon: <DollarSign className="h-4 w-4" />,
    config: {
      model_type: 'gpt-4',
      configuration: {
        max_tokens: 2048,
        temperature: 0.5,
        timeout: 45,
        system_prompt: 'You are a financial analyst specializing in budget analysis and planning.'
      }
    }
  },
  {
    id: 'creative-agent',
    name: 'Creative Content Agent',
    description: 'Optimized for creative writing and content generation',
    category: 'Content',
    icon: <Star className="h-4 w-4" />,
    config: {
      model_type: 'claude-3-sonnet',
      configuration: {
        max_tokens: 4096,
        temperature: 0.8,
        timeout: 30,
        system_prompt: 'You are a creative assistant focused on generating engaging and original content.'
      }
    }
  },
  {
    id: 'technical-agent',
    name: 'Technical Support Agent',
    description: 'Specialized for technical troubleshooting and support',
    category: 'Support',
    icon: <Zap className="h-4 w-4" />,
    config: {
      model_type: 'deepseek-coder',
      configuration: {
        max_tokens: 2048,
        temperature: 0.2,
        timeout: 30,
        system_prompt: 'You are a technical support specialist focused on accurate and helpful troubleshooting.'
      }
    }
  }
];

const TEST_SCENARIOS: TestScenario[] = [
  {
    id: 'data-validation',
    name: 'Data Validation Test',
    description: 'Test data validation and error handling',
    category: 'Data Processing',
    input: 'Validate this dataset: {\"name\": \"John\", \"age\": 25, \"email\": \"invalid-email\"}'
  },
  {
    id: 'budget-calculation',
    name: 'Budget Calculation Test',
    description: 'Test financial calculation accuracy',
    category: 'Financial',
    input: 'Calculate the monthly budget allocation for income: $5000, expenses: $3200, savings goal: $1000'
  },
  {
    id: 'creative-writing',
    name: 'Creative Writing Test',
    description: 'Test creative content generation',
    category: 'Content',
    input: 'Write a compelling product description for a new eco-friendly water bottle'
  },
  {
    id: 'technical-troubleshooting',
    name: 'Technical Troubleshooting Test',
    description: 'Test technical problem-solving abilities',
    category: 'Support',
    input: 'Help troubleshoot: My computer won\'t start and makes beeping sounds'
  }
];

export default function AIAgentConfiguration() {
  const [config, setConfig] = useState<AIAgentConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);
  
  // New state for enterprise features
  const [activeTab, setActiveTab] = useState('basic');
  const [modelPerformance, setModelPerformance] = useState<ModelPerformance[]>([
    { model: 'DeepSeek Chat', accuracy: 85, speed: 92, cost: 75, reliability: 88 },
    { model: 'GPT-4', accuracy: 95, speed: 70, cost: 45, reliability: 92 },
    { model: 'Claude 3 Sonnet', accuracy: 90, speed: 80, cost: 60, reliability: 90 },
    { model: 'GPT-3.5 Turbo', accuracy: 80, speed: 95, cost: 90, reliability: 85 }
  ]);
  
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [showTemplates, setShowTemplates] = useState(false);
  const [batchTesting, setBatchTesting] = useState(false);
  const [batchResults, setBatchResults] = useState<any[]>([]);
  const [selectedScenarios, setSelectedScenarios] = useState<string[]>([]);
  
  const [usageAnalytics, setUsageAnalytics] = useState<UsageAnalytics>({
    totalRequests: 12543,
    averageResponseTime: 2.3,
    totalCost: 487.50,
    successRate: 96.8,
    topModels: [
      { model: 'DeepSeek Chat', usage: 45 },
      { model: 'GPT-4', usage: 30 },
      { model: 'Claude 3 Sonnet', usage: 25 }
    ],
    dailyUsage: [
      { date: '2024-01-01', requests: 850 },
      { date: '2024-01-02', requests: 920 },
      { date: '2024-01-03', requests: 780 },
      { date: '2024-01-04', requests: 1100 },
      { date: '2024-01-05', requests: 950 },
      { date: '2024-01-06', requests: 1050 },
      { date: '2024-01-07', requests: 890 }
    ]
  });
  
  const [configExport, setConfigExport] = useState('');
  const [showExport, setShowExport] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [isValid, setIsValid] = useState(true);
  
  // Advanced parameter controls
  const [topP, setTopP] = useState(0.9);
  const [frequencyPenalty, setFrequencyPenalty] = useState(0.0);
  const [presencePenalty, setPresencePenalty] = useState(0.0);
  const [showAdvancedParams, setShowAdvancedParams] = useState(false);
  
  // Mobile responsive states
  const [isMobile, setIsMobile] = useState(false);
  const [collapsedSections, setCollapsedSections] = useState<string[]>([]);

  const handleInputChange = (field: string, value: any) => {
    setConfig(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleConfigChange = (field: string, value: any) => {
    setConfig(prev => ({
      ...prev,
      configuration: {
        ...prev.configuration,
        [field]: value,
      },
    }));
  };

  const handleCustomParamChange = (key: string, value: string) => {
    setConfig(prev => ({
      ...prev,
      configuration: {
        ...prev.configuration,
        custom_parameters: {
          ...prev.configuration.custom_parameters,
          [key]: value,
        },
      },
    }));
  };

  const addCustomParameter = () => {
    const key = prompt('Enter parameter name:');
    if (key && !config.configuration.custom_parameters?.hasOwnProperty(key)) {
      handleCustomParamChange(key, '');
    }
  };

  const removeCustomParameter = (key: string) => {
    setConfig(prev => {
      const newCustomParams = { ...prev.configuration.custom_parameters };
      delete newCustomParams[key];
      return {
        ...prev,
        configuration: {
          ...prev.configuration,
          custom_parameters: newCustomParams,
        },
      };
    });
  };

  const saveConfiguration = async () => {
    if (!config.name.trim()) {
      setError('Agent name is required');
      return;
    }

    if (!config.description.trim()) {
      setError('Agent description is required');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const endpoint = config.id ? `/api/v1/ai-agents/${config.id}` : '/api/v1/ai-agents';
      const method = config.id ? 'PUT' : 'POST';

      const response = await fetch(endpoint, {
        method,
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(config),
      });

      if (response.ok) {
        const data = await response.json();
        if (!config.id) {
          setConfig(prev => ({ ...prev, id: data.agent.id }));
        }
        setSuccess('Configuration saved successfully!');
        setTimeout(() => setSuccess(null), 3000);
      } else {
        const errorData = await response.json();
        setError(`Failed to save configuration: ${errorData.detail}`);
      }
    } catch (error) {
      console.error('Failed to save configuration:', error);
      setError('Network error occurred');
    } finally {
      setLoading(false);
    }
  };

  const testConfiguration = async () => {
    if (!config.id) {
      setError('Please save the configuration first');
      return;
    }

    setTesting(true);
    setError(null);
    setTestResult(null);

    try {
      const response = await fetch(`/api/v1/ai-agents/${config.id}/test`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          test_input: 'This is a test message to verify the agent configuration',
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setTestResult(data);
      } else {
        const errorData = await response.json();
        setError(`Test failed: ${errorData.detail}`);
      }
    } catch (error) {
      console.error('Test failed:', error);
      setError('Network error during testing');
    } finally {
      setTesting(false);
    }
  };

  const resetConfiguration = () => {
    if (confirm('Are you sure you want to reset all configuration?')) {
      setConfig(DEFAULT_CONFIG);
      setError(null);
      setSuccess(null);
      setTestResult(null);
    }
  };

  // Enterprise feature functions
  const applyTemplate = (templateId: string) => {
    const template = CONFIGURATION_TEMPLATES.find(t => t.id === templateId);
    if (template) {
      setConfig(prev => ({
        ...prev,
        ...template.config,
        name: template.name,
        description: template.description
      }));
      setSuccess(`Applied template: ${template.name}`);
      setTimeout(() => setSuccess(null), 3000);
    }
  };
  
  const validateConfiguration = () => {
    const errors: string[] = [];
    
    if (!config.name.trim()) {
      errors.push('Agent name is required');
    }
    
    if (!config.description.trim()) {
      errors.push('Agent description is required');
    }
    
    if (config.configuration.max_tokens < 1 || config.configuration.max_tokens > 8192) {
      errors.push('Max tokens must be between 1 and 8192');
    }
    
    if (config.configuration.temperature < 0 || config.configuration.temperature > 2) {
      errors.push('Temperature must be between 0 and 2');
    }
    
    if (config.configuration.timeout < 1 || config.configuration.timeout > 300) {
      errors.push('Timeout must be between 1 and 300 seconds');
    }
    
    setValidationErrors(errors);
    setIsValid(errors.length === 0);
    
    return errors.length === 0;
  };
  
  const exportConfiguration = (format: 'json' | 'yaml') => {
    const exportData = {
      ...config,
      advanced_parameters: {
        top_p: topP,
        frequency_penalty: frequencyPenalty,
        presence_penalty: presencePenalty
      },
      export_timestamp: new Date().toISOString(),
      version: '1.0'
    };
    
    if (format === 'json') {
      setConfigExport(JSON.stringify(exportData, null, 2));
    } else {
      // Simple YAML-like format
      const yaml = Object.entries(exportData)
        .map(([key, value]) => {
          if (typeof value === 'object') {
            return `${key}:\n${Object.entries(value).map(([k, v]) => `  ${k}: ${v}`).join('\n')}`;
          }
          return `${key}: ${value}`;
        })
        .join('\n');
      setConfigExport(yaml);
    }
    
    setShowExport(true);
  };
  
  const importConfiguration = (importData: string) => {
    try {
      const parsed = JSON.parse(importData);
      setConfig(parsed);
      if (parsed.advanced_parameters) {
        setTopP(parsed.advanced_parameters.top_p || 0.9);
        setFrequencyPenalty(parsed.advanced_parameters.frequency_penalty || 0.0);
        setPresencePenalty(parsed.advanced_parameters.presence_penalty || 0.0);
      }
      setSuccess('Configuration imported successfully!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (error) {
      setError('Failed to import configuration: Invalid format');
    }
  };
  
  const runBatchTesting = async () => {
    if (selectedScenarios.length === 0) {
      setError('Please select at least one test scenario');
      return;
    }
    
    setBatchTesting(true);
    setBatchResults([]);
    
    const results: any[] = [];
    
    for (const scenarioId of selectedScenarios) {
      const scenario = TEST_SCENARIOS.find(s => s.id === scenarioId);
      if (scenario) {
        // Simulate testing (replace with actual API calls)
        await new Promise(resolve => setTimeout(resolve, 1000));
        results.push({
          scenario: scenario.name,
          status: Math.random() > 0.1 ? 'passed' : 'failed',
          response_time: Math.random() * 2 + 0.5,
          score: Math.random() * 30 + 70
        });
      }
    }
    
    setBatchResults(results);
    setBatchTesting(false);
  };
  
  const toggleScenarioSelection = (scenarioId: string) => {
    setSelectedScenarios(prev => 
      prev.includes(scenarioId) 
        ? prev.filter(id => id !== scenarioId)
        : [...prev, scenarioId]
    );
  };
  
  const toggleSectionCollapse = (section: string) => {
    setCollapsedSections(prev => 
      prev.includes(section) 
        ? prev.filter(s => s !== section)
        : [...prev, section]
    );
  };
  
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    
    return () => window.removeEventListener('resize', checkMobile);
  }, []);
  
  useEffect(() => {
    validateConfiguration();
  }, [config]);

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">AI Agent Configuration</h1>
          <p className="text-muted-foreground">Configure your AI agents for optimal performance</p>
        </div>
        <div className="flex space-x-2">
          <Button variant="outline" onClick={resetConfiguration}>
            <RotateCcw className="h-4 w-4 mr-2" />
            Reset
          </Button>
          <Button onClick={testConfiguration} disabled={testing || !config.id}>
            <TestTube className="h-4 w-4 mr-2" />
            {testing ? 'Testing...' : 'Test Configuration'}
          </Button>
          <Button onClick={saveConfiguration} disabled={loading}>
            <Save className="h-4 w-4 mr-2" />
            {loading ? 'Saving...' : 'Save Configuration'}
          </Button>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Success Alert */}
      {success && (
        <Alert className="bg-green-50 border-green-200">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">{success}</AlertDescription>
        </Alert>
      )}

      {/* Test Results */}
      {testResult && (
        <Card className="bg-blue-50 border-blue-200">
          <CardHeader>
            <CardTitle className="text-blue-800">Test Results</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="text-sm text-blue-900 bg-blue-100 p-3 rounded overflow-auto">
              {JSON.stringify(testResult, null, 2)}
            </pre>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="basic" className="w-full" value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2 md:grid-cols-5">
          <TabsTrigger value="basic">Basic Settings</TabsTrigger>
          <TabsTrigger value="advanced">Advanced Configuration</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="batch">Batch Testing</TabsTrigger>
        </TabsList>

        <TabsContent value="basic">
          <Card>
            <CardHeader>
              <CardTitle>Basic Settings</CardTitle>
              <CardDescription>Configure the basic properties of your AI agent</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Agent Name *</Label>
                  <Input
                    id="name"
                    value={config.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    placeholder="Enter agent name"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="model_type">Model Type</Label>
                  <Select
                    value={config.model_type}
                    onValueChange={(value) => handleInputChange('model_type', value)}
                  >
                    <SelectTrigger id="model_type">
                      <SelectValue placeholder="Select model type" />
                    </SelectTrigger>
                    <SelectContent>
                      {MODEL_TYPES.map((model) => (
                        <SelectItem key={model.value} value={model.value}>
                          {model.label}
                        </SelectItem>
                      ))}
                  </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description *</Label>
                <Textarea
                  id="description"
                  value={config.description}
                  onChange={(e) => handleInputChange('description', e.target.value)}
                  placeholder="Describe what this agent does"
                  rows={3}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Select
                  value={config.status}
                  onValueChange={(value) => handleInputChange('status', value)}
                >
                  <SelectTrigger id="status">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                    <SelectItem value="training">Training</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="advanced">
          <Card>
            <CardHeader>
              <CardTitle>Advanced Configuration</CardTitle>
              <CardDescription>Fine-tune your AI agent's behavior and parameters</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="max_tokens">Max Tokens</Label>
                  <Input
                    id="max_tokens"
                    type="number"
                    value={config.configuration.max_tokens}
                    onChange={(e) => handleConfigChange('max_tokens', parseInt(e.target.value))}
                    min={1}
                    max={8192}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="temperature">Temperature</Label>
                  <Input
                    id="temperature"
                    type="number"
                    step="0.1"
                    min="0"
                    max="2"
                    value={config.configuration.temperature}
                    onChange={(e) => handleConfigChange('temperature', parseFloat(e.target.value))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="timeout">Timeout (seconds)</Label>
                  <Input
                    id="timeout"
                    type="number"
                    min={1}
                    max={300}
                    value={config.configuration.timeout}
                    onChange={(e) => handleConfigChange('timeout', parseInt(e.target.value))}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="system_prompt">System Prompt</Label>
                <Textarea
                  id="system_prompt"
                  value={config.configuration.system_prompt}
                  onChange={(e) => handleConfigChange('system_prompt', e.target.value)}
                  placeholder="Enter system prompt or instructions for the AI agent"
                  rows={4}
                />
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label>Custom Parameters</Label>
                  <Button variant="outline" size="sm" onClick={addCustomParameter}>
                    Add Parameter
                  </Button>
                </div>
                
                {Object.entries(config.configuration.custom_parameters || {}).map(([key, value]) => (
                  <div key={key} className="flex items-center space-x-2">
                    <Input
                      value={key}
                      disabled
                      className="w-32"
                    />
                    <Input
                      value={value}
                      onChange={(e) => handleCustomParamChange(key, e.target.value)}
                      placeholder="Parameter value"
                    />
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => removeCustomParameter(key)}
                    >
                      Remove
                    </Button>
                  </div>
                ))}
                
                {Object.keys(config.configuration.custom_parameters || {}).length === 0 && (
                  <p className="text-sm text-muted-foreground">No custom parameters added</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="performance">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Model Performance Comparison</CardTitle>
                <CardDescription>Compare different AI models based on performance metrics</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                  {modelPerformance.map((model) => (
                    <Card key={model.model} className="border-2 hover:border-blue-300 transition-colors cursor-pointer"
                         onClick={() => setConfig(prev => ({ ...prev, model_type: model.model.toLowerCase().replace(' ', '-') }))}>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">{model.model}</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span>Accuracy</span>
                            <span>{model.accuracy}%</span>
                          </div>
                          <Progress value={model.accuracy} className="h-2" />
                        </div>
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span>Speed</span>
                            <span>{model.speed}%</span>
                          </div>
                          <Progress value={model.speed} className="h-2" />
                        </div>
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span>Cost Efficiency</span>
                            <span>{model.cost}%</span>
                          </div>
                          <Progress value={model.cost} className="h-2" />
                        </div>
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span>Reliability</span>
                            <span>{model.reliability}%</span>
                          </div>
                          <Progress value={model.reliability} className="h-2" />
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
                
                <div className="h-64">
                  <Bar
                    data={{
                      labels: modelPerformance.map(m => m.model),
                      datasets: [
                        {
                          label: 'Accuracy',
                          data: modelPerformance.map(m => m.accuracy),
                          backgroundColor: 'rgba(59, 130, 246, 0.8)',
                        },
                        {
                          label: 'Speed',
                          data: modelPerformance.map(m => m.speed),
                          backgroundColor: 'rgba(34, 197, 94, 0.8)',
                        },
                        {
                          label: 'Cost Efficiency',
                          data: modelPerformance.map(m => m.cost),
                          backgroundColor: 'rgba(251, 191, 36, 0.8)',
                        },
                        {
                          label: 'Reliability',
                          data: modelPerformance.map(m => m.reliability),
                          backgroundColor: 'rgba(239, 68, 68, 0.8)',
                        }
                      ]
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: {
                          position: 'top' as const,
                        },
                        title: {
                          display: true,
                          text: 'Model Performance Metrics'
                        }
                      },
                      scales: {
                        y: {
                          beginAtZero: true,
                          max: 100
                        }
                      }
                    }}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        
        <TabsContent value="templates">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Configuration Templates</CardTitle>
                <CardDescription>Pre-configured templates for different use cases</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {CONFIGURATION_TEMPLATES.map((template) => (
                    <Card key={template.id} className="hover:shadow-lg transition-shadow">
                      <CardHeader>
                        <div className="flex items-center space-x-2">
                          {template.icon}
                          <CardTitle className="text-lg">{template.name}</CardTitle>
                        </div>
                        <Badge variant="secondary">{template.category}</Badge>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm text-muted-foreground mb-4">{template.description}</p>
                        
                        <div className="space-y-2 mb-4">
                          <div className="text-xs">
                            <span className="font-medium">Model:</span> {template.config.model_type}
                          </div>
                          <div className="text-xs">
                            <span className="font-medium">Max Tokens:</span> {template.config.configuration?.max_tokens}
                          </div>
                          <div className="text-xs">
                            <span className="font-medium">Temperature:</span> {template.config.configuration?.temperature}
                          </div>
                          <div className="text-xs">
                            <span className="font-medium">Timeout:</span> {template.config.configuration?.timeout}s
                          </div>
                        </div>
                        
                        <Button 
                          onClick={() => applyTemplate(template.id)}
                          className="w-full"
                          variant="outline"
                        >
                          <Play className="h-4 w-4 mr-2" />
                          Apply Template
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle>Import/Export Configuration</CardTitle>
                <CardDescription>Manage your agent configurations</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-col sm:flex-row gap-4">
                  <Button onClick={() => exportConfiguration('json')} className="flex-1">
                    <Download className="h-4 w-4 mr-2" />
                    Export as JSON
                  </Button>
                  <Button onClick={() => exportConfiguration('yaml')} className="flex-1">
                    <Download className="h-4 w-4 mr-2" />
                    Export as YAML
                  </Button>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="import-config">Import Configuration</Label>
                  <Textarea
                    id="import-config"
                    placeholder="Paste your JSON configuration here..."
                    rows={6}
                    onChange={(e) => {
                      if (e.target.value.trim()) {
                        importConfiguration(e.target.value);
                        e.target.value = '';
                      }
                    }}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        
        <TabsContent value="analytics">
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Requests</CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{usageAnalytics.totalRequests.toLocaleString()}</div>
                  <p className="text-xs text-muted-foreground">+12% from last month</p>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Avg Response Time</CardTitle>
                  <Clock className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{usageAnalytics.averageResponseTime}s</div>
                  <p className="text-xs text-muted-foreground">-8% from last month</p>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Cost</CardTitle>
                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">${usageAnalytics.totalCost.toFixed(2)}</div>
                  <p className="text-xs text-muted-foreground">+5% from last month</p>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
                  <CheckCircle className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{usageAnalytics.successRate}%</div>
                  <p className="text-xs text-muted-foreground">+2% from last month</p>
                </CardContent>
              </Card>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Daily Usage Trends</CardTitle>
                  <CardDescription>Requests per day over the last week</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    <Line
                      data={{
                        labels: usageAnalytics.dailyUsage.map(d => d.date.split('-').slice(1).join('/')),
                        datasets: [{
                          label: 'Daily Requests',
                          data: usageAnalytics.dailyUsage.map(d => d.requests),
                          borderColor: 'rgb(59, 130, 246)',
                          backgroundColor: 'rgba(59, 130, 246, 0.1)',
                          tension: 0.4
                        }]
                      }}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                          legend: {
                            position: 'top' as const,
                          }
                        },
                        scales: {
                          y: {
                            beginAtZero: true
                          }
                        }
                      }}
                    />
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader>
                  <CardTitle>Model Usage Distribution</CardTitle>
                  <CardDescription>Percentage of requests by model</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    <Doughnut
                      data={{
                        labels: usageAnalytics.topModels.map(m => m.model),
                        datasets: [{
                          data: usageAnalytics.topModels.map(m => m.usage),
                          backgroundColor: [
                            'rgba(59, 130, 246, 0.8)',
                            'rgba(34, 197, 94, 0.8)',
                            'rgba(251, 191, 36, 0.8)',
                            'rgba(239, 68, 68, 0.8)',
                            'rgba(168, 85, 247, 0.8)'
                          ]
                        }]
                      }}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                          legend: {
                            position: 'bottom' as const,
                          }
                        }
                      }}
                    />
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>
        
        <TabsContent value="batch">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Batch Testing Interface</CardTitle>
                <CardDescription>Test multiple scenarios simultaneously</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <Label>Select Test Scenarios</Label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
                      {TEST_SCENARIOS.map((scenario) => (
                        <div key={scenario.id} className="flex items-center space-x-2 p-3 border rounded-lg hover:bg-gray-50">
                          <Switch
                            checked={selectedScenarios.includes(scenario.id)}
                            onCheckedChange={() => toggleScenarioSelection(scenario.id)}
                          />
                          <div className="flex-1">
                            <div className="font-medium text-sm">{scenario.name}</div>
                            <div className="text-xs text-muted-foreground">{scenario.description}</div>
                            <Badge variant="outline" className="text-xs mt-1">{scenario.category}</Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <div className="text-sm text-muted-foreground">
                      {selectedScenarios.length} scenario(s) selected
                    </div>
                    <Button onClick={runBatchTesting} disabled={batchTesting || selectedScenarios.length === 0}>
                      {batchTesting ? (
                        <>
                          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                          Running Tests...
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4 mr-2" />
                          Run Batch Tests
                        </>
                      )}
                    </Button>
                  </div>
                  
                  {batchResults.length > 0 && (
                    <div className="space-y-2">
                      <Label>Test Results</Label>
                      <div className="space-y-2">
                        {batchResults.map((result, index) => (
                          <div key={index} className={`p-3 rounded-lg border ${
                            result.status === 'passed' 
                              ? 'bg-green-50 border-green-200' 
                              : 'bg-red-50 border-red-200'
                          }`}>
                            <div className="flex justify-between items-center">
                              <div className="font-medium text-sm">{result.scenario}</div>
                              <div className="flex items-center space-x-2">
                                <Badge variant={result.status === 'passed' ? 'default' : 'destructive'}>
                                  {result.status}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                  {result.response_time.toFixed(2)}s
                                </span>
                                <span className="text-xs font-medium">
                                  Score: {result.score.toFixed(1)}%
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                      
                      <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                        <div className="text-sm font-medium mb-2">Batch Test Summary</div>
                        <div className="grid grid-cols-3 gap-4 text-xs">
                          <div>
                            <span className="text-muted-foreground">Total Tests:</span>
                            <div className="font-medium">{batchResults.length}</div>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Passed:</span>
                            <div className="font-medium text-green-600">
                              {batchResults.filter(r => r.status === 'passed').length}
                            </div>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Avg Response Time:</span>
                            <div className="font-medium">
                              {(batchResults.reduce((acc, r) => acc + r.response_time, 0) / batchResults.length).toFixed(2)}s
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
       </Tabs>
      
      {/* Configuration Export Modal */}
      {showExport && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <Card className="w-full max-w-2xl max-h-[80vh] overflow-hidden">
            <CardHeader>
              <CardTitle>Export Configuration</CardTitle>
              <CardDescription>Copy the configuration data below</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                value={configExport}
                readOnly
                rows={15}
                className="font-mono text-sm"
              />
              <div className="flex justify-end space-x-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(configExport);
                    setSuccess('Configuration copied to clipboard!');
                    setTimeout(() => setSuccess(null), 2000);
                  }}
                >
                  <Copy className="h-4 w-4 mr-2" />
                  Copy to Clipboard
                </Button>
                <Button onClick={() => setShowExport(false)}>
                  Close
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}