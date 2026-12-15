---
description: "MCP server: the tools, the bearer tokens, what a token may read"
paths:
  - "app/Mcp/**"
  - "app/Models/McpToken.php"
  - "app/Http/Controllers/McpController.php"
  - "routes/mcp.php"
---

# MCP server

- A tool hidden from a caller is UNKNOWN when called, never "forbidden": the
  model must not learn that a tool it cannot use exists.
- A token is not a person. Writes require an OAuth connection (a real `User`),
  so every write has an author and passes through a policy.
- Every tool states `readOnlyHint` truthfully; the registry never hard-codes it.
