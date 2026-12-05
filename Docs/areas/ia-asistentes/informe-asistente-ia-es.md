# Informe técnico — Asistente IA de Desing

Fecha: 2 de diciembre de 2026. Este documento describe el producto. No añade polaco al asistente: el asistente responde en español e inglés.

## 1. Cómo se llama

- **Nombre de producto:** Asistente IA.
- **Nombre técnico:** intérprete local de órdenes en lenguaje de obra. No es un modelo generativo ni un servicio de lenguaje de pago.
- **Dos usos, un mismo chat:**
  - **Asistente IA del muro:** material y cambio de paneles del muro abierto.
  - **Asistente IA del diseño:** dibujar y modificar el plano desde el botón IA de la barra de modos.

## 2. Fabricante

El intérprete, el catálogo y las pantallas son **desarrollo propio de Tandem**, dentro de Desing. No hay fabricante externo del entendimiento y no se instaló ninguna librería de inteligencia artificial (ni NuGet ni npm). El código solo importa otros ficheros propios del visor.

El único servicio ajeno es la **voz del navegador** (Web Speech API, estándar W3C):

- El micrófono, en Chrome o Edge, envía el audio a **Google** o **Microsoft**, según el navegador.
- La lectura en voz alta usa `speechSynthesis` y las voces del sistema, preferentemente locales.

Si no hay micrófono, el texto sigue funcionando sin red de voz.

## 3. Cómo se introdujo

1. Primero, como pestaña del formulario del muro (recto y curvo) y en la página del plugin de AutoCAD. El entendimiento vive en el navegador: normaliza, corrige faltas y puntúa la intención. El servidor solo calcula el encofrado si hace falta.
2. El 14/11/2026 se añadió el botón **IA** de la barra de modos. Reutiliza el mismo chat y tiene su propio registro de comandos. El visor solo ejecuta funciones que ya existían (dibujar, mover, borrar, deshacer).
3. El mismo día el catálogo pasó a base de datos (`TSql_Ai*`): comandos, frases en español e inglés, entornos de conversación y respuestas. Esas filas son iguales en develop y en producción.
4. Lo que no entiende se guarda en el servidor (`App_Data/IA/frases-no-comprendidas.json`). El programador puede asociar esa frase a un comando ya existente para todos. Un usuario normal solo la guarda para él. No se inventan comandos nuevos.
5. El acceso va por la función de derechos `IA`. El catálogo de la intranet está en el menú Develop (`DevelopAi`).

## 4. Piezas que lo componen

No hay clases de un SDK de inteligencia artificial. Son módulos propios y unas pocas clases de servidor.

### Navegador

| Módulo | Papel |
|--------|--------|
| `wall-ai-assistant.js` | Chat (`mountWallAiChat`), intérprete del muro (`maStlWallAiHandleMessage`, `maStlWallAiAnalyze`), voz y altavoz |
| `design-ai-assistant.js` | Panel de diseño (`maStlDesignAiInit`, `maStlDesignAiHandleMessage`) y registro `MA_STL_DESIGN_AI_COMMANDS` |
| `ai-command-catalog.js` | Descarga el catálogo y registra la frase no comprendida (`maStlAiLogUnknownPhrase`) |
| `master-article-details-stl-viewer.js` | Puente `window.maStlDesing2AiBridge`: solo pinta y llama a lo que el visor ya sabe hacer |
| `wall-edit-form.js` | Pestaña del muro y modo compacto 450 × 800 |

### Servidor (C#)

| Clase | Papel |
|-------|--------|
| `Desing_2Controller` (partes `AiCommands` y `AiUnknownPhrases`) | Lee el catálogo y guarda la frase no comprendida |
| `AiCommandRow`, `AiCommandUserRow` | Filas de lectura del catálogo |
| `DevelopAiController` | Pantalla Develop del catálogo |
| `DevelopAiRepository`, `DevelopAiCommandRow` | Consulta de esa pantalla |
| `DevelopAi` | Textos de la pantalla |
| `Atk60PanelStock` | Límite o exclusión de anchos de panel |
| `Atk60PanelReplace`, `Rule` | Cambio pedido de paneles, entre paneles |
| `Desing2FormworkIdsRequestDto` | Con `Preview` calcula un muro sin guardar el encofrado del diseño |

### Datos

`TSql_AiCommand`, `TSql_AiCommandPhrase`, `TSql_AiCommandUser`, `TSql_AiCommandUserPhrase`, `TSql_AiEnvironment`, `TSql_AiEnvironmentReply`, `TSql_AiUserSettings`.

## 5. Límite

No llama a OpenAI, Azure OpenAI ni a otro modelo. Si la frase no alcanza la confianza, pregunta o dice que no ha entendido. No ejecuta por su cuenta borrar, mover o girar si esa orden no está registrada y confirmada.
