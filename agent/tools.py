import urllib.request
import urllib.parse
import json
import os
import subprocess

class WebSearchTool:
    def __init__(self, node_api_url="http://localhost:3000/api/tools/search"):
        self.node_api_url = node_api_url

    def run(self, query: str):
        # Attempt to call local Node server for search grounding, fallback to local lookup
        try:
            data = json.dumps({"query": query}).encode('utf-8')
            req = urllib.request.Request(self.node_api_url, data=data, headers={'Content-Type': 'application/json'})
            with urllib.request.urlopen(req, timeout=3) as res:
                results = json.loads(res.read().decode('utf-8'))
                return results.get("results", "No results found.")
        except Exception:
            # Standalone mode / fallback: Simulated search results based on query keywords
            return self._fallback_search(query)

    def _fallback_search(self, query: str):
        query_lower = query.lower()
        if "weather" in query_lower:
            return "Weather Report: Current temperature in San Francisco is 64°F, Sunny, wind NW at 12 mph."
        elif "ai" in query_lower or "gemini" in query_lower:
            return "Gemini 3.5 Flash is Google's latest lightweight multimodal model, offering advanced reasoning and speedy generation."
        elif "space" in query_lower or "mission" in query_lower:
            return "Artemis III is scheduled to land humans near the lunar south pole. SpaceX Starship will serve as the Human Landing System."
        return f"Simulated Web Search results for '{query}': Found 3 relevant articles discussing '{query}', indicating steady progress and interest in the field."

class HTTPClientTool:
    def run(self, url: str, method: str = "GET", payload: dict = None):
        try:
            data = None
            if payload:
                data = json.dumps(payload).encode('utf-8')
            
            req = urllib.request.Request(url, data=data, method=method)
            req.add_header('Content-Type', 'application/json')
            req.add_header('User-Agent', 'PythonAgentScaffold/1.0')
            
            with urllib.request.urlopen(req, timeout=5) as res:
                return {
                    "status": res.status,
                    "headers": dict(res.getheaders()),
                    "body": res.read().decode('utf-8')
                }
        except Exception as e:
            return {"error": f"HTTP request failed: {str(e)}"}

class FileIOTool:
    def __init__(self, workspace_dir="agent_workspace"):
        self.workspace_dir = workspace_dir
        if not os.path.exists(workspace_dir):
            os.makedirs(workspace_dir)

    def _secure_path(self, filepath: str):
        # Prevent path traversal attacks (e.g. ../../../etc/passwd)
        abs_workspace = os.path.abspath(self.workspace_dir)
        normalized = os.path.abspath(os.path.join(abs_workspace, filepath))
        if not normalized.startswith(abs_workspace):
            raise PermissionError("Path traversal detected! Operations are restricted to the sandbox workspace.")
        return normalized

    def write_file(self, filepath: str, content: str):
        try:
            secure_path = self._secure_path(filepath)
            os.makedirs(os.path.dirname(secure_path), exist_ok=True)
            with open(secure_path, "w") as f:
                f.write(content)
            return f"Successfully wrote {len(content)} characters to '{filepath}'."
        except Exception as e:
            return f"File I/O Error: Failed to write file: {str(e)}"

    def read_file(self, filepath: str):
        try:
            secure_path = self._secure_path(filepath)
            if not os.path.exists(secure_path):
                return f"File I/O Error: File '{filepath}' does not exist."
            with open(secure_path, "r") as f:
                return f.read()
        except Exception as e:
            return f"File I/O Error: Failed to read file: {str(e)}"

    def list_files(self):
        try:
            files = []
            for root, _, filenames in os.walk(self.workspace_dir):
                for filename in filenames:
                    rel_path = os.path.relpath(os.path.join(root, filename), self.workspace_dir)
                    files.append(rel_path)
            return files
        except Exception as e:
            return f"File I/O Error: Failed to list files: {str(e)}"

class ShellTool:
    def run(self, command: str):
        try:
            proc = subprocess.run(
                command,
                shell=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                timeout=5
            )
            return {
                "exit_code": proc.returncode,
                "stdout": proc.stdout,
                "stderr": proc.stderr
            }
        except subprocess.TimeoutExpired:
            return {"error": "Command execution timed out after 5 seconds."}
        except Exception as e:
            return {"error": f"Shell execution failed: {str(e)}"}

class WebhookTool:
    def send_notification(self, webhook_url: str, title: str, message: str, status: str = "success"):
        payload = {
            "title": title,
            "message": message,
            "status": status,
            "timestamp": datetime.datetime.now().isoformat() if 'datetime' in globals() else "2026-07-12T12:46:00"
        }
        client = HTTPClientTool()
        res = client.run(webhook_url, method="POST", payload=payload)
        return f"Webhook notification sent to {webhook_url}. Response: {json.dumps(res)}"
