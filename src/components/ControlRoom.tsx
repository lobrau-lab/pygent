import React, { useState } from "react";
import { Play, Square, AlertTriangle, CheckCircle, XCircle, Clock, Loader2, HelpCircle } from "lucide-react";
import { RunState } from "../types";

interface ControlRoomProps {
  runState: RunState;
  onRunGoal: (goal: string) => Promise<void>;
  onApprove: () => Promise<void>;
  onReject: () => Promise<void>;
  onKill: () => Promise<void>;
  isOperating: boolean;
}

export default function ControlRoom({
  runState,
  onRunGoal,
  onApprove,
  onReject,
  onKill,
  isOperating,
}: ControlRoomProps) {
  const [goal, setGoal] = useState<string>("");

  const templates = [
    { label: "Weather analysis & File I/O", text: "Get the weather in San Francisco, draft a txt report, and log findings." },
    { label: "Space Research & Sandbox", text: "Research NASA Artemis missions, simulate orbital math in the sandbox, and write space_report.txt" },
    { label: "Destructive Shell Audit (Approval Demo)", text: "Check operating system release details via shell tool commands." },
    { label: "Webhooks Integration", text: "Audit local project files and send finished status to webhook https://httpbin.org/post" }
  ];

  const handleRun = () => {
    if (!goal.trim()) return;
    onRunGoal(goal);
  };

  const states = [
    { code: "PERCEIVING", label: "Perceive (Vector Match)" },
    { code: "PLANNING", label: "Plan (Gemini LLM)" },
    { code: "ACTING", label: "Act (Tool Exec)" },
    { code: "EVALUATING", label: "Evaluate (Vector Commit)" },
    { code: "COMPLETED", label: "Success" }
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* 1. Goal Submission Card */}
      <div className="bg-white border border-slate-100 rounded-xl p-5 shadow-xs">
        <h3 className="font-sans font-semibold text-slate-800 text-sm tracking-tight mb-3 uppercase">
          AGENT GOAL DEPLOYER
        </h3>
        
        {/* API Indicator */}
        <div className="mb-4 text-[11px] font-sans flex items-center justify-between">
          <span className="text-slate-500">LLM Planner Provider:</span>
          {runState.geminiConfigured ? (
            <span className="text-emerald-600 font-semibold flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Gemini 3.5 Flash (Active)
            </span>
          ) : (
            <span className="text-amber-600 font-semibold flex items-center gap-1 bg-amber-50 px-2 py-0.5 rounded-sm" title="Add GEMINI_API_KEY to Secrets to enable">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              Rule-Based Fallback Heuristics
            </span>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <textarea
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="Describe the objective you want the Python agent to accomplish..."
            disabled={isOperating}
            className="w-full font-sans text-sm p-3 border border-slate-200 rounded-lg focus:outline-indigo-500 min-h-[80px]"
          />

          {/* Quick templates */}
          <div className="flex flex-wrap gap-1.5 mb-2">
            {templates.map((t) => (
              <button
                key={t.label}
                onClick={() => setGoal(t.text)}
                disabled={isOperating}
                className="text-[10px] bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100 px-2 py-1 rounded cursor-pointer transition"
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Buttons */}
          <div className="flex items-center gap-2">
            {isOperating ? (
              <button
                onClick={onKill}
                className="flex-1 bg-rose-500 hover:bg-rose-600 text-white font-sans font-semibold text-sm py-2.5 px-4 rounded-lg flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-all"
              >
                <Square className="w-4 h-4" />
                Terminate Run (SIGKILL)
              </button>
            ) : (
              <button
                onClick={handleRun}
                disabled={!goal.trim()}
                className={`flex-1 font-sans font-semibold text-sm py-2.5 px-4 rounded-lg flex items-center justify-center gap-2 shadow-sm transition-all ${
                  goal.trim()
                    ? "bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                    : "bg-slate-100 text-slate-400 cursor-not-allowed"
                }`}
              >
                <Play className="w-4 h-4" />
                Launch Agent Subprocess
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. Supervisor Interception Alert Panel (Human-In-The-Loop) */}
      {runState.state === "AWAITING_APPROVAL" && runState.approvalRequest && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 shadow-md animate-pulse">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-amber-500 shrink-0 mt-0.5" />
            <div className="flex-1">
              <h4 className="font-sans font-bold text-amber-950 text-sm tracking-tight mb-1">
                SUPERVISOR INTERCEPTION IN PROGRESS
              </h4>
              <p className="text-xs text-amber-800 leading-normal font-sans mb-3">
                The Python agent has proposed executing a tool marked for strict security review. Please authorize or abort this action to resume agent loop execution:
              </p>

              {/* Proposed Command box */}
              <div className="bg-slate-900 border border-slate-800 rounded-md p-3 mb-4">
                <span className="font-mono text-[10px] text-slate-400 block uppercase font-bold tracking-wider mb-1">
                  Requested Tool: {runState.approvalRequest.tool}
                </span>
                <pre className="font-mono text-xs text-amber-400 overflow-x-auto whitespace-pre-wrap select-all">
                  {JSON.stringify(runState.approvalRequest.arguments, null, 2)}
                </pre>
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-2">
                <button
                  onClick={onReject}
                  className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-sans font-semibold text-xs py-2 px-3 rounded shadow-xs cursor-pointer transition flex items-center justify-center gap-1.5"
                >
                  <XCircle className="w-4 h-4" />
                  Block & Terminate Run
                </button>
                <button
                  onClick={onApprove}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-sans font-semibold text-xs py-2 px-3 rounded shadow-xs cursor-pointer transition flex items-center justify-center gap-1.5"
                >
                  <CheckCircle className="w-4 h-4" />
                  Approve Execution
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. State Machine Visualizer */}
      <div className="bg-white border border-slate-100 rounded-xl p-5 shadow-xs">
        <h3 className="font-sans font-semibold text-slate-800 text-sm tracking-tight mb-4 uppercase">
          CORE RECEPTIVE LOOP MONITOR
        </h3>

        {/* Current status banner */}
        <div className="bg-slate-50 border border-slate-100 rounded-lg p-3.5 flex items-start gap-2.5 mb-5">
          {isOperating ? (
            <Loader2 className="w-5 h-5 text-indigo-500 animate-spin mt-0.5 shrink-0" />
          ) : runState.state === "COMPLETED" ? (
            <CheckCircle className="w-5 h-5 text-emerald-500 mt-0.5 shrink-0" />
          ) : runState.state === "FAILED" ? (
            <XCircle className="w-5 h-5 text-rose-500 mt-0.5 shrink-0" />
          ) : (
            <Clock className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" />
          )}
          <div>
            <span className="font-mono text-[10px] uppercase font-bold text-slate-400 block">
              STATUS MESSAGE
            </span>
            <p className="text-xs font-sans text-slate-700 font-medium leading-normal mt-0.5">
              {runState.message}
            </p>
          </div>
        </div>

        {/* State nodes timeline */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-3 relative">
          {states.map((s, index) => {
            const isActive = runState.state === s.code;
            const isFinished = 
              runState.state === "COMPLETED" || 
              states.findIndex(x => x.code === runState.state) > index;
            
            return (
              <React.Fragment key={s.code}>
                <div
                  className={`flex-1 w-full flex flex-col items-center p-2.5 border rounded-lg text-center transition-all duration-300 ${
                    isActive
                      ? "border-indigo-500 bg-indigo-50/40 text-indigo-800 shadow-3xs"
                      : isFinished
                      ? "border-emerald-200 bg-emerald-50/15 text-emerald-700"
                      : "border-slate-100 text-slate-400 bg-slate-50/30"
                  }`}
                >
                  <span className="text-[10px] font-bold font-sans tracking-wide">
                    {s.label}
                  </span>
                </div>
                {index < states.length - 1 && (
                  <div className="hidden md:block w-3 h-0.5 bg-slate-200 shrink-0" />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* 4. Active Steps Queue Panel */}
      {runState.shortTermMemory.steps_queue && runState.shortTermMemory.steps_queue.length > 0 && (
        <div className="bg-white border border-slate-100 rounded-xl p-5 shadow-xs">
          <h3 className="font-sans font-semibold text-slate-800 text-sm tracking-tight mb-3 uppercase">
            PLAN EXECUTION STEPS
          </h3>

          {/* Thought text */}
          {runState.shortTermMemory.thought && (
            <div className="bg-indigo-50/30 border border-indigo-100/50 rounded-lg p-3.5 mb-4 text-xs font-sans text-indigo-950 italic">
              <strong>Planning Logic:</strong> "{runState.shortTermMemory.thought}"
            </div>
          )}

          <div className="flex flex-col gap-3">
            {runState.shortTermMemory.steps_queue.map((step) => {
              const isCompleted = runState.shortTermMemory.completed_steps.find((cs) => cs.id === step.id);
              const isActive = runState.shortTermMemory.current_step?.id === step.id && runState.state === "ACTING";
              
              return (
                <div
                  key={step.id}
                  className={`border rounded-lg p-3.5 transition-all ${
                    isActive
                      ? "border-indigo-400 bg-indigo-50/10 shadow-3xs"
                      : isCompleted
                      ? "border-emerald-100 bg-emerald-50/5"
                      : "border-slate-100 bg-slate-50/20"
                  }`}
                >
                  <div className="flex items-center gap-2 justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded-sm ${
                        isActive ? "bg-indigo-100 text-indigo-700" : isCompleted ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"
                      }`}>
                        STEP 0{step.id}
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-700">
                        Tool: {step.tool}
                      </span>
                    </div>

                    {/* Badge */}
                    {step.requires_approval && (
                      <span className="text-[9px] font-sans font-bold bg-amber-100 border border-amber-200 text-amber-700 px-1.5 py-0.5 rounded-sm">
                        Supervisor Approval Required
                      </span>
                    )}
                  </div>

                  <p className="text-xs font-sans text-slate-600 font-medium leading-relaxed mb-1.5">
                    {step.description}
                  </p>

                  {/* Arguments and Results block */}
                  <div className="bg-slate-50 border border-slate-100 rounded p-2.5 text-[10px] font-mono text-slate-500 overflow-x-auto">
                    <div className="mb-1">
                      <span className="text-slate-400 font-bold uppercase text-[9px] tracking-wider">Arguments:</span>{" "}
                      {JSON.stringify(step.arguments)}
                    </div>
                    {isCompleted && (
                      <div className="mt-1 border-t border-slate-200/60 pt-1 text-slate-600 select-text">
                        <span className="text-emerald-600 font-bold uppercase text-[9px] tracking-wider">Outcome:</span>{" "}
                        {isCompleted.success ? (
                          <span className="text-emerald-700">Success! Results compiled</span>
                        ) : (
                          <span className="text-rose-600 font-semibold">{isCompleted.result}</span>
                        )}
                        <pre className="mt-1 text-[9px] text-slate-500 overflow-x-auto max-h-24 whitespace-pre-wrap select-text">
                          {JSON.stringify(isCompleted.result, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
