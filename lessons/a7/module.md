---
id: a7
title: Local and private
level: L2
after: [a1]
lessons: [local-model, benchmark]
---

Run the Assistant on a model on your own computer: Ollama or LM Studio, a model that can call
tools, and SolidCraft's benchmark to find out how well it drives the app. Desktop app only.

## Coming from another CAD tool

Most CAD vendors' AI features run in their cloud. Here nothing leaves your computer unless you
choose an endpoint that is elsewhere: SolidCraft talks to the model server you name, over its
OpenAI-compatible API, and sends the design only to it. The price is capability: small local
models often describe a tool call instead of making it, and you need to measure which ones work.

## Lessons

| Lesson | MVP | What it covers |
|---|---|---|
| `a7.local-model` | no | Ollama or LM Studio, tool-calling models, Add agent, the privacy model, a first task |
| `a7.benchmark` | no | the graded exercise: `solidcraft-cli bench-assistant` on two models, and the A3 task on both |

A7 is outside the suggested MVP (M0–M3, A1–A3).
