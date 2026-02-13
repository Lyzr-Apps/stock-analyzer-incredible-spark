'use client'

import { useState, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import {
  listSchedules,
  getSchedule,
  getScheduleLogs,
  pauseSchedule,
  resumeSchedule,
  cronToHuman,
  triggerScheduleNow
} from '@/lib/scheduler'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  FiTrendingUp,
  FiTrendingDown,
  FiActivity,
  FiMail,
  FiClock,
  FiPlay,
  FiPause,
  FiSettings,
  FiRefreshCw,
  FiCalendar,
  FiX,
  FiPlus,
  FiBarChart2,
  FiAlertCircle
} from 'react-icons/fi'

const AGENT_ID = '698ed3e2ac05507136da6d92'
const SCHEDULE_ID = '698ed3e8399dfadeac37438f'

const THEME_VARS = {
  '--background': '220 25% 7%',
  '--foreground': '220 10% 95%',
  '--card': '220 22% 10%',
  '--card-foreground': '220 10% 95%',
  '--primary': '220 80% 55%',
  '--primary-foreground': '0 0% 100%',
  '--accent': '160 70% 45%',
  '--accent-foreground': '0 0% 100%',
  '--muted': '220 18% 18%',
  '--muted-foreground': '220 10% 60%',
  '--border': '220 18% 18%',
  '--input': '220 18% 18%',
  '--ring': '220 80% 55%',
  '--chart-1': '220 80% 55%',
  '--chart-2': '160 70% 45%',
  '--chart-3': '280 65% 60%',
  '--chart-4': '40 90% 55%',
  '--chart-5': '10 80% 60%',
  '--radius': '0.125rem'
} as React.CSSProperties

interface PortfolioSummary {
  total_value: string
  daily_change_percent: number
  analysis_timestamp: string
}

interface StockAnalysis {
  ticker: string
  current_price: number
  change_percent: number
  technical_signals: string
  news_summary: string
  recommendation: string
}

interface EmailStatus {
  sent: boolean
  recipient: string
  timestamp: string
}

interface AnalysisResult {
  portfolio_summary?: PortfolioSummary
  stock_analyses?: StockAnalysis[]
  email_status?: EmailStatus
}

interface Schedule {
  id: string
  agent_id: string
  cron_expression: string
  timezone: string
  is_active: boolean
  message?: string
  next_run?: string
}

interface ScheduleLog {
  id: string
  schedule_id: string
  status: string
  started_at: string
  completed_at?: string
  error_message?: string
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part)
}

