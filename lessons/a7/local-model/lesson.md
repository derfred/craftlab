---
id: a7.local-model
title: A local model in the Assistant
module: a7
level: L2
minutes: 30
skills: [running a local model server, tool-calling models, Add agent, the privacy model]
requires: [a1.connect]
runs_in: [desktop]
start: blank
variants: [assistant]
---

## Goal

Run a model on your own computer, connect it to the Assistant, and have it make a 20 mm cube.
You come away knowing which models can drive SolidCraft at all and what stays on your machine.

## Spec

At the end:

- the Assistant's agent is an OpenAI-compatible endpoint on this computer (`localhost`,
  `127.0.0.1` or `[::1]`), connected;
- in a new design, the local model has made a 20 mm cube from the prompt below: one body,
  20 × 20 × 20 mm, 8,000 mm³;
- you can say what the design and the conversation are sent to, and what is not sent anywhere.

## Steps

1. **A model server.** Install Ollama (ollama.com) or LM Studio (lmstudio.ai) and start it.
2. **A model that calls tools.** In Ollama, `ollama show <model>` lists `tools` under
   capabilities for those that can; in LM Studio, look for the tool-use badge. SolidCraft's guide
   "Local models with the Assistant" has a table of results; with about 8 GB of graphics memory
   start with the one it recommends. Download it (`ollama pull <model>`).
3. **Add it.** Preferences › Assistant › **Add agent…** › API endpoint, OpenAI-compatible API, preset Ollama
   (`http://localhost:11434/v1`) or LM Studio. Pick the model, press **Test**, add it. If a
   warning under the model picker says it can only chat, pick another.
4. **New design** (millimetres), open the Assistant, choose your endpoint in the agent switcher,
   **Connect**.
5. Send the prompt. Watch the tool cards: a model that writes JSON into its reply instead of
   calling a tool does nothing, and the panel says so.

```prompt
Make a 20 mm cube.
```

6. Run the check. If it fails, try once more with **New chat**; then try another model.

## Hints

### Concept

Tool calling is the whole game: the model must answer with a structured call, not with text
describing one. Size helps less than you'd think; the guide's table has 7B models that pass every
task and 14B models that never call a tool.

### Command

Preferences › Assistant › Add agent…, the agent switcher under the Assistant's title, New chat.

### Show me

[Watch a local model being added and asked for a cube](script:demo)

## With the Assistant

This lesson is the Assistant variant: the prompt is in step 5.

## Format notes

- `assistant: {agent: {kind: api, host: local}}` reads `ui.agent_chat {}`'s
  `currentAgent` and `agents`. Whether that reply carries the endpoint's `base_url` is not
  documented in control-protocol.md; if it doesn't, the host can't tell a local endpoint from a
  remote one and this item becomes a `self_check`.
- The privacy question is a `self_check`. A short multiple-choice item (provisional kind
  `quiz`) would grade it without a model: "Which of these leave your computer with an Ollama
  endpoint on localhost? the design / the conversation / the API key / nothing".
