import math
import json
import os

class VectorStore:
    def __init__(self, filepath="agent/memory_store.json"):
        self.filepath = filepath
        self.memories = []
        self.load()

    def load(self):
        if os.path.exists(self.filepath):
            try:
                with open(self.filepath, "r") as f:
                    self.memories = json.load(f)
            except Exception:
                self.memories = []

    def save(self):
        try:
            os.makedirs(os.path.dirname(self.filepath), exist_ok=True)
        except Exception:
            pass
        with open(self.filepath, "w") as f:
            json.dump(self.memories, f, indent=2)

    def _tokenize(self, text):
        # Basic parsing, removing short words & downcasing
        words = text.replace(".", " ").replace(",", " ").replace("?", " ").replace("!", " ").replace(":", " ").replace(";", " ")
        return [w.strip().lower() for w in words.split() if len(w.strip()) > 2]

    def _cosine_similarity(self, tokens1, tokens2):
        if not tokens1 or not tokens2:
            return 0.0
        vec1 = {}
        vec2 = {}
        for t in tokens1:
            vec1[t] = vec1.get(t, 0) + 1
        for t in tokens2:
            vec2[t] = vec2.get(t, 0) + 1
        
        intersection = set(vec1.keys()) & set(vec2.keys())
        numerator = sum([vec1[x] * vec2[x] for x in intersection])
        
        sum1 = sum([vec1[x]**2 for x in vec1.keys()])
        sum2 = sum([vec2[x]**2 for x in vec2.keys()])
        denominator = math.sqrt(sum1) * math.sqrt(sum2)
        
        if not denominator:
            return 0.0
        return numerator / denominator

    def add_memory(self, text, metadata=None):
        memory_id = len(self.memories) + 1
        tokens = self._tokenize(text)
        self.memories.append({
            "id": memory_id,
            "text": text,
            "tokens": tokens,
            "metadata": metadata or {}
        })
        self.save()
        return memory_id

    def search(self, query, limit=3):
        query_tokens = self._tokenize(query)
        results = []
        for mem in self.memories:
            score = self._cosine_similarity(query_tokens, mem["tokens"])
            results.append({
                "id": mem["id"],
                "text": mem["text"],
                "metadata": mem["metadata"],
                "score": round(score, 4)
            })
        results.sort(key=lambda x: x["score"], reverse=True)
        return results[:limit]
