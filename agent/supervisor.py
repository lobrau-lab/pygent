import os
import json
import datetime
import sys

class Supervisor:
    def __init__(self, audit_file="agent/audit.log", max_log_size_bytes=10 * 1024, max_backups=3):
        # 10 KB default size for easy demonstration of rotation, 
        # in standard production this would be 10MB or higher.
        self.audit_file = audit_file
        self.max_log_size_bytes = max_log_size_bytes
        self.max_backups = max_backups
        self.blocked_terms = ["rm -rf /", "mkfs", "dd if=", "/etc/passwd", "eval(", "exec("]
        self.blocked_domains = ["malicious.com", "hacker-site.org", "darkweb-leak.net"]

    def audit_and_rotate(self, event_type, details):
        timestamp = datetime.datetime.now().isoformat()
        log_entry = {
            "timestamp": timestamp,
            "event_type": event_type,
            "details": details
        }
        
        # Write to log
        log_str = json.dumps(log_entry) + "\n"
        
        # Check and rotate BEFORE writing
        self._check_rotation()
        
        try:
            os.makedirs(os.path.dirname(self.audit_file), exist_ok=True)
            with open(self.audit_file, "a") as f:
                f.write(log_str)
        except Exception:
            pass
            
        # Emit to stdout for the Express real-time logger UI
        print(json.dumps({"type": "audit_log", "entry": log_entry}))
        sys.stdout.flush()

    def _check_rotation(self):
        if not os.path.exists(self.audit_file):
            return
        
        try:
            size = os.path.getsize(self.audit_file)
            if size < self.max_log_size_bytes:
                return
                
            # Rotate!
            # audit.log.3 -> delete, audit.log.2 -> audit.log.3, audit.log.1 -> audit.log.2, audit.log -> audit.log.1
            for i in range(self.max_backups - 1, 0, -1):
                src = f"{self.audit_file}.{i}"
                dst = f"{self.audit_file}.{i+1}"
                if os.path.exists(src):
                    if os.path.exists(dst):
                        os.remove(dst)
                    os.rename(src, dst)
                    
            if os.path.exists(self.audit_file):
                os.rename(self.audit_file, f"{self.audit_file}.1")
                
            self.audit_and_rotate("LOG_ROTATION_TRIGGERED", {
                "active_log_size": size,
                "max_allowed_size": self.max_log_size_bytes,
                "msg": f"Log rotated successfully. Kept up to {self.max_backups} backup files."
            })
        except Exception:
            pass

    def validate_action(self, tool_name, arguments):
        arg_str = str(arguments).lower()
        
        # 1. Blocked Terms Check
        for term in self.blocked_terms:
            if term in arg_str:
                self.audit_and_rotate("SECURITY_VIOLATION", {
                    "tool": tool_name,
                    "arguments": arguments,
                    "reason": f"Blocked term detected: '{term}'"
                })
                return False, f"Action blocked by Supervisor: contains sensitive term '{term}'."
                
        # 2. Blocked Domains Check (for http/web search tools)
        for domain in self.blocked_domains:
            if domain in arg_str:
                self.audit_and_rotate("SECURITY_VIOLATION", {
                    "tool": tool_name,
                    "arguments": arguments,
                    "reason": f"Blocked domain detected: '{domain}'"
                })
                return False, f"Action blocked by Supervisor: domain '{domain}' is blacklisted."
                
        return True, ""

    def request_human_approval(self, tool_name, arguments):
        # Notify Node.js server that approval is needed
        approval_payload = {
            "type": "approval_required",
            "tool": tool_name,
            "arguments": arguments
        }
        print(json.dumps(approval_payload))
        sys.stdout.flush()
        
        # Block and read response from stdin
        response = sys.stdin.readline().strip()
        
        if response == "APPROVED":
            self.audit_and_rotate("HUMAN_APPROVAL_GRANTED", {
                "tool": tool_name,
                "arguments": arguments
            })
            return True, ""
        else:
            self.audit_and_rotate("HUMAN_APPROVAL_DENIED", {
                "tool": tool_name,
                "arguments": arguments
            })
            return False, "Action rejected by supervisor (human user)."
