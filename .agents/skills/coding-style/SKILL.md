---
name: coding-style
description: Write and edit FloodLine code in a simple, readable, human style without triple-quoted docstrings, em dashes, or over-engineered abstractions. Use whenever creating, editing, or reviewing any file in this workspace.
---

# FloodLine Coding Style

Follow these rules whenever writing or modifying code in this repository.

## Comments and Punctuation

- Use `#` for Python comments and `//` for JavaScript comments. Never use `"""..."""`, `'''...'''`, or JSDoc `/**...*/` blocks.
- Keep comments short and plain. Add a comment only when the reason behind a line is not obvious from the code itself.
- Do not add section banners (`# ====`, `# ----`), step-by-step narration of obvious lines, or emojis.
- Never use em dashes or en dashes in code, comments, strings, or docs. Use plain hyphens (`-`), commas, colons, or periods.

## Simplicity and Clarity (Especially `backend/`)

- Write code that is as simple as possible and easy for a teammate to read on the first pass.
- Do not shorten code if it makes it harder to read. Prefer clear `for` loops, straightforward `if` statements, and intermediate variables over nested comprehensions, chained ternaries, or compact one-liners.
- Use plain functions and simple data structures (`dict`, `list`, small `dataclass`) instead of deep class hierarchies, wrapper layers, factories, or abstract base classes.
- Use clear, descriptive variable and function names instead of cryptic abbreviations.
- Write only what is needed for the current task. Do not add speculative hooks, unused helpers, or `NotImplementedError` scaffolding unless asked.
- Avoid defensive clutter like redundant `try/except` blocks or boilerplate validation where simple direct code works.

## Workspace Boundaries

- Keep `backend/` and `frontend/` cleanly separated. Do not edit `frontend/` unless the task asks for frontend changes.
- Keep the repository clean: do not leave behind stray sample outputs, temporary scripts, or extra markdown files unless asked.
- Never add assistant-specific files, links, or boilerplate notices inside code or docs.

## Quick Example (`backend/`)

```python
# Good: plain loop, clear names, # comment only if needed
def get_open_roads(roads, closed_ids):
    open_roads = []
    for road in roads:
        if road["id"] not in closed_ids:
            open_roads.append(road)
    return open_roads
```

```python
# Avoid: triple-quoted docstring and compressed one-liner with short names
def get_open_roads(rs, c):
    # (imagine triple-quoted docstring here)
    return [r for r in rs if r["id"] not in c]
```
