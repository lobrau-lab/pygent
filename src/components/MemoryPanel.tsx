import React, { useState } from "react";
import { Layers, Brain, Search, Database, Clock, HelpCircle } from "lucide-react";
import { VectorMemory, RunState } from "../types";

interface MemoryPanelProps {
  runState: RunState;
  memories: VectorMemory[];
  onRefreshMemory: () => Promise<void>;
}

export default function MemoryPanel({
  runState,
  memories,
  onRefreshMemory,
}: MemoryPanelProps) {
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Client-side local simulated Cosine Similarity Search
  // (to match the exact logic of memory.py's pure-python search!)
  const tokenize = (text: string): string[] => {
    const words = text
      .toLowerCase()
      .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?]/g, " ");
    return words.split(/\s+/).filter((w) => w.length > 2);
  };

  const getCosineSimilarity = (tokens1: string[], tokens2: string[]): number => {
    if (!tokens1.length || !tokens2.length) return 0;
    
    const vec1: Record<string, number> = {};
    const vec2: Record<string, number> = {};
    
    tokens1.forEach((t) => (vec1[t] = (vec1[t] || 0) + 1));
    tokens2.forEach((t) => (vec2[t] = (vec2[t] || 0) + 1));
    
    const intersection = Object.keys(vec1).filter((x) => x in vec2);
    const numerator = intersection.reduce((sum, x) => sum + vec1[x] * vec2[x], 0);
    
    const sum1 = Object.values(vec1).reduce((sum, val) => sum + val ** 2, 0);
    const sum2 = Object.values(vec2).reduce((sum, val) => sum + val ** 2, 0);
    const denominator = Math.sqrt(sum1) * Math.sqrt(sum2);
    
    if (!denominator) return 0;
    return numerator / denominator;
  };

  const queryTokens = tokenize(searchQuery);

  const searchedMemories = searchQuery.trim()
    ? memories
        .map((m) => {
          const score = getCosineSimilarity(queryTokens, m.tokens || []);
          return { ...m, score: parseFloat(score.toFixed(4)) };
        })
        .sort((a, b) => b.score - a.score)
    : memories;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {/* 1. Short Term Memory */}
      <div className="bg-white border border-slate-100 rounded-xl p-5 shadow-xs flex flex-col h-[420px]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-indigo-500" />
            <h3 className="font-sans font-semibold text-slate-800 text-sm tracking-tight uppercase">
              Short-Term RAM Buffers
            </h3>
          </div>
          <span className="text-[10px] bg-indigo-50 border border-indigo-100/50 text-indigo-700 px-2 py-0.5 rounded-sm font-semibold">
            session scope
          </span>
        </div>

        <div className="flex-1 overflow-y-auto pr-1 flex flex-col gap-3 font-sans text-xs">
          <div className="bg-slate-50 border border-slate-100 rounded-lg p-3">
            <span className="font-mono text-[9px] text-slate-400 block font-bold uppercase tracking-wider mb-1">
              Active Run Objective
            </span>
            <span className="text-slate-800 font-medium">
              {runState.goal || "No active goal submitted"}
            </span>
          </div>

          <div className="bg-slate-50 border border-slate-100 rounded-lg p-3">
            <span className="font-mono text-[9px] text-slate-400 block font-bold uppercase tracking-wider mb-1">
              Run State Metrics
            </span>
            <div className="grid grid-cols-2 gap-2 mt-1">
              <div>
                <span className="text-slate-400 text-[10px] block">Start Timestamp:</span>
                <span className="font-mono text-[10px] text-slate-600 block truncate">
                  {runState.shortTermMemory.session_start || "n/a"}
                </span>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] block">Steps Count:</span>
                <span className="font-semibold text-slate-700 block">
                  {runState.shortTermMemory.completed_steps.length} / {runState.shortTermMemory.steps_queue?.length || 0}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-100 rounded-lg p-3">
            <span className="font-mono text-[9px] text-slate-400 block font-bold uppercase tracking-wider mb-1">
              Perceived Vector Context
            </span>
            <p className="text-[11px] text-slate-500 leading-normal">
              {runState.shortTermMemory.perceived_context ? (
                <>
                  Found{" "}
                  <strong>
                    {runState.shortTermMemory.perceived_context.relevant_memories_count}
                  </strong>{" "}
                  relevant history records.
                </>
              ) : (
                "Perception scanner idle. Active scan triggers during agent execution."
              )}
            </p>
          </div>
          
          <div className="bg-slate-50 border border-slate-100 rounded-lg p-3">
            <span className="font-mono text-[9px] text-slate-400 block font-bold uppercase tracking-wider mb-1">
              Current Loop Workspace Folder
            </span>
            <span className="text-[10px] text-indigo-700 font-mono">
              /agent_workspace/*
            </span>
          </div>
        </div>
      </div>

      {/* 2. Long Term Vector Memory */}
      <div className="bg-white border border-slate-100 rounded-xl p-5 shadow-xs flex flex-col h-[420px]">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-indigo-500" />
            <h3 className="font-sans font-semibold text-slate-800 text-sm tracking-tight uppercase">
              Persistent Vector Store
            </h3>
          </div>
          <button
            onClick={onRefreshMemory}
            className="text-[10px] text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
          >
            Refresh Memory
          </button>
        </div>

        {/* Vector Search Simulator Box */}
        <div className="relative mb-4 shrink-0">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Simulate cosine vector search on memories..."
            className="w-full text-xs font-sans pl-9 pr-4 py-2 border border-slate-200 rounded-lg focus:outline-indigo-500 bg-slate-50"
          />
        </div>

        {/* Memories list */}
        <div className="flex-1 overflow-y-auto pr-1 flex flex-col gap-2.5">
          {searchedMemories.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs font-sans">
              No long-term memories registered on disk. Successful loops commit summary insights to memory.
            </div>
          ) : (
            searchedMemories.map((mem) => (
              <div
                key={mem.id}
                className="border border-slate-100 bg-slate-50/40 rounded-lg p-3 flex flex-col gap-1 hover:border-indigo-100 transition"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold text-slate-500">
                    MEMORY_RECORD #0{mem.id}
                  </span>

                  {/* Similarity score */}
                  {searchQuery.trim() && mem.score !== undefined ? (
                    <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-sm ${
                      mem.score > 0.3 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                    }`}>
                      Cosine Score: {mem.score}
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400 font-sans flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Committed
                    </span>
                  )}
                </div>

                <p className="text-xs font-sans text-slate-700 font-medium leading-relaxed my-1">
                  "{mem.text}"
                </p>

                {/* Tokens display */}
                <div className="flex flex-wrap gap-1 mt-1">
                  <span className="text-[9px] font-bold text-slate-400 font-mono mr-1">Tokens:</span>
                  {(mem.tokens || []).slice(0, 5).map((t, i) => (
                    <span key={i} className="text-[9px] font-mono bg-indigo-50 text-indigo-700 px-1 py-0.2 rounded-xs">
                      {t}
                    </span>
                  ))}
                  {(mem.tokens || []).length > 5 && (
                    <span className="text-[9px] text-slate-400 font-mono">
                      +{mem.tokens.length - 5} more
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
