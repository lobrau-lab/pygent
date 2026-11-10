import React, { useState } from "react";
import { Terminal, Shield, RefreshCw, Layers, Archive, AlertOctagon } from "lucide-react";
import { AuditLogEntry, LogFile } from "../types";

interface ConsoleFeedProps {
  auditLogs: AuditLogEntry[];
  logFiles: LogFile[];
  onRefreshLogs: () => Promise<void>;
  onReset: () => Promise<void>;
}

export default function ConsoleFeed({
  auditLogs,
  logFiles,
  onRefreshLogs,
  onReset,
}: ConsoleFeedProps) {
  const [selectedBackup, setSelectedBackup] = useState<string>("audit.log");

  const getEventBadgeClass = (eventType: string) => {
    switch (eventType) {
      case "SECURITY_VIOLATION":
        return "bg-rose-500/15 border border-rose-500/30 text-rose-400";
      case "LOG_ROTATION_TRIGGERED":
        return "bg-blue-500/15 border border-blue-500/30 text-blue-400";
      case "HUMAN_APPROVAL_GRANTED":
        return "bg-emerald-500/15 border border-emerald-500/30 text-emerald-400";
      case "HUMAN_APPROVAL_DENIED":
        return "bg-rose-500/15 border border-rose-500/30 text-rose-400";
      case "TOOL_EXECUTION_SUCCESS":
        return "bg-emerald-500/10 border border-emerald-500/20 text-emerald-400";
      case "TOOL_EXECUTION_FAILURE":
        return "bg-amber-500/15 border border-amber-500/30 text-amber-400";
      default:
        return "bg-slate-800 border border-slate-700 text-slate-400";
    }
  };

  const activeBackupContent = logFiles.find((f) => f.filename === selectedBackup)?.content || "";

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xs">
      {/* Tab Navigation */}
      <div className="bg-slate-950 border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-rose-500" />
          <h3 className="font-sans font-semibold text-slate-200 text-sm tracking-tight uppercase">
            OPERATIONAL CONTROLS & SECURITY AUDIT
          </h3>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={onRefreshLogs}
            className="p-1.5 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
            title="Refresh Logs"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={onReset}
            className="text-[10px] bg-rose-950/40 border border-rose-950 text-rose-300 hover:bg-rose-900/50 px-2.5 py-1 rounded font-sans font-semibold cursor-pointer transition"
            title="Reset Memories & Logs"
          >
            Reset Logs & Memories
          </button>
        </div>
      </div>

      <div className="grid grid-cols-12 h-[500px]">
        {/* Real-time Audit logs */}
        <div className="col-span-8 p-4 flex flex-col gap-3 overflow-y-auto border-r border-slate-800 h-full">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
            Real-Time Audit Log Feed (Prepend active)
          </span>

          <div className="flex flex-col gap-2.5 flex-1 overflow-y-auto pr-1">
            {auditLogs.length === 0 ? (
              <div className="text-center py-12 text-slate-500 text-xs font-sans">
                No active audit entries recorded. Initiate run above to trigger security supervisor logging.
              </div>
            ) : (
              auditLogs.map((log, i) => (
                <div
                  key={i}
                  className="bg-slate-950/60 border border-slate-800/80 rounded p-3 font-mono text-[11px] leading-relaxed select-text"
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <span className={getEventBadgeClass(log.event_type) + " text-[9px] px-1.5 py-0.5 rounded-sm uppercase tracking-wide shrink-0"}>
                      {log.event_type}
                    </span>
                    <span className="text-slate-500 text-[10px]">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <pre className="text-slate-300 whitespace-pre-wrap select-text text-[10px]">
                    {JSON.stringify(log.details, null, 2)}
                  </pre>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Log rotation backups viewer */}
        <div className="col-span-4 bg-slate-950/45 p-4 flex flex-col h-full">
          <div className="flex items-center gap-1.5 mb-2 shrink-0">
            <Archive className="w-4 h-4 text-slate-400" />
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
              LOG ROTATION BACKUPS
            </span>
          </div>
          
          <p className="text-[10px] font-sans text-slate-500 leading-normal mb-3 shrink-0">
            Rotation Policy: Active <span className="font-mono text-slate-300">audit.log</span> caps at 10 KB. Rotating files cascade up to <span className="font-mono text-slate-300">.3</span> backups.
          </p>

          {/* Backup selectors */}
          <div className="flex flex-col gap-1 mb-4 shrink-0">
            {logFiles.map((file) => {
              const isSelected = selectedBackup === file.filename;
              return (
                <button
                  key={file.filename}
                  onClick={() => setSelectedBackup(file.filename)}
                  className={`w-full flex items-center gap-2 px-3 py-1.5 text-left rounded font-mono text-[10px] transition-all cursor-pointer ${
                    isSelected
                      ? "bg-slate-800 text-slate-100 border border-slate-700"
                      : "text-slate-400 hover:bg-slate-900/60"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 text-slate-500" />
                  {file.filename}
                </button>
              );
            })}
            {logFiles.length === 0 && (
              <span className="text-slate-600 text-[10px] font-sans italic text-center py-2">
                No active audit files on disk
              </span>
            )}
          </div>

          {/* Active Backup Content Viewer */}
          <div className="flex-1 border border-slate-800 bg-slate-950 rounded p-3 overflow-y-auto">
            <span className="text-[9px] font-bold font-mono text-slate-600 uppercase block mb-1">
              {selectedBackup} Contents
            </span>
            {activeBackupContent ? (
              <pre className="text-[9px] font-mono text-slate-400 whitespace-pre-wrap select-text">
                {activeBackupContent}
              </pre>
            ) : (
              <span className="text-slate-600 text-[10px] font-sans italic block text-center mt-12">
                Empty file
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
