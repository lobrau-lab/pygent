import sys
import json
import datetime
from agent.supervisor import Supervisor
from agent.executor import Executor
from agent.planner import Planner
from agent.memory import VectorStore

class AgentCore:
    def __init__(self, goal: str):
        self.goal = goal
        self.state = "INITIALIZING"
        self.short_term_memory = {
            "session_start": datetime.datetime.now().isoformat(),
            "goal": goal,
            "completed_steps": [],
            "status": "active"
        }
        
        # Core modules bootstrapping
        self.supervisor = Supervisor()
        self.executor = Executor(supervisor=self.supervisor)
        self.planner = Planner()
        self.vector_store = VectorStore()

    def _emit_state(self, message=None):
        payload = {
            "type": "state_update",
            "state": self.state,
            "short_term_memory": self.short_term_memory,
            "timestamp": datetime.datetime.now().isoformat()
        }
        if message:
            payload["message"] = message
        print(json.dumps(payload))
        sys.stdout.flush()

    def run(self):
        self.state = "PERCEIVING"
        self._emit_state("Scanning memory database and setting up system sensors...")
        
        # 1. Perception phase: Retrieve memories relevant to this goal
        self.supervisor.audit_and_rotate("CORE_PERCEPTION", {"goal": self.goal})
        memories = self.vector_store.search(self.goal, limit=3)
        
        self.short_term_memory["perceived_context"] = {
            "relevant_memories_count": len(memories),
            "memories": [{"text": m["text"], "score": m["score"]} for m in memories]
        }
        self.state = "PLANNING"
        self._emit_state("Generating ordered action sequence to fulfill objective...")
        
        # 2. Planning phase: Ask planner to compile steps
        plan = self.planner.create_plan(self.goal, self.short_term_memory, memories)
        self.short_term_memory["thought"] = plan.get("thought", "")
        self.short_term_memory["steps_queue"] = plan.get("steps", [])
        
        self.supervisor.audit_and_rotate("CORE_PLANNING", {
            "thought": plan.get("thought", ""),
            "steps_count": len(plan.get("steps", []))
        })
        
        self._emit_state("Plan generated. Starting execution of steps...")

        # 3. Execution (Action) phase
        steps = plan.get("steps", [])
        for step in steps:
            step_id = step.get("id")
            tool_name = step.get("tool")
            arguments = step.get("arguments", {})
            requires_approval = step.get("requires_approval", False)
            description = step.get("description", "")
            
            self.state = "ACTING"
            self.short_term_memory["current_step"] = {
                "id": step_id,
                "tool": tool_name,
                "arguments": arguments,
                "description": description
            }
            self._emit_state(f"Executing Step {step_id}: {description}")
            
            # Execute!
            exec_res = self.executor.execute(tool_name, arguments, requires_approval=requires_approval)
            
            # Record step result
            step_record = {
                "id": step_id,
                "tool": tool_name,
                "description": description,
                "success": exec_res["success"],
                "result": exec_res.get("result") if exec_res["success"] else exec_res.get("error")
            }
            self.short_term_memory["completed_steps"].append(step_record)
            
            if not exec_res["success"]:
                self.state = "FAILED"
                self.short_term_memory["status"] = "failed"
                self.short_term_memory["failure_reason"] = exec_res.get("error")
                self._emit_state(f"Step {step_id} failed. Halting loop.")
                self.supervisor.audit_and_rotate("CORE_LOOP_HALTED", {"error": exec_res.get("error")})
                return False
                
        # 4. Evaluation and Memory update phase
        self.state = "EVALUATING"
        self._emit_state("Consolidating run insights and committing to Vector Store...")
        
        run_summary = f"Goal achieved: '{self.goal}'. Steps completed successfully: {len(steps)}."
        memory_id = self.vector_store.add_memory(
            text=run_summary,
            metadata={
                "goal": self.goal,
                "date": datetime.datetime.now().isoformat(),
                "steps_completed": len(steps)
            }
        )
        
        self.short_term_memory["status"] = "completed"
        self.short_term_memory["memory_committed_id"] = memory_id
        
        self.state = "COMPLETED"
        self._emit_state(f"Goal successfully accomplished! Insight saved in vector memory #{memory_id}.")
        self.supervisor.audit_and_rotate("CORE_COMPLETED", {"goal": self.goal, "memory_id": memory_id})
        return True
