# AI layer

Model calls go through the Vercel AI SDK and AI Gateway. Every structured output
is defined as a Zod schema in this folder and validated before use.

Rules: see the scientific requirements in the root `AGENTS.md`. Model output
must never create or upgrade a "documented" evidence record.

Not implemented yet (Phase 1 is the foundation only).
