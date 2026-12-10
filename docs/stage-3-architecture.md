# Neqtra AI — Stage 3 AI Architecture

## Independent AI Intelligence Engine (`apps/ai-engine`)
`@neqtra/ai-engine` is decoupled from HTTP/Express transport and provides:
- `HttpAIProviderTransport`: Real native-fetch HTTP adapters for **OpenAI**, **Google Gemini**, **Anthropic**, **Ollama**, and **OpenAI-Compatible** endpoints with configurable timeouts, retries, and controlled model fallback.
- `MockAIProviderTransport`: Deterministic mock strictly for `NODE_ENV=test` CI suites.
- `AIIntelligenceEngine`:
  - `classifyMessage()`: Structured JSON output validated via Zod (`classificationOutputSchema`) across 13 intents, 4 sentiments, 5 priorities, entities, confidence, and safety flags.
  - `scoreLead()`: Transparent 0–100 lead scoring across Cold/Low/Warm/Hot/Very Hot bands with per-factor breakdown and opt-out zeroing.
  - `generateReply()`: RAG-grounded contextual reply generation with tone/length/translation modifiers and strict anti-hallucination guardrails.
- `rag.ts`: Overlapping semantic text chunking, normalized feature-hashing vector embeddings, and hybrid cosine + lexical retrieval with honest source attribution.
- `safety.ts`: `<untrusted_data>` delimiter wrapping, prompt-injection detection, opt-out detection, and complaint escalation detection.
