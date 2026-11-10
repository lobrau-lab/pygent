import time
import math
from agent.tools import WebSearchTool, HTTPClientTool, FileIOTool, ShellTool, WebhookTool
from agent.sandbox import SafeSandbox

class Executor:
    def __init__(self, supervisor, max_retries=2, rate_limit_per_min=15):
        self.supervisor = supervisor
        self.max_retries = max_retries
        self.rate_limit_per_min = rate_limit_per_min
        
        # Tools initialization
        self.search_tool = WebSearchTool()
        self.http_tool = HTTPClientTool()
        self.file_tool = FileIOTool()
        self.shell_tool = ShellTool()
        self.webhook_tool = WebhookTool()
        self.sandbox_tool = SafeSandbox()
        
        # Rate limiting state
        self.execution_times = []

    def _check_rate_limit(self):
        now = time.time()
        # Keep only execution times in the last 60 seconds
        self.execution_times = [t for t in self.execution_times if now - t < 60]
        
        if len(self.execution_times) >= self.rate_limit_per_min:
            sleep_time = 60 - (now - self.execution_times[0])
            if sleep_time > 0:
                self.supervisor.audit_and_rotate("RATE_LIMIT_TRIGGERED", {
                    "limit": self.rate_limit_per_min,
                    "sleep_time": round(sleep_time, 2)
                })
                # Auto-sleep to comply with the rate limit policy
                time.sleep(sleep_time)

    def execute(self, action_name: str, arguments: dict, requires_approval: bool = False):
        self._check_rate_limit()
        
        # 1. Supervisor Safety Validation
        is_valid, error_msg = self.supervisor.validate_action(action_name, arguments)
        if not is_valid:
            return {"success": False, "error": error_msg}
            
        # 2. Human Approval Hook (if requested by plan or supervisor guidelines)
        if requires_approval:
            approved, denial_msg = self.supervisor.request_human_approval(action_name, arguments)
            if not approved:
                return {"success": False, "error": denial_msg}

        # Track execution timestamp for rate limiting
        self.execution_times.append(time.time())

        # 3. Tool Execution with Retry Logic
        retries = 0
        backoff = 1.5
        
        while retries <= self.max_retries:
            try:
                self.supervisor.audit_and_rotate("TOOL_EXECUTION_START", {
                    "tool": action_name,
                    "arguments": arguments,
                    "attempt": retries + 1
                })
                
                result = self._dispatch_tool(action_name, arguments)
                
                # Check if tool resulted in a clear error
                if isinstance(result, dict) and "error" in result:
                    raise Exception(result["error"])
                    
                self.supervisor.audit_and_rotate("TOOL_EXECUTION_SUCCESS", {
                    "tool": action_name,
                    "result_summary": str(result)[:200] + "..." if len(str(result)) > 200 else str(result)
                })
                return {"success": True, "result": result}
                
            except Exception as e:
                retries += 1
                self.supervisor.audit_and_rotate("TOOL_EXECUTION_FAILURE", {
                    "tool": action_name,
                    "attempt": retries,
                    "error": str(e)
                })
                
                if retries <= self.max_retries:
                    sleep_sec = backoff ** retries
                    time.sleep(sleep_sec)
                else:
                    return {"success": False, "error": f"Tool execution failed after {self.max_retries + 1} attempts: {str(e)}"}

    def _dispatch_tool(self, action_name: str, arguments: dict):
        if action_name == "web_search":
            return self.search_tool.run(arguments.get("query", ""))
        elif action_name == "http_request":
            return self.http_tool.run(
                url=arguments.get("url", ""),
                method=arguments.get("method", "GET"),
                payload=arguments.get("payload")
            )
        elif action_name == "write_file":
            return self.file_tool.write_file(
                filepath=arguments.get("filepath", ""),
                content=arguments.get("content", "")
            )
        elif action_name == "read_file":
            return self.file_tool.read_file(filepath=arguments.get("filepath", ""))
        elif action_name == "list_files":
            return self.file_tool.list_files()
        elif action_name == "execute_shell":
            return self.shell_tool.run(command=arguments.get("command", ""))
        elif action_name == "execute_sandbox":
            return self.sandbox_tool.execute_code(code_snippet=arguments.get("code", ""))
        elif action_name == "send_webhook":
            return self.webhook_tool.send_notification(
                webhook_url=arguments.get("webhook_url", ""),
                title=arguments.get("title", "Agent Notification"),
                message=arguments.get("message", ""),
                status=arguments.get("status", "success")
            )
        else:
            raise ValueError(f"Unknown tool '{action_name}'")
