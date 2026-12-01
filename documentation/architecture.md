# Architecture

Iodine's architecture is relatively simple as it takes advantage of the TanStack ecosystem:

```mermaid
flowchart LR
    FE["Frontend (React)"]
    BE["Backend (TanStack Start)"]

    D1["Database (Cloudflare D1)"]
    AI["AI providers (Google, OpenAI, etc.)"]
    MCP["MCP servers"]

    FE --> BE

    BE --> D1
    BE --> AI
    BE --> MCP

    MCP --> Canvas["Canvas LMS"]
    MCP --> scifind["scifind (Data Science)"]
```

[[_TOC_]]

## Vendor lock-in

Iodine's architecture does rely on Cloudflare's serverless ecosystem for its database. I do not make an attempt to abstract this away since this makes deployment trivial and data access is only used in very specific places (e.g. authentication, chat management) and is not a primary concern. Migrating away to a different provider would be easy but make deployment more complex.
