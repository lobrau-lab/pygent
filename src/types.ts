export interface CompletedStep {
  id: number;
  tool: string;
  description: string;
  success: boolean;
  result: any;
}

export interface AgentFile {
  filename: string;
  content: string;
}

export interface AuditLogEntry {
  timestamp: string;
  event_type: string;
  details: any;
}

export interface VectorMemory {
  id: number;
  text: string;
  tokens: string[];
  metadata: {
    goal: string;
    date: string;
    steps_completed: number;
  };
  score?: number;
}

export interface RunState {
  goal: string;
  state: "INITIALIZING" | "PERCEIVING" | "PLANNING" | "ACTING" | "EVALUATING" | "COMPLETED" | "FAILED" | "AWAITING_APPROVAL" | "IDLE";
  timestamp: string;
  message: string;
  shortTermMemory: {
    session_start?: string;
    goal?: string;
    completed_steps: CompletedStep[];
    status?: string;
    thought?: string;
    steps_queue?: any[];
    current_step?: any;
    perceived_context?: any;
    failure_reason?: string;
    memory_committed_id?: number;
  };
  auditLogs: AuditLogEntry[];
  approvalRequest: {
    tool: string;
    arguments: any;
  } | null;
  geminiConfigured?: boolean;
}

export interface LogFile {
  filename: string;
  content: string;
}
