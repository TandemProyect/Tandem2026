# Technical report — Desing AI Assistant

Date: 2 December 2026. This document describes the product. It does not add Polish to the assistant: the assistant replies in Spanish and English.

## 1. What it is called

- **Product name:** Asistente IA (AI Assistant).
- **Technical name:** a local command interpreter for site language. It is not a generative model and not a paid language service.
- **Two uses, one chat shell:**
  - **Wall AI Assistant:** material take-off and panel changes for the open wall.
  - **Design AI Assistant:** draw and edit the plan from the IA button on the mode bar.

## 2. Manufacturer

The interpreter, the catalogue and the screens are **Tandem’s own software**, inside Desing. There is no external manufacturer of the understanding, and no artificial-intelligence library was installed (neither NuGet nor npm). The code only imports other viewer files that we wrote.

The only outside service is the **browser voice stack** (Web Speech API, a W3C standard):

- The microphone, in Chrome or Edge, sends audio to **Google** or **Microsoft**, depending on the browser.
- Read-aloud uses `speechSynthesis` and the system voices, preferably local ones.

Without a microphone, typed text still works and does not need a voice network.

## 3. How it was introduced

1. First, as a tab on the wall form (straight and curved) and on the AutoCAD plugin page. Understanding runs in the browser: it normalises text, tolerates misspellings and scores the intent. The server only calculates formwork when needed.
2. On 14/11/2026 the **IA** button was added to the mode bar. It reuses the same chat and has its own command registry. The viewer only calls functions that already existed (draw, move, delete, undo).
3. The same day the catalogue moved to the database (`TSql_Ai*`): commands, Spanish and English phrases, conversation environments and replies. Those rows are the same in develop and production.
4. An unknown phrase is stored on the server (`App_Data/IA/frases-no-comprendidas.json`). A programmer may bind that phrase to an existing command for everyone. A normal user stores it only for himself. No new command is invented.
5. Access is gated by the rights function `IA`. The intranet catalogue is under the Develop menu (`DevelopAi`).

## 4. Parts

There are no classes from an artificial-intelligence SDK. The product is own modules plus a few server classes.

### Browser

| Module | Role |
|--------|------|
| `wall-ai-assistant.js` | Chat (`mountWallAiChat`), wall interpreter (`maStlWallAiHandleMessage`, `maStlWallAiAnalyze`), microphone and speaker |
| `design-ai-assistant.js` | Design panel (`maStlDesignAiInit`, `maStlDesignAiHandleMessage`) and the `MA_STL_DESIGN_AI_COMMANDS` registry |
| `ai-command-catalog.js` | Loads the catalogue and logs an unknown phrase (`maStlAiLogUnknownPhrase`) |
| `master-article-details-stl-viewer.js` | Bridge `window.maStlDesing2AiBridge`: it only paints and calls what the viewer already does |
| `wall-edit-form.js` | Wall tab and the 450 × 800 compact mode |

### Server (C#)

| Class | Role |
|-------|------|
| `Desing_2Controller` (partials `AiCommands` and `AiUnknownPhrases`) | Reads the catalogue and stores the unknown phrase |
| `AiCommandRow`, `AiCommandUserRow` | Catalogue read models |
| `DevelopAiController` | Develop screen for the catalogue |
| `DevelopAiRepository`, `DevelopAiCommandRow` | Query for that screen |
| `DevelopAi` | Screen texts |
| `Atk60PanelStock` | Panel-width limit or exclusion |
| `Atk60PanelReplace`, `Rule` | Requested panel swap, always between panels |
| `Desing2FormworkIdsRequestDto` | With `Preview`, calculates one wall without saving the design formwork |

### Data

`TSql_AiCommand`, `TSql_AiCommandPhrase`, `TSql_AiCommandUser`, `TSql_AiCommandUserPhrase`, `TSql_AiEnvironment`, `TSql_AiEnvironmentReply`, `TSql_AiUserSettings`.

## 5. Boundary

It does not call OpenAI, Azure OpenAI or any other model. If confidence is too low, it asks or says it did not understand. It does not delete, move or rotate on its own unless that order is registered and confirmed.
