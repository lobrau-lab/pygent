import sys
import os
import argparse
import json

# Ensure parent directory is in sys.path so 'agent' package can be imported
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from agent.core import AgentCore

def main():
    # Set output buffering to unbuffered so Node can read lines in real-time
    sys.stdout.reconfigure(line_buffering=True) if hasattr(sys.stdout, 'reconfigure') else None
    
    parser = argparse.ArgumentParser(description="Production-Grade Python Agent Scaffold CLI")
    parser.add_argument("--goal", type=str, required=True, help="The goal or objective for the agent to achieve")
    args = parser.parse_args()
    
    # Simple console greeting
    init_banner = {
        "type": "console_message",
        "text": f"=== Python Agent Scaffold Booting ===\nGoal: '{args.goal}'\n======================================"
    }
    print(json.dumps(init_banner))
    sys.stdout.flush()
    
    try:
        agent = AgentCore(goal=args.goal)
        agent.run()
    except Exception as e:
        error_payload = {
            "type": "state_update",
            "state": "ERROR",
            "message": f"Critical unhandled exception: {str(e)}",
            "timestamp": "now"
        }
        print(json.dumps(error_payload))
        sys.stdout.flush()
        sys.exit(1)

if __name__ == "__main__":
    main()
