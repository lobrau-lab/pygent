import React from "react";
import { Cpu, FileCode, Shield, Layers, Box, Terminal, Shuffle, Eye } from "lucide-react";

export default function SystemMap() {
  const modules = [
    {
      id: "main",
      title: "main.py (CLI)",
      desc: "CLI Entry point & unbuffered output stream bootloader",
      icon: Terminal,
      color: "border-slate-300 dark:border-slate-700 bg-slate-50 text-slate-700",
      x: "col-start-1 col-span-3 row-start-1"
    },
    {
      id: "core",
      title: "core.py (Core Loop)",
      desc: "Orchestrates the Perceive → Plan → Act state machine loop",
      icon: Cpu,
      color: "border-sky-500 bg-sky-50/50 text-sky-700 dark:bg-sky-950/20 dark:text-sky-400",
      x: "col-start-2 col-span-2 row-start-2"
    },
    {
      id: "planner",
      title: "planner.py (Planner)",
      desc: "Translates objectives and memories into structured JSON steps",
      icon: Shuffle,
      color: "border-indigo-500 bg-indigo-50/50 text-indigo-700 dark:bg-indigo-950/20 dark:text-indigo-400",
      x: "col-start-1 col-span-1 row-start-3"
    },
    {
      id: "executor",
      title: "executor.py (Executor)",
      desc: "Controls action cycles, exponential retries, and rate limits",
      icon: FileCode,
      color: "border-emerald-500 bg-emerald-50/50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400",
      x: "col-start-3 col-span-1 row-start-3"
    },
    {
      id: "supervisor",
      title: "supervisor.py (Supervisor)",
      desc: "Enforces security wordlists, log rotations, and human-in-the-loop",
      icon: Shield,
      color: "border-rose-500 bg-rose-50/50 text-rose-700 dark:bg-rose-950/20 dark:text-rose-400",
      x: "col-start-4 col-span-1 row-start-3"
    },
    {
      id: "memory",
      title: "memory.py (Vector Store)",
      desc: "Local cosine similarity vector storage & short-term buffers",
      icon: Layers,
      color: "border-amber-500 bg-amber-50/50 text-amber-700 dark:bg-amber-950/20 dark:text-amber-400",
      x: "col-start-1 col-span-1 row-start-4"
    },
    {
      id: "tools",
      title: "tools.py (Adapters)",
      desc: "Encapsulates secure web search, HTTP Client, File I/O, & Webhooks",
      icon: Box,
      color: "border-teal-500 bg-teal-50/50 text-teal-700 dark:bg-teal-950/20 dark:text-teal-400",
      x: "col-start-2 col-span-1 row-start-4"
    },
    {
      id: "sandbox",
      title: "sandbox.py (Sandbox)",
      desc: "Secure OS python execution with timeout ceilings and RAM rlimits",
      icon: Terminal,
      color: "border-fuchsia-500 bg-fuchsia-50/50 text-fuchsia-700 dark:bg-fuchsia-950/20 dark:text-fuchsia-400",
      x: "col-start-3 col-span-1 row-start-4"
    }
  ];

  return (
    <div className="bg-white border border-slate-100 rounded-xl p-5 shadow-xs">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-pulse" />
        <h3 className="font-sans font-semibold text-slate-800 text-sm tracking-tight">
          SCAFFOLD ARCHITECTURE BLUEPRINT
        </h3>
      </div>
      
      <p className="text-xs text-slate-500 mb-6 font-sans">
        This interactive diagram maps the data-flow and control dependencies between modules. Submit goals on the right to see the core execution loop activate.
      </p>

      {/* Grid Layout Representing the Architecture */}
      <div className="grid grid-cols-4 gap-4 relative">
        {modules.map((m) => {
          const Icon = m.icon;
          return (
            <div
              key={m.id}
              className={`${m.x} p-3.5 border rounded-lg shadow-2xs hover:shadow-xs transition-all duration-300 ${m.color}`}
            >
              <div className="flex items-center gap-2 mb-1.5">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="font-mono text-xs font-semibold tracking-tight">{m.title}</span>
              </div>
              <p className="text-[10px] leading-normal opacity-90 font-sans">{m.desc}</p>
            </div>
          );
        })}
      </div>

      {/* High-fidelity architectural notes */}
      <div className="mt-6 pt-4 border-t border-slate-100 grid grid-cols-2 gap-4">
        <div className="bg-slate-50/50 border border-slate-100 rounded-md p-2.5">
          <span className="font-mono text-[10px] font-semibold text-slate-600 block mb-1">
            PERCEPTION & PLANNING
          </span>
          <p className="text-[10px] text-slate-500 leading-relaxed font-sans">
            Core pulls historical cosine similarity matches from <span className="font-mono text-[9px] text-indigo-600 bg-indigo-50 px-1 py-0.5 rounded">memory.py</span>, feeding context to <span className="font-mono text-[9px] text-indigo-600 bg-indigo-50 px-1 py-0.5 rounded">planner.py</span> to form ordered step queues.
          </p>
        </div>
        <div className="bg-slate-50/50 border border-slate-100 rounded-md p-2.5">
          <span className="font-mono text-[10px] font-semibold text-slate-600 block mb-1">
            EXECUTION & DEFENSE
          </span>
          <p className="text-[10px] text-slate-500 leading-relaxed font-sans">
            <span className="font-mono text-[9px] text-emerald-600 bg-emerald-50 px-1 py-0.5 rounded">executor.py</span> queries <span className="font-mono text-[9px] text-rose-600 bg-rose-50 px-1 py-0.5 rounded">supervisor.py</span> for string filters, log rotation, and pauses for operator stdin approval.
          </p>
        </div>
      </div>
    </div>
  );
}
