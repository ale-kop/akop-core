# MCP — write tools

Status: **in progress — phase 2 of 3** · revision 3 · 2026-12-10

## Phases

- [x] Phase 1 — catalog writes (solutions, people, companies)
- [x] Phase 2 — notebook and page writes — revised in rev 3, see History
- [ ] Phase 3 — the write log and its revert screen

## Why

Today `POST /mcp` only reads. People who edit the catalog through a chat
client want to write too, with authorship and a way back.

## Decisions

1. Writes only through OAuth (a real person), never through a minted token.
2. Every write is logged and revertible.

## History

- rev 3 · 2026-12-10 — phase 2 saves the whole page body with a version check,
  because the editor's autosave overwrote concurrent MCP edits.
- rev 2 · 2026-11-20 — phase 1 shipped.
- rev 1 · 2026-11-10 — first draft.
