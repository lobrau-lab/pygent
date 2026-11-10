import express from "express";
import path from "path";
import fs from "fs";
import { spawn, ChildProcessWithoutNullStreams } from "child_process";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// Lazy initialize Gemini API client to prevent crashing on missing key
let ai: GoogleGenAI | null = null;
const getGeminiClient = (): GoogleGenAI | null => {
  if (!ai && process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY") {
    try {
      ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });
    } catch (e) {
      console.error("Failed to initialize GoogleGenAI:", e);
    }
  }
  return ai;
};

// ==========================================
// API Endpoint: LLM generation for Python Agent
// ==========================================
app.post("/api/llm/generate", async (req, res) => {
  const { prompt, system_instruction } = req.body;
  const client = getGeminiClient();

  if (!client) {
    // If no key is set, return a mock or error so python falls back to rules
    console.log("Gemini API Key missing or default, using heuristic rule-based planner instead.");
    return res.status(400).json({ error: "Gemini API key is not configured. Falling back to local heuristics." });
  }

  try {
    const response = await client.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: system_instruction,
        responseMimeType: "application/json",
      },
    });

    res.json({ text: response.text });
  } catch (error: any) {
    console.log("Gemini API Generation Warning (will use local fallback rules if applicable):", error);
    res.status(500).json({ error: error.message || "Failed to generate plan via Gemini." });
  }
});

