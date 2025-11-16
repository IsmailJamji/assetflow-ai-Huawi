'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Calculator, 
  TrendingUp, 
  DollarSign, 
  PieChart, 
  Target, 
  AlertTriangle,
  CheckCircle,
  Download,
  Settings
} from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface BudgetCalculationRequest {
  calculation_type: string;
  data_scope: {
    categories: string[];
    historical_data: Array<{
      category: string;
      amount: number;
      period: string;
    }>;
    currency: string;
    time_period: string;
  };
  include_predictions: boolean;
  ai_mode: string;
}

interface BudgetCalculationResult {
  status: string;
  budget_calculation: {
    total_budget: number;
    allocations: Record<string, number>;
    contingency: number;
    growth_projection: number;
  };
  financial_analysis: {
    trends: Record<string, any>;
    risks: string[];
    opportunities: string[];
  };
  predictions: {
    quarterly: Record<string, number>;
    annual: Record<string, number>;
    confidence: string;
  };
  optimization_opportunities: Array<{
    category: string;
    potential_savings: number;
    recommendation: string;
    priority: string;
  }>;
  compliance_analysis: {
    compliant: boolean;
    issues: string[];
    recommendations: string[];
  };
  processing_time: number;
}

interface BudgetCategory {
  name: string;
  amount: number;
  trend: 'increasing' | 'decreasing' | 'stable';
  priority: 'high' | 'medium' | 'low';
}

