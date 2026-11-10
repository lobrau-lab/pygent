/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Terminal, Shield, Cpu, RefreshCw, CpuIcon, Layers, Settings, Database, Code } from "lucide-react";
import { RunState, AgentFile, VectorMemory, LogFile } from "./types";
import SystemMap from "./components/SystemMap";
import CodeViewer from "./components/CodeViewer";
import ControlRoom from "./components/ControlRoom";
import ConsoleFeed from "./components/ConsoleFeed";
import MemoryPanel from "./components/MemoryPanel";

export default function App() {
  const [activeTab, setActiveTab] = useState<"control" | "code">("control");
  
  // App States
  const [runState, setRunState] = useState<RunState>({
    goal: "",
    state: "IDLE",
    timestamp: new Date().toISOString(),
    message: "System is idle. Submit an agent goal to activate the loop.",
    shortTermMemory: { completed_steps: [] },
    auditLogs: [],
    approvalRequest: null,
  });
  
  const [files, setFiles] = useState<AgentFile[]>([]);
  const [memories, setMemories] = useState<VectorMemory[]>([]);
  const [logFiles, setLogFiles] = useState<LogFile[]>([]);
  
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isPolling, setIsPolling] = useState<boolean>(false);

  // Load Initial Data
  const loadData = async () => {
    try {
      const [filesRes, memRes, logsRes] = await Promise.all([
        fetch("/api/agent/files"),
        fetch("/api/agent/memory"),
        fetch("/api/agent/logs")
      ]);
      
      if (filesRes.ok) setFiles(await filesRes.json());
      if (memRes.ok) setMemories(await memRes.json());
      if (logsRes.ok) setLogFiles(await logsRes.json());
    } catch (e) {
      console.error("Failed to load backend scaffold data:", e);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Poll status when process is active
  const pollStatus = async () => {
    try {
      const res = await fetch("/api/agent/status");
      if (res.ok) {
        const data = await res.json();
        setRunState(data);
        
        // If status completed or failed, stop polling and reload general memories/logs
        if (data.state === "COMPLETED" || data.state === "FAILED" || data.state === "IDLE") {
          setIsPolling(false);
          loadData(); // reload log file rotation/memories after run finishes
        }
      }
    } catch (e) {
      console.error("Error polling status:", e);
    }
  };

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isPolling) {
      timer = setInterval(pollStatus, 800);
    }
    return () => clearInterval(timer);
  }, [isPolling]);

  // Actions
  const handleRunGoal = async (goal: string) => {
    try {
      const res = await fetch("/api/agent/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal }),
      });
      if (res.ok) {
        setIsPolling(true);
        // Instant poll to show running state change
        pollStatus();
      } else {
        const err = await res.json();
        alert(err.error || "Failed to start agent subprocess.");
      }
    } catch (e) {
      console.error("Failed to start run:", e);
    }
  };

  const handleApprove = async () => {
    try {
      const res = await fetch("/api/agent/approve", { method: "POST" });
      if (res.ok) {
        pollStatus();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleReject = async () => {
    try {
      const res = await fetch("/api/agent/reject", { method: "POST" });
      if (res.ok) {
        pollStatus();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleKill = async () => {
    try {
      const res = await fetch("/api/agent/kill", { method: "POST" });
      if (res.ok) {
        pollStatus();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveFile = async (filename: string, content: string) => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/agent/save-file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename, content }),
      });
      if (res.ok) {
        const data = await res.json();
        // Update files state locally
        setFiles(prev => prev.map(f => f.filename === filename ? { ...f, content } : f));
      } else {
        const err = await res.json();
        alert(err.error || "Failed to save file");
      }
    } catch (e) {
      console.error("Failed to save module file:", e);
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = async () => {
    if (!confirm("Are you sure you want to purge all compiled memory stores and reset audit logs?")) return;
    try {
      const res = await fetch("/api/agent/reset", { method: "POST" });
      if (res.ok) {
        loadData();
        pollStatus();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleRefreshLogsAndMemories = async () => {
    await loadData();
  };

  const isOperating = runState.state !== "IDLE" && runState.state !== "COMPLETED" && runState.state !== "FAILED";

  return (
    <div className="min-h-screen bg-slate-50/50 flex flex-col text-slate-800">
      
      {/* 1. Header Area */}
      <header className="bg-slate-900 text-white shadow-md border-b border-slate-850 shrink-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Cpu className="w-6 h-6 text-indigo-400 shrink-0 animate-pulse" />
            <div>
              <h1 className="font-sans font-bold text-lg tracking-tight flex items-center gap-2">
                Python Agent Scaffold <span className="text-xs bg-indigo-500/20 text-indigo-300 font-mono font-semibold px-2 py-0.5 rounded-sm">V1.0</span>
              </h1>
              <p className="text-[10px] text-slate-400 font-sans tracking-wide">
                Production-grade observe → plan → act orchestration control board
              </p>
            </div>
          </div>

          {/* Nav Tabs */}
          <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-lg border border-slate-800">
            <button
              onClick={() => setActiveTab("control")}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-sans font-semibold rounded-md transition-all cursor-pointer ${
                activeTab === "control"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              Agent Control Room
            </button>
            <button
              onClick={() => setActiveTab("code")}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-sans font-semibold rounded-md transition-all cursor-pointer ${
                activeTab === "code"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Code className="w-3.5 h-3.5" />
              Blueprint & Code Editor
            </button>
          </div>
        </div>
      </header>

      {/* 2. Main Content Canvas */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
        
        {activeTab === "control" ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Control Column */}
            <div className="lg:col-span-6 flex flex-col gap-6">
              <ControlRoom
                runState={runState}
                onRunGoal={handleRunGoal}
                onApprove={handleApprove}
                onReject={handleReject}
                onKill={handleKill}
                isOperating={isOperating}
              />
            </div>

            {/* Logs & Stats Column */}
            <div className="lg:col-span-6 flex flex-col gap-6">
              <ConsoleFeed
                auditLogs={runState.auditLogs}
                logFiles={logFiles}
                onRefreshLogs={handleRefreshLogsAndMemories}
                onReset={handleReset}
              />
            </div>

            {/* Bottom Memory Panel spanning full width */}
            <div className="lg:col-span-12">
              <MemoryPanel
                runState={runState}
                memories={memories}
                onRefreshMemory={handleRefreshLogsAndMemories}
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <SystemMap />
            <CodeViewer
              files={files}
              onSaveFile={handleSaveFile}
              isSaving={isSaving}
            />
          </div>
        )}
      </main>

      {/* 3. Footer */}
      <footer className="bg-white border-t border-slate-100 py-4 shrink-0 text-center">
        <span className="text-[10px] text-slate-400 font-mono">
          Python Agent Scaffold • Sandboxed Subprocesses • Dual-Engine Planner (Gemini & Heuristics)
        </span>
      </footer>

    </div>
  );
}