// ==========================================
// API Endpoint: Web Search Tool Grounding API
// ==========================================
app.post("/api/tools/search", async (req, res) => {
  const { query } = req.body;
  const client = getGeminiClient();

  if (!client) {
    return res.json({ results: `Simulated Web Search for: '${query}'. Local weather is 64°F, Artemis landing preparations continue.` });
  }

  try {
    const response = await client.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Perform search grounding for this query: ${query}. Return a brief summary of facts.`,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    res.json({ results: response.text });
  } catch (error: any) {
    console.log("Search Grounding Warning (falling back to simulated search):", error);
    res.json({ results: `Search fallback: Query was '${query}'. Failed to ground via Google Search.` });
  }
});

// ==========================================
// Active Agent Process Management & State
// ==========================================
interface CompletedStep {
  id: number;
  tool: string;
  description: string;
  success: boolean;
  result: any;
}

interface RunState {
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
  auditLogs: any[];
  approvalRequest: {
    tool: string;
    arguments: any;
  } | null;
}

let activeProcess: ChildProcessWithoutNullStreams | null = null;
let currentRunState: RunState = {
  goal: "",
  state: "IDLE",
  timestamp: new Date().toISOString(),
  message: "System is idle. Submit a goal to initiate the agent loop.",
  shortTermMemory: {
    completed_steps: [],
  },
  auditLogs: [],
  approvalRequest: null,
};

// List of all scaffold files
const getScaffoldFiles = () => {
  const agentDir = path.join(process.cwd(), "agent");
  const files = [
    "core.py",
    "planner.py",
    "executor.py",
    "tools.py",
    "memory.py",
    "sandbox.py",
    "supervisor.py",
    "main.py",
  ];
  return files.map((filename) => {
    const filePath = path.join(agentDir, filename);
    let content = "";
    if (fs.existsSync(filePath)) {
      content = fs.readFileSync(filePath, "utf-8");
    }
    return { filename, content };
  });
};

// ==========================================
// REST APIs for Agent Scaffold Visualizer
// ==========================================

// Get all files
app.get("/api/agent/files", (req, res) => {
  try {
    const files = getScaffoldFiles();
    res.json(files);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// Save modified file
app.post("/api/agent/save-file", (req, res) => {
  const { filename, content } = req.body;
  if (!filename || content === undefined) {
    return res.status(400).json({ error: "Filename and content required" });
  }

  // Prevent path traversal
  const targetPath = path.normalize(path.join(process.cwd(), "agent", filename));
  if (!targetPath.startsWith(path.join(process.cwd(), "agent"))) {
    return res.status(403).json({ error: "Access Denied: Path traversal protection triggered." });
  }

  try {
    fs.writeFileSync(targetPath, content, "utf-8");
    res.json({ success: true, message: `Successfully updated '${filename}'` });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// Trigger a new agent run
app.post("/api/agent/run", (req, res) => {
  const { goal } = req.body;
  if (!goal) {
    return res.status(400).json({ error: "Goal statement is required" });
  }

  if (activeProcess && currentRunState.state !== "COMPLETED" && currentRunState.state !== "FAILED" && currentRunState.state !== "IDLE") {
    return res.status(400).json({ error: "An agent execution is already in progress. Wait for it to finish or terminate it." });
  }

  // Clear previous state
  currentRunState = {
    goal,
    state: "INITIALIZING",
    timestamp: new Date().toISOString(),
    message: "Launching Python agent process subprocess...",
    shortTermMemory: {
      completed_steps: [],
    },
    auditLogs: [],
    approvalRequest: null,
  };

  try {
    // Spawn Python subprocess
    const pythonPath = "python3";
    const scriptPath = path.join(process.cwd(), "agent", "main.py");
    
    activeProcess = spawn(pythonPath, [scriptPath, "--goal", goal], {
      env: {
        ...process.env,
        PYTHONPATH: process.cwd()
      }
    });

    console.log(`Spawned agent process PID: ${activeProcess.pid}`);

    // Buffer output to read line by line
    let stdoutBuffer = "";
    activeProcess.stdout.on("data", (data) => {
      stdoutBuffer += data.toString();
      const lines = stdoutBuffer.split("\n");
      // Keep the last partial line in buffer
      stdoutBuffer = lines.pop() || "";

      for (const line of lines) {
        if (!line.trim()) continue;
        console.log(`[Python Agent stdout] ${line}`);
        try {
          const parsed = JSON.parse(line);
          if (parsed.type === "state_update") {
            currentRunState.state = parsed.state;
            currentRunState.shortTermMemory = {
              ...currentRunState.shortTermMemory,
              ...parsed.short_term_memory,
            };
            if (parsed.message) {
              currentRunState.message = parsed.message;
            }
          } else if (parsed.type === "audit_log") {
            currentRunState.auditLogs.unshift(parsed.entry);
          } else if (parsed.type === "approval_required") {
            currentRunState.state = "AWAITING_APPROVAL";
            currentRunState.approvalRequest = {
              tool: parsed.tool,
              arguments: parsed.arguments,
            };
            currentRunState.message = `Supervisor: approval requested for execution of tool: '${parsed.tool}'`;
          }
        } catch (e) {
          // If not JSON, add as generic debug log
          const entry = {
            timestamp: new Date().toISOString(),
            event_type: "PROCESS_STDOUT",
            details: { text: line },
          };
          currentRunState.auditLogs.unshift(entry);
        }
      }
    });

    activeProcess.stderr.on("data", (data) => {
      const errorText = data.toString();
      console.error(`[Python Agent stderr] ${errorText}`);
      const entry = {
        timestamp: new Date().toISOString(),
        event_type: "PROCESS_STDERR",
        details: { text: errorText },
      };
      currentRunState.auditLogs.unshift(entry);
    });

    activeProcess.on("close", (code) => {
      console.log(`Agent subprocess closed with code: ${code}`);
      if (currentRunState.state !== "COMPLETED" && currentRunState.state !== "FAILED") {
        if (code === 0) {
          currentRunState.state = "COMPLETED";
          currentRunState.message = "Process exited successfully.";
        } else {
          currentRunState.state = "FAILED";
          currentRunState.message = `Process terminated with error code: ${code}`;
        }
      }
      activeProcess = null;
    });

    res.json({ success: true, message: "Agent run started successfully." });
  } catch (e: any) {
    res.status(500).json({ error: `Failed to spawn python process: ${e.message}` });
  }
});

// Poll status
app.get("/api/agent/status", (req, res) => {
  res.json({
    ...currentRunState,
    geminiConfigured: !!process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY",
  });
});

// Human Approval / Rejection hooks
app.post("/api/agent/approve", (req, res) => {
  if (!activeProcess || currentRunState.state !== "AWAITING_APPROVAL") {
    return res.status(400).json({ error: "No active process awaiting supervisor approval." });
  }

  currentRunState.approvalRequest = null;
  currentRunState.state = "ACTING";
  currentRunState.message = "User granted supervisor approval. Continuing action execution...";

  activeProcess.stdin.write("APPROVED\n");
  res.json({ success: true });
});

app.post("/api/agent/reject", (req, res) => {
  if (!activeProcess || currentRunState.state !== "AWAITING_APPROVAL") {
    return res.status(400).json({ error: "No active process awaiting supervisor approval." });
  }

  currentRunState.approvalRequest = null;
  currentRunState.state = "FAILED";
  currentRunState.message = "User rejected tool action. Terminating agent execution loop.";

  activeProcess.stdin.write("REJECTED\n");
  res.json({ success: true });
});

// Terminate running process
app.post("/api/agent/kill", (req, res) => {
  if (activeProcess) {
    activeProcess.kill("SIGKILL");
    activeProcess = null;
    currentRunState.state = "FAILED";
    currentRunState.message = "Execution cancelled manually by operator.";
    return res.json({ success: true, message: "Agent process killed successfully." });
  }
  res.status(400).json({ error: "No active agent process is running." });
});

// Get consolidated vector memories
app.get("/api/agent/memory", (req, res) => {
  const storePath = path.join(process.cwd(), "agent", "memory_store.json");
  if (fs.existsSync(storePath)) {
    try {
      const data = fs.readFileSync(storePath, "utf-8");
      return res.json(JSON.parse(data));
    } catch (e: any) {
      return res.status(500).json({ error: "Failed to read memory file" });
    }
  }
  res.json([]);
});

// Get raw audit logs
app.get("/api/agent/logs", (req, res) => {
  const logDir = path.join(process.cwd(), "agent");
  try {
    const files = fs.readdirSync(logDir);
    const logFiles = files.filter((f) => f.startsWith("audit.log"));
    
    const logs = logFiles.map((filename) => {
      const content = fs.readFileSync(path.join(logDir, filename), "utf-8");
      return { filename, content };
    });
    res.json(logs);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// Reset agent (clean files and reset)
app.post("/api/agent/reset", (req, res) => {
  const storePath = path.join(process.cwd(), "agent", "memory_store.json");
  const auditPath = path.join(process.cwd(), "agent", "audit.log");
  const workspacePath = path.join(process.cwd(), "agent_workspace");

  try {
    // Delete memory store
    if (fs.existsSync(storePath)) fs.unlinkSync(storePath);
    // Delete audit log
    if (fs.existsSync(auditPath)) fs.unlinkSync(auditPath);
    
    // Clear rotated log files
    const agentDir = path.join(process.cwd(), "agent");
    if (fs.existsSync(agentDir)) {
      const files = fs.readdirSync(agentDir);
      files.forEach((f) => {
        if (f.startsWith("audit.log.")) {
          fs.unlinkSync(path.join(agentDir, f));
        }
      });
    }

    // Delete workspace files
    if (fs.existsSync(workspacePath)) {
      const files = fs.readdirSync(workspacePath);
      files.forEach((f) => {
        fs.unlinkSync(path.join(workspacePath, f));
      });
    }

    currentRunState = {
      goal: "",
      state: "IDLE",
      timestamp: new Date().toISOString(),
      message: "Scaffold memories and workspaces have been completely reset.",
      shortTermMemory: { completed_steps: [] },
      auditLogs: [],
      approvalRequest: null,
    };

    res.json({ success: true, message: "Agent memory and local workspaces have been reset successfully." });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// Clean up child process on exit
process.on("exit", () => {
  if (activeProcess) {
    activeProcess.kill("SIGKILL");
  }
});

// ==========================================
// Vite Dev Server / Static Ingress
// ==========================================
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT} under NODE_ENV=${process.env.NODE_ENV}`);
  });
}

startServer();