export default function AIBudgetCalculator() {
  const [categories, setCategories] = useState<BudgetCategory[]>([
    { name: 'Hardware', amount: 50000, trend: 'increasing', priority: 'high' },
    { name: 'Software', amount: 25000, trend: 'stable', priority: 'high' },
    { name: 'Services', amount: 15000, trend: 'increasing', priority: 'medium' },
    { name: 'Maintenance', amount: 10000, trend: 'stable', priority: 'medium' },
  ]);
  
  const [calculationType, setCalculationType] = useState<'basic' | 'comprehensive' | 'predictive'>('comprehensive');
  const [timePeriod, setTimePeriod] = useState<'monthly' | 'quarterly' | 'annual'>('annual');
  const [currency, setCurrency] = useState<'USD' | 'EUR' | 'GBP'>('USD');
  const [aiMode, setAiMode] = useState<'ensemble' | 'budget'>('ensemble');
  const [includePredictions, setIncludePredictions] = useState(true);
  const [isCalculating, setIsCalculating] = useState(false);
  const [result, setResult] = useState<BudgetCalculationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAddCategory = () => {
    setCategories([...categories, { name: '', amount: 0, trend: 'stable', priority: 'medium' }]);
  };

  const handleRemoveCategory = (index: number) => {
    setCategories(categories.filter((_, i) => i !== index));
  };

  const handleCategoryChange = (index: number, field: keyof BudgetCategory, value: any) => {
    const updated = [...categories];
    updated[index] = { ...updated[index], [field]: value };
    setCategories(updated);
  };

  const handleCalculateBudget = async () => {
    if (categories.some(cat => !cat.name || cat.amount <= 0)) {
      setError('Please fill in all category names and amounts');
      return;
    }

    setIsCalculating(true);
    setError(null);

    const requestData: BudgetCalculationRequest = {
      calculation_type: calculationType,
      data_scope: {
        categories: categories.map(cat => cat.name),
        historical_data: categories.map(cat => ({
          category: cat.name,
          amount: cat.amount,
          period: timePeriod,
        })),
        currency,
        time_period: timePeriod,
      },
      include_predictions: includePredictions,
      ai_mode: aiMode,
    };

    try {
      const response = await fetch('/api/v1/ai-enhanced/budget/calculate-ai', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestData),
      });

      if (response.ok) {
        const data = await response.json();
        setResult(data);
      } else {
        const errorData = await response.json();
        setError(errorData.detail || 'Budget calculation failed');
      }
    } catch (error) {
      console.error('Budget calculation error:', error);
      setError('Network error occurred during calculation');
    } finally {
      setIsCalculating(false);
    }
  };

  const downloadReport = () => {
    if (!result) return;

    const report = {
      calculation_date: new Date().toISOString(),
      parameters: {
        calculation_type: calculationType,
        time_period: timePeriod,
        currency,
        ai_mode: aiMode,
        include_predictions: includePredictions,
      },
      categories: categories,
      results: result,
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai_budget_report_${timePeriod}_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'text-red-600 bg-red-50';
      case 'medium': return 'text-yellow-600 bg-yellow-50';
      case 'low': return 'text-green-600 bg-green-50';
      default: return 'text-gray-600 bg-gray-50';
    }
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'increasing': return <TrendingUp className="h-4 w-4 text-green-500" />;
      case 'decreasing': return <TrendingUp className="h-4 w-4 text-red-500 rotate-180" />;
      default: return <div className="h-4 w-4 bg-gray-300 rounded-full" />;
    }
  };

  const totalBudget = categories.reduce((sum, cat) => sum + cat.amount, 0);

  return (
    <div className="space-y-6">
      {/* Configuration Panel */}
      <Card>
        <CardHeader>
          <CardTitle>Budget Configuration</CardTitle>
          <CardDescription>Configure AI-powered budget calculation settings</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <Label>Calculation Type</Label>
              <Select value={calculationType} onValueChange={(value: any) => setCalculationType(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="basic">Basic</SelectItem>
                  <SelectItem value="comprehensive">Comprehensive</SelectItem>
                  <SelectItem value="predictive">Predictive</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">
                {calculationType === 'basic' && 'Simple budget calculation'}
                {calculationType === 'comprehensive' && 'Detailed analysis with optimizations'}
                {calculationType === 'predictive' && 'Future projections and trends'}
              </p>
            </div>

            <div>
              <Label>Time Period</Label>
              <Select value={timePeriod} onValueChange={(value: any) => setTimePeriod(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                  <SelectItem value="annual">Annual</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Currency</Label>
              <Select value={currency} onValueChange={(value: any) => setCurrency(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="USD">USD ($)</SelectItem>
                  <SelectItem value="EUR">EUR (€)</SelectItem>
                  <SelectItem value="GBP">GBP (£)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>AI Mode</Label>
              <Select value={aiMode} onValueChange={(value: any) => setAiMode(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ensemble">Ensemble (Recommended)</SelectItem>
                  <SelectItem value="budget">Budget Specialist</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">
                {aiMode === 'ensemble' && 'Combines multiple models'}
                {aiMode === 'budget' && 'Specialized budget AI'}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="include-predictions"
              checked={includePredictions}
              onChange={(e) => setIncludePredictions(e.target.checked)}
              className="rounded border-gray-300"
            />
            <Label htmlFor="include-predictions" className="text-sm">
              Include future predictions and trend analysis
            </Label>
          </div>
        </CardContent>
      </Card>

      {/* Budget Categories */}
      <Card>
        <CardHeader>
          <CardTitle>Budget Categories</CardTitle>
          <CardDescription>Define your budget categories and amounts</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {categories.map((category, index) => (
            <div key={index} className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end p-4 border rounded-lg">
              <div>
                <Label>Category Name</Label>
                <Input
                  value={category.name}
                  onChange={(e) => handleCategoryChange(index, 'name', e.target.value)}
                  placeholder="e.g., Hardware"
                />
              </div>
              
              <div>
                <Label>Amount ({currency})</Label>
                <Input
                  type="number"
                  value={category.amount}
                  onChange={(e) => handleCategoryChange(index, 'amount', parseFloat(e.target.value) || 0)}
                  placeholder="0.00"
                />
              </div>
              
              <div>
                <Label>Trend</Label>
                <Select value={category.trend} onValueChange={(value: any) => handleCategoryChange(index, 'trend', value)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="increasing">Increasing</SelectItem>
                    <SelectItem value="stable">Stable</SelectItem>
                    <SelectItem value="decreasing">Decreasing</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label>Priority</Label>
                <Select value={category.priority} onValueChange={(value: any) => handleCategoryChange(index, 'priority', value)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleRemoveCategory(index)}
                className="h-10"
              >
                Remove
              </Button>
            </div>
          ))}
          
          <Button onClick={handleAddCategory} variant="outline" className="w-full">
            Add Category
          </Button>
        </CardContent>
      </Card>

      {/* Budget Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Budget Summary</CardTitle>
          <CardDescription>Current budget overview</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-blue-600">
                {currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '£'}
                {totalBudget.toLocaleString()}
              </div>
              <p className="text-sm text-muted-foreground mt-1">Total Budget</p>
            </div>
            
            <div className="text-center">
              <div className="text-3xl font-bold text-green-600">{categories.length}</div>
              <p className="text-sm text-muted-foreground mt-1">Categories</p>
            </div>
            
            <div className="text-center">
              <div className="text-3xl font-bold text-purple-600">
                {categories.filter(cat => cat.priority === 'high').length}
              </div>
              <p className="text-sm text-muted-foreground mt-1">High Priority</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Calculate Button */}
      <div className="flex justify-center">
        <Button 
          onClick={handleCalculateBudget} 
          size="lg" 
          disabled={isCalculating || categories.length === 0}
        >
          <Calculator className="h-5 w-5 mr-2" />
          {isCalculating ? 'Calculating...' : 'Calculate Budget with AI'}
        </Button>
      </div>

      {/* Error Display */}
      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Results */}
      {result && (
        <div className="space-y-6">
          {/* Main Results */}
          <Card>
            <CardHeader>
              <CardTitle>AI Budget Analysis Results</CardTitle>
              <CardDescription>
                Comprehensive budget analysis completed in {result.processing_time.toFixed(2)} seconds
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Total Budget */}
              <div className="text-center p-6 bg-blue-50 rounded-lg">
                <div className="text-4xl font-bold text-blue-600">
                  {currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '£'}
                  {result.budget_calculation.total_budget.toLocaleString()}
                </div>
                <p className="text-sm text-blue-600 mt-1">Recommended Total Budget</p>
                <div className="mt-2">
                  <Badge variant="secondary">
                    {Math.round((result.budget_calculation.total_budget / totalBudget - 1) * 100)}% 
                    {result.budget_calculation.total_budget > totalBudget ? ' increase' : ' decrease'}
                  </Badge>
                </div>
              </div>

              {/* Budget Allocations */}
              <div className="space-y-4">
                <h4 className="font-medium flex items-center">
                  <PieChart className="h-4 w-4 mr-2" />
                  Budget Allocations
                </h4>
                <div className="space-y-2">
                  {Object.entries(result.budget_calculation.allocations).map(([category, amount]) => {
                    const percentage = (amount / result.budget_calculation.total_budget) * 100;
                    return (
                      <div key={category} className="space-y-1">
                        <div className="flex justify-between text-sm">
                          <span className="font-medium">{category}</span>
                          <span>
                            {currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '£'}
                            {amount.toLocaleString()} ({percentage.toFixed(1)}%)
                          </span>
                        </div>
                        <Progress value={percentage} className="h-2" />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Contingency */}
              <div className="p-4 bg-yellow-50 rounded-lg">
                <div className="flex justify-between items-center">
                  <span className="font-medium">Contingency Reserve</span>
                  <span className="font-bold text-yellow-600">
                    {currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '£'}
                    {result.budget_calculation.contingency.toLocaleString()}
                  </span>
                </div>
                <p className="text-sm text-yellow-600 mt-1">
                  Emergency fund for unexpected expenses
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Financial Analysis */}
          <Card>
            <CardHeader>
              <CardTitle>Financial Analysis</CardTitle>
              <CardDescription>AI insights and risk assessment</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Trends */}
              <div className="space-y-2">
                <h4 className="font-medium">Key Trends</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {Object.entries(result.financial_analysis.trends).map(([key, value]) => (
                    <div key={key} className="flex justify-between p-2 bg-gray-50 rounded">
                      <span className="text-sm capitalize">{key.replace('_', ' ')}</span>
                      <Badge variant="secondary">{value}</Badge>
                    </div>
                  ))}
                </div>
              </div>

              {/* Risks */}
              {result.financial_analysis.risks.length > 0 && (
                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    <div className="space-y-1">
                      <p className="font-medium">Identified Risks:</p>
                      {result.financial_analysis.risks.map((risk, index) => (
                        <p key={index} className="text-sm">• {risk}</p>
                      ))}
                    </div>
                  </AlertDescription>
                </Alert>
              )}

              {/* Opportunities */}
              {result.financial_analysis.opportunities.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-medium flex items-center">
                    <Target className="h-4 w-4 mr-2" />
                    Opportunities
                  </h4>
                  <div className="space-y-1">
                    {result.financial_analysis.opportunities.map((opportunity, index) => (
                      <p key={index} className="text-sm text-muted-foreground">• {opportunity}</p>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Optimization Opportunities */}
          {result.optimization_opportunities.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Cost Optimization Opportunities</CardTitle>
                <CardDescription>AI-recommended savings opportunities</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {result.optimization_opportunities.map((opportunity, index) => (
                  <div key={index} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center space-x-3">
                      <Badge variant={opportunity.priority === 'high' ? 'destructive' : 'secondary'}>
                        {opportunity.priority}
                      </Badge>
                      <div>
                        <p className="font-medium">{opportunity.category}</p>
                        <p className="text-sm text-muted-foreground">{opportunity.recommendation}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-green-600">
                        {currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '£'}
                        {opportunity.potential_savings.toLocaleString()}
                      </p>
                      <p className="text-xs text-muted-foreground">potential savings</p>
                    </div>
                  </div>
                ))}
                <div className="p-4 bg-green-50 rounded-lg">
                  <div className="flex justify-between items-center">
                    <span className="font-medium">Total Potential Savings</span>
                    <span className="font-bold text-green-600">
                      {currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '£'}
                      {result.optimization_opportunities
                        .reduce((sum, opp) => sum + opp.potential_savings, 0)
                        .toLocaleString()}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Predictions */}
          {includePredictions && result.predictions && (
            <Card>
              <CardHeader>
                <CardTitle>Future Predictions</CardTitle>
                <CardDescription>AI-powered budget forecasts</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="font-medium">Prediction Confidence</span>
                  <Badge variant="secondary">{result.predictions.confidence}</Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Quarterly Predictions */}
                  <div className="space-y-2">
                    <h4 className="font-medium">Quarterly Forecast</h4>
                    <div className="space-y-2">
                      {Object.entries(result.predictions.quarterly).map(([quarter, amount]) => (
                        <div key={quarter} className="flex justify-between p-2 bg-blue-50 rounded">
                          <span className="text-sm">{quarter}</span>
                          <span className="font-medium">
                            {currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '£'}
                            {amount.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Annual Predictions */}
                  <div className="space-y-2">
                    <h4 className="font-medium">Annual Forecast</h4>
                    <div className="space-y-2">
                      {Object.entries(result.predictions.annual).map(([year, amount]) => (
                        <div key={year} className="flex justify-between p-2 bg-green-50 rounded">
                          <span className="text-sm">{year}</span>
                          <span className="font-medium">
                            {currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '£'}
                            {amount.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Compliance Analysis */}
          <Card>
            <CardHeader>
              <CardTitle>Compliance Analysis</CardTitle>
              <CardDescription>Regulatory and policy compliance check</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center space-x-3 mb-4">
                {result.compliance_analysis.compliant ? (
                  <CheckCircle className="h-6 w-6 text-green-500" />
                ) : (
                  <AlertTriangle className="h-6 w-6 text-red-500" />
                )}
                <div>
                  <p className="font-medium">
                    {result.compliance_analysis.compliant ? 'Compliant' : 'Compliance Issues Found'}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {result.compliance_analysis.issues.length} issues identified
                  </p>
                </div>
              </div>

              {result.compliance_analysis.issues.length > 0 && (
                <Alert variant="destructive" className="mb-4">
                  <AlertDescription>
                    <div className="space-y-1">
                      {result.compliance_analysis.issues.map((issue, index) => (
                        <p key={index} className="text-sm">• {issue}</p>
                      ))}
                    </div>
                  </AlertDescription>
                </Alert>
              )}

              {result.compliance_analysis.recommendations.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-medium">Recommendations:</h4>
                  <div className="space-y-1">
                    {result.compliance_analysis.recommendations.map((rec, index) => (
                      <p key={index} className="text-sm text-muted-foreground">• {rec}</p>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Action Buttons */}
          <div className="flex justify-center space-x-4">
            <Button onClick={downloadReport}>
              <Download className="h-4 w-4 mr-2" />
              Download Report
            </Button>
            <Button variant="outline" onClick={() => setResult(null)}>
              New Calculation
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}