function StockCard({ stock }: { stock: StockAnalysis }) {
  const isPositive = (stock.change_percent ?? 0) >= 0

  return (
    <Card className="bg-card border-border">
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div>
            <h3 className="text-xl font-bold text-foreground">{stock.ticker}</h3>
            <p className="text-2xl font-semibold text-foreground mt-1">
              ${stock.current_price?.toFixed(2) ?? '0.00'}
            </p>
          </div>
          <div className={`flex items-center gap-1 px-2 py-1 rounded ${isPositive ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
            {isPositive ? <FiTrendingUp size={16} /> : <FiTrendingDown size={16} />}
            <span className="text-sm font-semibold">
              {isPositive ? '+' : ''}{stock.change_percent?.toFixed(2) ?? '0.00'}%
            </span>
          </div>
        </div>

        {stock.recommendation && (
          <Badge variant={
            stock.recommendation.toLowerCase().includes('buy') ? 'default' :
            stock.recommendation.toLowerCase().includes('sell') ? 'destructive' :
            'secondary'
          } className="mb-3">
            {stock.recommendation}
          </Badge>
        )}
      </CardContent>
    </Card>
  )
}

function AnalysisDetailView({ analysis }: { analysis: AnalysisResult }) {
  const summary = analysis?.portfolio_summary
  const stocks = Array.isArray(analysis?.stock_analyses) ? analysis.stock_analyses : []
  const email = analysis?.email_status

  return (
    <div className="space-y-6">
      {summary && (
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-foreground">Portfolio Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Total Value</p>
                <p className="text-2xl font-bold text-foreground">{summary.total_value}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Daily Change</p>
                <p className={`text-2xl font-bold ${(summary.daily_change_percent ?? 0) >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                  {(summary.daily_change_percent ?? 0) >= 0 ? '+' : ''}{summary.daily_change_percent?.toFixed(2) ?? '0.00'}%
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Last Analysis</p>
                <p className="text-sm text-foreground">{summary.analysis_timestamp ? new Date(summary.analysis_timestamp).toLocaleString() : 'N/A'}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {stocks.map((stock, idx) => (
        <Card key={idx} className="bg-card border-border">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-foreground">{stock.ticker}</CardTitle>
              <Badge variant={
                stock.recommendation?.toLowerCase().includes('buy') ? 'default' :
                stock.recommendation?.toLowerCase().includes('sell') ? 'destructive' :
                'secondary'
              }>
                {stock.recommendation ?? 'N/A'}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Current Price</p>
                <p className="text-xl font-semibold text-foreground">${stock.current_price?.toFixed(2) ?? '0.00'}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Change</p>
                <p className={`text-xl font-semibold ${(stock.change_percent ?? 0) >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                  {(stock.change_percent ?? 0) >= 0 ? '+' : ''}{stock.change_percent?.toFixed(2) ?? '0.00'}%
                </p>
              </div>
            </div>

            {stock.technical_signals && (
              <div>
                <p className="text-sm font-semibold text-foreground mb-2">Technical Signals</p>
                <div className="text-muted-foreground">{renderMarkdown(stock.technical_signals)}</div>
              </div>
            )}

            {stock.news_summary && (
              <div>
                <p className="text-sm font-semibold text-foreground mb-2">News Summary</p>
                <div className="text-muted-foreground">{renderMarkdown(stock.news_summary)}</div>
              </div>
            )}
          </CardContent>
        </Card>
      ))}

      {email && (
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-foreground flex items-center gap-2">
              <FiMail /> Email Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Status</p>
                <Badge variant={email.sent ? 'default' : 'secondary'}>
                  {email.sent ? 'Sent' : 'Not Sent'}
                </Badge>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Recipient</p>
                <p className="text-sm text-foreground">{email.recipient ?? 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Timestamp</p>
                <p className="text-sm text-foreground">{email.timestamp ? new Date(email.timestamp).toLocaleString() : 'N/A'}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default function Home() {
  const [activeTab, setActiveTab] = useState('dashboard')
  const [sampleDataMode, setSampleDataMode] = useState(false)
  const [loading, setLoading] = useState(false)
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null)
  const [analysisHistory, setAnalysisHistory] = useState<AnalysisResult[]>([])

  // Schedule management state
  const [schedule, setSchedule] = useState<Schedule | null>(null)
  const [scheduleLogs, setScheduleLogs] = useState<ScheduleLog[]>([])
  const [scheduleLoading, setScheduleLoading] = useState(false)

  // Settings state
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [watchlist, setWatchlist] = useState<string[]>(['AAPL', 'GOOGL', 'MSFT'])
  const [newSymbol, setNewSymbol] = useState('')
  const [emailRecipient, setEmailRecipient] = useState('user@example.com')
  const [scheduleTime, setScheduleTime] = useState('07:00')
  const [timezone, setTimezone] = useState('America/New_York')
  const [analysisDepth, setAnalysisDepth] = useState('detailed')
  const [includeNews, setIncludeNews] = useState(true)

  const sampleAnalysis: AnalysisResult = {
    portfolio_summary: {
      total_value: '$125,450.00',
      daily_change_percent: 2.34,
      analysis_timestamp: new Date().toISOString()
    },
    stock_analyses: [
      {
        ticker: 'AAPL',
        current_price: 185.42,
        change_percent: 1.8,
        technical_signals: '**RSI:** 62 (Neutral)\n**MACD:** Bullish crossover detected\n**Moving Averages:** Trading above 50-day and 200-day MA\n**Volume:** Above average, indicating strong interest',
        news_summary: '- Apple announces new AI features for iOS 18\n- Analysts raise price targets following strong earnings\n- New product launches expected in Q2 2026',
        recommendation: 'BUY - Strong fundamentals with positive technical momentum'
      },
      {
        ticker: 'GOOGL',
        current_price: 142.80,
        change_percent: -0.5,
        technical_signals: '**RSI:** 48 (Neutral)\n**MACD:** Consolidating near support\n**Moving Averages:** Testing 50-day MA support\n**Volume:** Below average',
        news_summary: '- Google Cloud revenue growth exceeds expectations\n- Regulatory concerns in EU markets\n- AI investments showing promising early results',
        recommendation: 'HOLD - Wait for breakout above resistance'
      },
      {
        ticker: 'MSFT',
        current_price: 425.15,
        change_percent: 3.2,
        technical_signals: '**RSI:** 68 (Slightly overbought)\n**MACD:** Strong bullish signal\n**Moving Averages:** Well above all major MAs\n**Volume:** Significantly elevated',
        news_summary: '- Azure cloud services post record quarterly growth\n- Major enterprise contract wins announced\n- AI copilot adoption accelerating rapidly',
        recommendation: 'BUY - Maintain position, strong upward momentum'
      }
    ],
    email_status: {
      sent: true,
      recipient: 'user@example.com',
      timestamp: new Date().toISOString()
    }
  }

  useEffect(() => {
    if (sampleDataMode) {
      setAnalysisResult(sampleAnalysis)
      setAnalysisHistory([sampleAnalysis, sampleAnalysis, sampleAnalysis])
    } else {
      setAnalysisResult(null)
      setAnalysisHistory([])
    }
  }, [sampleDataMode])

  useEffect(() => {
    fetchScheduleData()
  }, [])

  const fetchScheduleData = async () => {
    setScheduleLoading(true)
    try {
      const scheduleData = await getSchedule(SCHEDULE_ID)
      if (scheduleData) {
        setSchedule(scheduleData as Schedule)
      }

      const logs = await getScheduleLogs(SCHEDULE_ID, { limit: 10 })
      if (Array.isArray(logs)) {
        setScheduleLogs(logs as ScheduleLog[])
      }
    } catch (error) {
      console.error('Error fetching schedule data:', error)
    } finally {
      setScheduleLoading(false)
    }
  }

  const handleRunAnalysis = async () => {
    setLoading(true)
    try {
      const message = `Analyze my portfolio: ${watchlist.join(', ')}. Email analysis to ${emailRecipient}. Analysis depth: ${analysisDepth}. Include news: ${includeNews}.`
      const result = await callAIAgent(message, AGENT_ID)

      if (result.success && result.response?.result) {
        const analysisData = result.response.result as AnalysisResult
        setAnalysisResult(analysisData)
        setAnalysisHistory(prev => [analysisData, ...prev])
        setActiveTab('dashboard')
      }
    } catch (error) {
      console.error('Analysis error:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleToggleSchedule = async () => {
    if (!schedule) return
    setScheduleLoading(true)
    try {
      if (schedule.is_active) {
        await pauseSchedule(SCHEDULE_ID)
      } else {
        await resumeSchedule(SCHEDULE_ID)
      }
      await fetchScheduleData()
    } catch (error) {
      console.error('Error toggling schedule:', error)
    } finally {
      setScheduleLoading(false)
    }
  }

  const handleTriggerNow = async () => {
    setScheduleLoading(true)
    try {
      await triggerScheduleNow(SCHEDULE_ID)
      await fetchScheduleData()
      setTimeout(() => handleRunAnalysis(), 2000)
    } catch (error) {
      console.error('Error triggering schedule:', error)
    } finally {
      setScheduleLoading(false)
    }
  }

  const handleAddSymbol = () => {
    const symbol = newSymbol.trim().toUpperCase()
    if (symbol && !watchlist.includes(symbol)) {
      setWatchlist(prev => [...prev, symbol])
      setNewSymbol('')
    }
  }

  const handleRemoveSymbol = (symbol: string) => {
    setWatchlist(prev => prev.filter(s => s !== symbol))
  }

  const currentData = sampleDataMode ? sampleAnalysis : analysisResult
  const historyData = sampleDataMode ? [sampleAnalysis, sampleAnalysis, sampleAnalysis] : analysisHistory

  return (
    <div style={THEME_VARS} className="min-h-screen bg-background font-sans">
      <div className="container mx-auto p-4 md:p-6 max-w-7xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
              <FiBarChart2 className="text-primary" size={32} />
              Stock Portfolio Morning Analyst
            </h1>
            <p className="text-muted-foreground mt-1">Real-time portfolio analysis and insights</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle" className="text-sm text-muted-foreground">Sample Data</Label>
              <Switch
                id="sample-toggle"
                checked={sampleDataMode}
                onCheckedChange={setSampleDataMode}
              />
            </div>
            <Button
              variant="outline"
              onClick={() => setSettingsOpen(!settingsOpen)}
              className="border-border"
            >
              <FiSettings className="mr-2" size={16} />
              Settings
            </Button>
          </div>
        </div>

        {/* Settings Panel */}
        {settingsOpen && (
          <Card className="mb-6 bg-card border-border">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-foreground">Settings</CardTitle>
                <Button variant="ghost" size="sm" onClick={() => setSettingsOpen(false)}>
                  <FiX size={18} />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="watchlist" className="w-full">
                <TabsList className="bg-muted">
                  <TabsTrigger value="watchlist">Watchlist</TabsTrigger>
                  <TabsTrigger value="email">Email</TabsTrigger>
                  <TabsTrigger value="preferences">Preferences</TabsTrigger>
                </TabsList>

                <TabsContent value="watchlist" className="space-y-4 mt-4">
                  <div className="flex gap-2">
                    <Input
                      placeholder="Enter stock symbol (e.g., AAPL)"
                      value={newSymbol}
                      onChange={(e) => setNewSymbol(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddSymbol()}
                      className="bg-input border-border text-foreground"
                    />
                    <Button onClick={handleAddSymbol}>
                      <FiPlus size={16} />
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {watchlist.map(symbol => (
                      <Badge key={symbol} variant="secondary" className="px-3 py-1 flex items-center gap-2">
                        {symbol}
                        <button onClick={() => handleRemoveSymbol(symbol)} className="hover:text-destructive">
                          <FiX size={14} />
                        </button>
                      </Badge>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="email" className="space-y-4 mt-4">
                  <div>
                    <Label htmlFor="email-recipient" className="text-foreground">Recipient Email</Label>
                    <Input
                      id="email-recipient"
                      type="email"
                      value={emailRecipient}
                      onChange={(e) => setEmailRecipient(e.target.value)}
                      className="bg-input border-border text-foreground mt-2"
                    />
                  </div>
                  <div>
                    <Label htmlFor="schedule-time" className="text-foreground">Analysis Time</Label>
                    <Input
                      id="schedule-time"
                      type="time"
                      value={scheduleTime}
                      onChange={(e) => setScheduleTime(e.target.value)}
                      className="bg-input border-border text-foreground mt-2"
                    />
                  </div>
                  <div>
                    <Label htmlFor="timezone" className="text-foreground">Timezone</Label>
                    <Input
                      id="timezone"
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className="bg-input border-border text-foreground mt-2"
                    />
                  </div>
                </TabsContent>

                <TabsContent value="preferences" className="space-y-4 mt-4">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="include-news" className="text-foreground">Include News Summary</Label>
                    <Switch
                      id="include-news"
                      checked={includeNews}
                      onCheckedChange={setIncludeNews}
                    />
                  </div>
                  <div>
                    <Label className="text-foreground">Analysis Depth</Label>
                    <div className="flex gap-2 mt-2">
                      <Button
                        variant={analysisDepth === 'brief' ? 'default' : 'outline'}
                        onClick={() => setAnalysisDepth('brief')}
                        size="sm"
                      >
                        Brief
                      </Button>
                      <Button
                        variant={analysisDepth === 'detailed' ? 'default' : 'outline'}
                        onClick={() => setAnalysisDepth('detailed')}
                        size="sm"
                      >
                        Detailed
                      </Button>
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        )}

        {/* Main Content */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="bg-muted mb-6">
            <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
            <TabsTrigger value="history">Analysis History</TabsTrigger>
            <TabsTrigger value="schedule">Schedule Management</TabsTrigger>
          </TabsList>

          {/* Dashboard Tab */}
          <TabsContent value="dashboard" className="space-y-6">
            {currentData ? (
              <>
                {/* Portfolio Summary */}
                {currentData.portfolio_summary && (
                  <Card className="bg-card border-border">
                    <CardHeader>
                      <CardTitle className="text-foreground">Portfolio Overview</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div>
                          <p className="text-sm text-muted-foreground mb-1">Total Value</p>
                          <p className="text-3xl font-bold text-foreground">{currentData.portfolio_summary.total_value}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground mb-1">Daily Change</p>
                          <p className={`text-3xl font-bold flex items-center gap-2 ${(currentData.portfolio_summary.daily_change_percent ?? 0) >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                            {(currentData.portfolio_summary.daily_change_percent ?? 0) >= 0 ? <FiTrendingUp size={28} /> : <FiTrendingDown size={28} />}
                            {(currentData.portfolio_summary.daily_change_percent ?? 0) >= 0 ? '+' : ''}{currentData.portfolio_summary.daily_change_percent?.toFixed(2) ?? '0.00'}%
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground mb-1">Last Analysis</p>
                          <p className="text-sm text-foreground mt-2 flex items-center gap-2">
                            <FiClock size={16} />
                            {currentData.portfolio_summary.analysis_timestamp ? new Date(currentData.portfolio_summary.analysis_timestamp).toLocaleString() : 'N/A'}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Stock Watchlist Grid */}
                <div>
                  <h2 className="text-xl font-semibold text-foreground mb-4">Stock Watchlist</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {Array.isArray(currentData.stock_analyses) && currentData.stock_analyses.map((stock, idx) => (
                      <StockCard key={idx} stock={stock} />
                    ))}
                  </div>
                </div>

                {/* Recent Analysis Preview */}
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-semibold text-foreground">Latest Analysis Report</h2>
                    <Button onClick={handleRunAnalysis} disabled={loading}>
                      <FiRefreshCw className={`mr-2 ${loading ? 'animate-spin' : ''}`} size={16} />
                      {loading ? 'Running...' : 'Run Analysis Now'}
                    </Button>
                  </div>
                  <AnalysisDetailView analysis={currentData} />
                </div>
              </>
            ) : (
              <Card className="bg-card border-border">
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <FiActivity size={64} className="text-muted-foreground mb-4" />
                  <h3 className="text-xl font-semibold text-foreground mb-2">No Analysis Data Yet</h3>
                  <p className="text-muted-foreground text-center mb-6 max-w-md">
                    Run your first portfolio analysis to see real-time insights, technical signals, and recommendations.
                  </p>
                  <Button onClick={handleRunAnalysis} disabled={loading} size="lg">
                    <FiRefreshCw className={`mr-2 ${loading ? 'animate-spin' : ''}`} size={18} />
                    {loading ? 'Running Analysis...' : 'Run Analysis Now'}
                  </Button>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Analysis History Tab */}
          <TabsContent value="history">
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="text-foreground flex items-center gap-2">
                  <FiCalendar size={20} />
                  Analysis History
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[600px]">
                  {historyData.length > 0 ? (
                    <div className="space-y-4">
                      {historyData.map((analysis, idx) => (
                        <Card key={idx} className="bg-muted border-border">
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between mb-3">
                              <div>
                                <p className="font-semibold text-foreground">
                                  {analysis.portfolio_summary?.analysis_timestamp
                                    ? new Date(analysis.portfolio_summary.analysis_timestamp).toLocaleDateString()
                                    : 'Unknown Date'}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                  {analysis.portfolio_summary?.total_value ?? 'N/A'} •
                                  <span className={`ml-1 ${(analysis.portfolio_summary?.daily_change_percent ?? 0) >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                                    {(analysis.portfolio_summary?.daily_change_percent ?? 0) >= 0 ? '+' : ''}
                                    {analysis.portfolio_summary?.daily_change_percent?.toFixed(2) ?? '0.00'}%
                                  </span>
                                </p>
                              </div>
                              <Badge variant="secondary">
                                {Array.isArray(analysis.stock_analyses) ? analysis.stock_analyses.length : 0} stocks
                              </Badge>
                            </div>
                            <details className="cursor-pointer">
                              <summary className="text-sm text-primary hover:underline">View Full Report</summary>
                              <div className="mt-4">
                                <AnalysisDetailView analysis={analysis} />
                              </div>
                            </details>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12">
                      <FiCalendar size={48} className="text-muted-foreground mb-3" />
                      <p className="text-muted-foreground">No analysis history yet</p>
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Schedule Management Tab */}
          <TabsContent value="schedule" className="space-y-6">
            {/* Schedule Status Card */}
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="text-foreground flex items-center gap-2">
                  <FiClock size={20} />
                  Schedule Status
                </CardTitle>
              </CardHeader>
              <CardContent>
                {schedule ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Badge variant={schedule.is_active ? 'default' : 'secondary'} className="px-3 py-1">
                          {schedule.is_active ? 'Active' : 'Paused'}
                        </Badge>
                        <p className="text-sm text-muted-foreground">
                          {schedule.cron_expression ? cronToHuman(schedule.cron_expression) : 'Daily at 7:00 AM'}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          onClick={handleToggleSchedule}
                          disabled={scheduleLoading}
                        >
                          {schedule.is_active ? <FiPause className="mr-2" size={16} /> : <FiPlay className="mr-2" size={16} />}
                          {schedule.is_active ? 'Pause' : 'Resume'}
                        </Button>
                        <Button
                          onClick={handleTriggerNow}
                          disabled={scheduleLoading}
                        >
                          <FiRefreshCw className={`mr-2 ${scheduleLoading ? 'animate-spin' : ''}`} size={16} />
                          Run Now
                        </Button>
                      </div>
                    </div>

                    {schedule.next_run && (
                      <div className="p-3 bg-muted rounded border border-border">
                        <p className="text-sm text-muted-foreground">Next Scheduled Run</p>
                        <p className="text-foreground font-semibold">{new Date(schedule.next_run).toLocaleString()}</p>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-muted-foreground">Cron Expression</p>
                        <p className="text-foreground font-mono">{schedule.cron_expression}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Timezone</p>
                        <p className="text-foreground">{schedule.timezone ?? 'America/New_York'}</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <FiAlertCircle size={20} />
                    <p>Loading schedule information...</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Run History Card */}
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="text-foreground">Run History</CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[400px]">
                  {scheduleLogs.length > 0 ? (
                    <div className="space-y-2">
                      {scheduleLogs.map((log, idx) => (
                        <div key={idx} className="flex items-center justify-between p-3 bg-muted rounded border border-border">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <Badge variant={
                                log.status === 'completed' ? 'default' :
                                log.status === 'failed' ? 'destructive' :
                                'secondary'
                              }>
                                {log.status}
                              </Badge>
                              <p className="text-sm text-muted-foreground">
                                {log.started_at ? new Date(log.started_at).toLocaleString() : 'Unknown time'}
                              </p>
                            </div>
                            {log.error_message && (
                              <p className="text-xs text-red-500">{log.error_message}</p>
                            )}
                          </div>
                          {log.completed_at && log.started_at && (
                            <p className="text-xs text-muted-foreground">
                              Duration: {((new Date(log.completed_at).getTime() - new Date(log.started_at).getTime()) / 1000).toFixed(1)}s
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12">
                      <FiActivity size={48} className="text-muted-foreground mb-3" />
                      <p className="text-muted-foreground">No execution history yet</p>
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Agent Info Section */}
        <Card className="mt-6 bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                <div>
                  <p className="text-sm font-semibold text-foreground">Stock Analysis Agent</p>
                  <p className="text-xs text-muted-foreground">Real-time stock data & technical analysis</p>
                </div>
              </div>
              <Badge variant="outline" className="font-mono text-xs">
                {AGENT_ID}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
