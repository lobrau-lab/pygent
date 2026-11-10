import subprocess
import sys
import os
import tempfile
import time

try:
    import resource
except ImportError:
    resource = None

class SafeSandbox:
    def __init__(self, timeout_sec=5, max_memory_mb=128):
        self.timeout_sec = timeout_sec
        self.max_memory_mb = max_memory_mb

    def _set_resource_limits(self):
        if resource is None:
            return
        # Set max memory limit (address space)
        bytes_limit = self.max_memory_mb * 1024 * 1024
        try:
            resource.setrlimit(resource.RLIMIT_AS, (bytes_limit, bytes_limit))
            # Set CPU time limit
            resource.setrlimit(resource.RLIMIT_CPU, (self.timeout_sec, self.timeout_sec))
        except Exception:
            # Fallback if container restricts changing rlimits
            pass

    def execute_code(self, code_snippet: str):
        # Create a temp file
        with tempfile.NamedTemporaryFile(suffix=".py", mode="w", delete=False) as f:
            f.write(code_snippet)
            temp_filename = f.name

        try:
            start_time = time.time()
            # Run the process
            proc = subprocess.Popen(
                [sys.executable, temp_filename],
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                preexec_fn=self._set_resource_limits if os.name != 'nt' else None
            )
            
            try:
                stdout, stderr = proc.communicate(timeout=self.timeout_sec)
                exit_code = proc.returncode
            except subprocess.TimeoutExpired:
                proc.kill()
                stdout, stderr = proc.communicate()
                exit_code = -1
                stderr += f"\nSandboxError: Timeout of {self.timeout_sec} seconds exceeded."

            duration = time.time() - start_time
            
            return {
                "success": exit_code == 0,
                "exit_code": exit_code,
                "stdout": stdout,
                "stderr": stderr,
                "duration": round(duration, 4)
            }
        except Exception as e:
            return {
                "success": False,
                "exit_code": -1,
                "stdout": "",
                "stderr": f"SandboxError: Failed to execute code: {str(e)}",
                "duration": 0.0
            }
        finally:
            if os.path.exists(temp_filename):
                try:
                    os.remove(temp_filename)
                except Exception:
                    pass
