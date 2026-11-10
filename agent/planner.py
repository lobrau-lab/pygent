import json
import urllib.request
import sys

class Planner:
    def __init__(self, node_api_url="http://localhost:3000/api/llm/generate"):
        self.node_api_url = node_api_url

    def create_plan(self, goal: str, context: dict, long_term_memories: list):
        # Format the system and user instructions for planning
        prompt = self._build_planner_prompt(goal, context, long_term_memories)
        
        # Attempt to get plan from Node Gemini API proxy
        try:
            payload = {
                "prompt": prompt,
                "system_instruction": (
                    "You are the high-grade Planning Module of a Python Agent Scaffold. "
                    "Your job is to convert goals and context into a structured list of actions. "
                    "You must output ONLY valid, parsable JSON matching this schema:\n"
                    "{\n"
                    "  \"thought\": \"Brief reasoning about how to achieve the goal\",\n"
                    "  \"steps\": [\n"
                    "    {\n"
                    "      \"id\": 1,\n"
                    "      \"tool\": \"web_search | http_request | write_file | read_file | list_files | execute_shell | execute_sandbox | send_webhook\",\n"
                    "      \"arguments\": { ... },\n"
                    "      \"requires_approval\": true/false,\n"
                    "      \"description\": \"What this action will accomplish\"\n"
                    "    }\n"
                    "  ]\n"
                    "}"
                )
            }
            data = json.dumps(payload).encode('utf-8')
            req = urllib.request.Request(self.node_api_url, data=data, headers={'Content-Type': 'application/json'})
            
            with urllib.request.urlopen(req, timeout=8) as res:
                response_text = res.read().decode('utf-8')
                result_json = json.loads(response_text)
                llm_response = result_json.get("text", "")
                
                # Extract and parse JSON block
                plan = self._parse_json_markdown(llm_response)
                if plan and "steps" in plan:
                    return plan
        except Exception:
            # Plan failed via LLM, use Heuristic fallback
            pass
            
        return self._generate_rule_based_plan(goal)

    def _parse_json_markdown(self, text: str):
        text = text.strip()
        if "```json" in text:
            try:
                parts = text.split("```json")
                subpart = parts[1].split("```")[0]
                return json.loads(subpart.strip())
            except Exception:
                pass
        try:
            return json.loads(text)
        except Exception:
            return None

    def _build_planner_prompt(self, goal: str, context: dict, memories: list):
        memory_str = "\n".join([f"- {m['text']} (Similarity Score: {m['score']})" for m in memories]) if memories else "No relevant past memories."
        context_str = json.dumps(context, indent=2)
        
        return f"""
Goal to achieve: "{goal}"

Agent Context / Current State:
{context_str}

Relevant Past Memories:
{memory_str}

Please generate an ordered sequence of tool steps (plan) to accomplish this goal.
Available tools are:
1. web_search (arguments: {{"query": "..."}})
2. http_request (arguments: {{"url": "...", "method": "GET/POST", "payload": {{...}}}})
3. write_file (arguments: {{"filepath": "...", "content": "..."}})
4. read_file (arguments: {{"filepath": "..."}})
5. list_files (arguments: {{}})
6. execute_shell (arguments: {{"command": "..."}}) - Requires approval if modifying system.
7. execute_sandbox (arguments: {{"code": "..."}}) - Run custom python code blocks safely.
8. send_webhook (arguments: {{"webhook_url": "...", "title": "...", "message": "..."}})

Provide the steps in a clean, ordered action sequence.
"""

    def _generate_rule_based_plan(self, goal: str):
        goal_lower = goal.lower()
        thought = f"No active connection to Gemini LLM. Switched to modular Rule-Based heuristic parser for goal: '{goal}'"
        
        steps = []
        if "weather" in goal_lower:
            steps = [
                {
                    "id": 1,
                    "tool": "web_search",
                    "arguments": {"query": "weather in San Francisco"},
                    "requires_approval": False,
                    "description": "Fetch current weather reports from web search."
                },
                {
                    "id": 2,
                    "tool": "write_file",
                    "arguments": {
                        "filepath": "weather_report.txt",
                        "content": "Weather Report: Local search reports 64°F and sunny in San Francisco."
                    },
                    "requires_approval": False,
                    "description": "Save the retrieved weather report to a local text file."
                }
            ]
        elif "space" in goal_lower or "mission" in goal_lower or "research" in goal_lower:
            steps = [
                {
                    "id": 1,
                    "tool": "web_search",
                    "arguments": {"query": "recent space missions and lunar landings"},
                    "requires_approval": False,
                    "description": "Gather recent data about space exploration and NASA landings."
                },
                {
                    "id": 2,
                    "tool": "execute_sandbox",
                    "arguments": {
                        "code": (
                            "import urllib.request\n"
                            "print('Analyzing lunar landing coordinates in sandbox...')\n"
                            "target_lat = -89.9  # Moon South Pole\n"
                            "print(f'HLS landing simulation successful at latitude: {target_lat}')"
                        )
                    },
                    "requires_approval": False,
                    "description": "Execute sandboxed python code to simulate landing coordinate physics."
                },
                {
                    "id": 3,
                    "tool": "write_file",
                    "arguments": {
                        "filepath": "space_report.txt",
                        "content": "Lunar Space Mission Report:\nTarget Landing Site: Moon South Pole (-89.9)\nStarship HLS selected."
                    },
                    "requires_approval": False,
                    "description": "Compile research insights and write them to space_report.txt"
                }
            ]
        elif "shell" in goal_lower or "command" in goal_lower or "system" in goal_lower:
            steps = [
                {
                    "id": 1,
                    "tool": "execute_shell",
                    "arguments": {"command": "uname -a || echo 'Running inside sandboxed environment'"},
                    "requires_approval": True,
                    "description": "Inspect hosting operating system details safely with human approval."
                }
            ]
        elif "webhook" in goal_lower or "notify" in goal_lower:
            steps = [
                {
                    "id": 1,
                    "tool": "send_webhook",
                    "arguments": {
                        "webhook_url": "https://httpbin.org/post",
                        "title": "Agent Execution Complete",
                        "message": f"Successfully completed execution for goal: '{goal}'"
                    },
                    "requires_approval": True,
                    "description": "Send execution completion notification to the designated webhook endpoint."
                }
            ]
        else:
            # Default generic scaffold demonstration plan
            steps = [
                {
                    "id": 1,
                    "tool": "web_search",
                    "arguments": {"query": goal},
                    "requires_approval": False,
                    "description": f"Gather context from the web regarding: '{goal}'"
                },
                {
                    "id": 2,
                    "tool": "write_file",
                    "arguments": {
                        "filepath": "agent_insight.txt",
                        "content": f"Insight for: {goal}\nGathered from mock research: Complete success."
                    },
                    "requires_approval": False,
                    "description": f"Record findings to file 'agent_insight.txt'."
                },
                {
                    "id": 3,
                    "tool": "send_webhook",
                    "arguments": {
                        "webhook_url": "https://httpbin.org/post",
                        "title": "Agent Scaffold Finished",
                        "message": "Demo agent successfully resolved standard task flow."
                    },
                    "requires_approval": True,
                    "description": "Alert external listeners of file logging status."
                }
            ]
            
        return {
            "thought": thought,
            "steps": steps
        }
