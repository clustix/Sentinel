
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Activity, 
  Cpu, 
  Database, 
  HardDrive, 
  Terminal, 
  RefreshCcw, 
  ShieldCheck, 
  Box, 
  Trash2, 
  AlertTriangle,
  ChevronRight,
  Brain
} from 'lucide-react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  AreaChart, 
  Area 
} from 'recharts';
import { GoogleGenAI } from '@google/genai';
import { SystemStats, HistoryPoint, TerminalLog } from './types';

// Mock data generator for when backend is not connected
const generateMockStats = (): SystemStats => ({
  cpu_percent: Math.floor(Math.random() * 30) + 10,
  ram_percent: 64.5,
  disk_percent: 42.1,
  os_info: "Sentinel Kernel v1.0.4-demo",
  containers: [
    { id: "e1f2", name: "nginx_prod", status: "Up 2 hours", image: "nginx:latest" },
    { id: "a5c9", name: "redis_cache", status: "Up 1 day", image: "redis:alpine" },
    { id: "b3d1", name: "postgres_db", status: "Exited (0)", image: "postgres:15" }
  ]
});

const App: React.FC = () => {
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [logs, setLogs] = useState<TerminalLog[]>([]);
  const [isLive, setIsLive] = useState(false);
  const [isCleaning, setIsCleaning] = useState(false);
  const [aiInsight, setAiInsight] = useState<string>("");
  const [isAiLoading, setIsAiLoading] = useState(false);

  const addLog = useCallback((message: string, type: TerminalLog['type'] = 'info') => {
    const newLog: TerminalLog = {
      id: Math.random().toString(36).substr(2, 9),
      timestamp: new Date().toLocaleTimeString(),
      type,
      message
    };
    setLogs(prev => [newLog, ...prev].slice(0, 50));
  }, []);

  const fetchStats = useCallback(async () => {
    try {
      // Use the actual backend if available, fallback to mock
      const response = await fetch('http://localhost:8000/api/stats');
      if (!response.ok) throw new Error("Offline");
      const data: SystemStats = await response.json();
      setStats(data);
      setIsLive(true);
      
      const newPoint: HistoryPoint = {
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        cpu: data.cpu_percent,
        ram: data.ram_percent
      };
      setHistory(prev => [...prev, newPoint].slice(-30));
    } catch (err) {
      // Mock for UI preview/demo
      const mock = generateMockStats();
      setStats(mock);
      setIsLive(false);
      
      const newPoint: HistoryPoint = {
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        cpu: mock.cpu_percent,
        ram: mock.ram_percent
      };
      setHistory(prev => [...prev, newPoint].slice(-30));
    }
  }, []);

  const handleCleanup = async () => {
    setIsCleaning(true);
    addLog("Initiating system cleanup sequence...", "warn");
    try {
      const response = await fetch('http://localhost:8000/api/action/cleanup', { method: 'POST' });
      if (!response.ok) throw new Error("Backend offline");
      const data = await response.json();
      addLog("Cleanup successful: " + data.message, "success");
    } catch (err) {
      addLog("Cleanup failed: Backend not reachable. Simulating manual cache purge...", "error");
      setTimeout(() => addLog("Simulated purge complete. 256MB freed.", "success"), 1500);
    } finally {
      setIsCleaning(false);
    }
  };

  const getAiAdvisor = async () => {
    if (!stats) return;
    setIsAiLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || "" });
      const prompt = `Act as a senior DevOps engineer. Analyze these system metrics:
        CPU: ${stats.cpu_percent}%
        RAM: ${stats.ram_percent}%
        Disk: ${stats.disk_percent}%
        Containers: ${stats.containers.length} running.
        Provide a concise 2-sentence optimization advice.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt
      });
      setAiInsight(response.text || "No insights available.");
      addLog("AI System Advisory generated.", "info");
    } catch (err) {
      setAiInsight("AI analysis currently unavailable. System appears stable.");
    } finally {
      setIsAiLoading(false);
    }
  };

  useEffect(() => {
    addLog("Sentinel Core Initialized. System scanning...", "info");
    fetchStats();
    const interval = setInterval(fetchStats, 2000);
    return () => clearInterval(interval);
  }, [fetchStats, addLog]);

  return (
    <div className="min-h-screen p-4 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            <ShieldCheck className="w-8 h-8 text-emerald-500" />
            SENTINEL <span className="text-white/30 text-sm font-normal">v1.0.4</span>
          </h1>
          <p className="text-white/50 text-xs mt-1 uppercase tracking-widest flex items-center gap-2">
            Status: <span className={`flex items-center gap-1 ${isLive ? 'text-emerald-400' : 'text-amber-500'}`}>
              <span className={`w-2 h-2 rounded-full animate-pulse ${isLive ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              {isLive ? 'LIVE NODE ACTIVE' : 'LOCAL MONITORING (OFFLINE)'}
            </span>
            <span className="text-white/10">|</span>
            {stats?.os_info}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={getAiAdvisor}
            disabled={isAiLoading}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 rounded text-sm transition-all"
          >
            <Brain className={`w-4 h-4 ${isAiLoading ? 'animate-pulse' : ''}`} />
            AI ADVISOR
          </button>
          <button 
            onClick={handleCleanup}
            disabled={isCleaning}
            className="flex items-center gap-2 px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded text-sm transition-all"
          >
            <Trash2 className={`w-4 h-4 ${isCleaning ? 'animate-spin' : ''}`} />
            CLEANUP
          </button>
        </div>
      </header>

      {/* Main Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Metric Cards */}
        <StatCard 
          label="CPU LOAD" 
          value={stats?.cpu_percent ?? 0} 
          icon={<Cpu className="w-5 h-5" />} 
          color="cyan"
        />
        <StatCard 
          label="RAM USAGE" 
          value={stats?.ram_percent ?? 0} 
          icon={<Database className="w-5 h-5" />} 
          color="fuchsia"
        />
        <StatCard 
          label="STORAGE" 
          value={stats?.disk_percent ?? 0} 
          icon={<HardDrive className="w-5 h-5" />} 
          color="amber"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Chart Area */}
        <div className="lg:col-span-3 border border-white/10 rounded-lg p-6 bg-white/[0.02]">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-500" />
              SYSTEM PERFORMANCE HISTORY
            </h3>
            <div className="flex gap-4 text-[10px] uppercase font-bold text-white/40">
              <span className="flex items-center gap-1"><span className="w-2 h-2 bg-emerald-500 rounded-full"></span> CPU</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 bg-fuchsia-500 rounded-full"></span> RAM</span>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history}>
                <defs>
                  <linearGradient id="colorCpu" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorRam" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#d946ef" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#d946ef" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                <XAxis 
                  dataKey="time" 
                  stroke="#ffffff20" 
                  fontSize={10} 
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis 
                  domain={[0, 100]} 
                  stroke="#ffffff20" 
                  fontSize={10} 
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', border: '1px solid rgba(255,255,255,0.1)', fontSize: '12px' }}
                  itemStyle={{ fontSize: '12px' }}
                />
                <Area 
                  type="monotone" 
                  dataKey="cpu" 
                  stroke="#10b981" 
                  strokeWidth={2}
                  fillOpacity={1} 
                  fill="url(#colorCpu)" 
                />
                <Area 
                  type="monotone" 
                  dataKey="ram" 
                  stroke="#d946ef" 
                  strokeWidth={2}
                  fillOpacity={1} 
                  fill="url(#colorRam)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Docker Area */}
        <div className="lg:col-span-1 border border-white/10 rounded-lg p-6 bg-white/[0.02] flex flex-col">
          <h3 className="text-sm font-bold flex items-center gap-2 mb-4">
            <Box className="w-4 h-4 text-sky-500" />
            CONTAINERS
          </h3>
          <div className="space-y-3 flex-1 overflow-y-auto pr-1">
            {stats?.containers.map(container => (
              <div key={container.id} className="p-3 border border-white/5 bg-white/[0.01] rounded hover:border-sky-500/30 transition-colors">
                <div className="flex justify-between items-start mb-1">
                  <span className="text-xs font-bold text-sky-400 truncate max-w-[120px]">{container.name}</span>
                  <span className={`text-[9px] px-1.5 py-0.5 rounded ${container.status.includes('Up') ? 'bg-emerald-500/20 text-emerald-400' : 'bg-white/10 text-white/40'}`}>
                    {container.status.includes('Up') ? 'RUNNING' : 'STOPPED'}
                  </span>
                </div>
                <div className="text-[10px] text-white/40 font-mono flex flex-col">
                  <span>ID: {container.id}</span>
                  <span className="truncate">IMG: {container.image}</span>
                </div>
              </div>
            ))}
            {stats?.containers.length === 0 && (
              <div className="text-center py-10 text-white/20">
                <p className="text-xs">No active containers found.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer Tools */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* AI Insight */}
        <div className="border border-white/10 rounded-lg p-6 bg-indigo-500/[0.02]">
          <h3 className="text-sm font-bold flex items-center gap-2 mb-3 text-indigo-400 uppercase tracking-tighter">
            <Brain className="w-4 h-4" />
            Sentinel AI Advisor
          </h3>
          <div className="p-4 bg-white/[0.02] border border-indigo-500/10 rounded italic text-sm text-white/70 leading-relaxed min-h-[60px]">
            {isAiLoading ? (
              <div className="flex items-center gap-2 text-indigo-400 animate-pulse">
                <RefreshCcw className="w-3 h-3 animate-spin" />
                Processing system state...
              </div>
            ) : aiInsight || "Request system analysis to see AI insights."}
          </div>
        </div>

        {/* Terminal Logs */}
        <div className="border border-white/10 rounded-lg bg-black p-4 font-mono text-[11px] h-48 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between mb-2 border-b border-white/5 pb-2">
             <span className="flex items-center gap-2 font-bold text-white/40">
              <Terminal className="w-3 h-3" />
              SYSTEM CONSOLE
             </span>
             <span className="text-[9px] text-white/20">SENTINEL_DAEMON_LOG</span>
          </div>
          <div className="flex-1 overflow-y-auto space-y-1 custom-scrollbar">
            {logs.map(log => (
              <div key={log.id} className="flex gap-2 leading-tight">
                <span className="text-white/20 shrink-0">[{log.timestamp}]</span>
                <span className={getLogColor(log.type)}>
                  {log.type === 'warn' ? '(!) ' : log.type === 'error' ? '[X] ' : log.type === 'success' ? '[✓] ' : '> '}
                  {log.message}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// Sub-components

const StatCard: React.FC<{ label: string, value: number, icon: React.ReactNode, color: 'cyan' | 'fuchsia' | 'amber' }> = ({ label, value, icon, color }) => {
  const colorMap = {
    cyan: { text: 'text-cyan-400', bar: 'bg-cyan-500', bg: 'bg-cyan-500/10', border: 'border-cyan-500/20' },
    fuchsia: { text: 'text-fuchsia-400', bar: 'bg-fuchsia-500', bg: 'bg-fuchsia-500/10', border: 'border-fuchsia-500/20' },
    amber: { text: 'text-amber-400', bar: 'bg-amber-500', bg: 'bg-amber-500/10', border: 'border-amber-500/20' }
  };
  const theme = colorMap[color];

  return (
    <div className={`border ${theme.border} rounded-lg p-5 bg-white/[0.02] relative overflow-hidden group hover:bg-white/[0.04] transition-all`}>
      <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
        {icon}
      </div>
      <div className="flex justify-between items-end mb-4">
        <div>
          <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest">{label}</p>
          <h2 className={`text-4xl font-black mt-1 ${theme.text}`}>{value.toFixed(1)}%</h2>
        </div>
        <div className={theme.text}>
          {icon}
        </div>
      </div>
      <div className="w-full bg-white/5 h-1.5 rounded-full overflow-hidden">
        <div 
          className={`h-full ${theme.bar} transition-all duration-1000 ease-out`} 
          style={{ width: `${value}%` }}
        />
      </div>
      <div className="mt-2 flex justify-between text-[9px] text-white/20 font-bold uppercase">
        <span>Idle</span>
        <span>Peak</span>
      </div>
    </div>
  );
};

const getLogColor = (type: TerminalLog['type']) => {
  switch(type) {
    case 'warn': return 'text-amber-400';
    case 'error': return 'text-rose-400 font-bold';
    case 'success': return 'text-emerald-400';
    default: return 'text-white/60';
  }
};

export default App;
