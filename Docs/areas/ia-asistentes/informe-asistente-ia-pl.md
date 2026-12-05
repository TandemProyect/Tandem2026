# Raport techniczny — Asystent IA Desing

Data: 2 grudnia 2026. Ten dokument opisuje produkt. Nie dodaje języka polskiego do asystenta: asystent odpowiada po hiszpańsku i angielsku.

## 1. Jak się nazywa

- **Nazwa produktu:** Asistente IA (Asystent IA).
- **Nazwa techniczna:** lokalny interpreter poleceń w języku budowy. To nie jest model generatywny ani płatna usługa językowa.
- **Dwa zastosowania, ten sam czat:**
  - **Asystent IA ściany:** zestawienie materiału i zmiana paneli otwartej ściany.
  - **Asystent IA projektu:** rysowanie i zmiana planu przyciskiem IA na pasku trybów.

## 2. Producent

Interpreter, katalog i ekrany to **własne oprogramowanie Tandem**, w produkcie Desing. Nie ma zewnętrznego producenta rozumienia tekstu i nie zainstalowano żadnej biblioteki sztucznej inteligencji (ani NuGet, ani npm). Kod importuje tylko inne własne pliki przeglądarki.

Jedyna obca usługa to **głos przeglądarki** (Web Speech API, standard W3C):

- Mikrofon w Chrome lub Edge wysyła dźwięk do **Google** albo **Microsoft**, zależnie od przeglądarki.
- Odczyt na głos używa `speechSynthesis` i głosów systemu, najlepiej lokalnych.

Bez mikrofonu tekst działa dalej i nie wymaga sieci głosowej.

## 3. Jak został wprowadzony

1. Najpierw jako karta formularza ściany (prostej i łukowej) oraz na stronie wtyczki AutoCAD. Rozumienie działa w przeglądarce: normalizuje tekst, toleruje błędy i ocenia intencję. Serwer liczy szalunek tylko wtedy, gdy jest potrzebny.
2. 14.11.2026 dodano przycisk **IA** na pasku trybów. Używa tego samego czatu i ma własny rejestr poleceń. Przeglądarka wywołuje tylko funkcje, które już istniały (rysuj, przesuń, usuń, cofnij).
3. Tego samego dnia katalog przeszedł do bazy (`TSql_Ai*`): polecenia, frazy po hiszpańsku i angielsku, środowiska rozmowy i odpowiedzi. Te wiersze są takie same w develop i w produkcji.
4. Niezrozumiana fraza jest zapisywana na serwerze (`App_Data/IA/frases-no-comprendidas.json`). Programista może przypisać ją do istniejącego polecenia dla wszystkich. Zwykły użytkownik zapisuje ją tylko dla siebie. Nie tworzy się nowych poleceń.
5. Dostęp zamyka funkcja uprawnień `IA`. Katalog intranetu jest w menu Develop (`DevelopAi`).

## 4. Części składowe

Nie ma klas z pakietu SDK sztucznej inteligencji. Produkt składa się z własnych modułów i kilku klas serwera.

### Przeglądarka

| Moduł | Rola |
|-------|------|
| `wall-ai-assistant.js` | Czat (`mountWallAiChat`), interpreter ściany (`maStlWallAiHandleMessage`, `maStlWallAiAnalyze`), mikrofon i głośnik |
| `design-ai-assistant.js` | Panel projektu (`maStlDesignAiInit`, `maStlDesignAiHandleMessage`) i rejestr `MA_STL_DESIGN_AI_COMMANDS` |
| `ai-command-catalog.js` | Pobiera katalog i zapisuje niezrozumianą frazę (`maStlAiLogUnknownPhrase`) |
| `master-article-details-stl-viewer.js` | Most `window.maStlDesing2AiBridge`: tylko rysuje i woła to, co przeglądarka już umie |
| `wall-edit-form.js` | Karta ściany i tryb zwarty 450 × 800 |

### Serwer (C#)

| Klasa | Rola |
|-------|------|
| `Desing_2Controller` (części `AiCommands` i `AiUnknownPhrases`) | Czyta katalog i zapisuje niezrozumianą frazę |
| `AiCommandRow`, `AiCommandUserRow` | Wiersze odczytu katalogu |
| `DevelopAiController` | Ekran Develop katalogu |
| `DevelopAiRepository`, `DevelopAiCommandRow` | Zapytanie tego ekranu |
| `DevelopAi` | Teksty ekranu |
| `Atk60PanelStock` | Limit albo wykluczenie szerokości paneli |
| `Atk60PanelReplace`, `Rule` | Żądana zamiana paneli, zawsze między panelami |
| `Desing2FormworkIdsRequestDto` | Z `Preview` liczy jedną ścianę bez zapisu szalunku projektu |

### Dane

`TSql_AiCommand`, `TSql_AiCommandPhrase`, `TSql_AiCommandUser`, `TSql_AiCommandUserPhrase`, `TSql_AiEnvironment`, `TSql_AiEnvironmentReply`, `TSql_AiUserSettings`.

## 5. Granica

Nie wywołuje OpenAI, Azure OpenAI ani innego modelu. Jeśli pewność jest za niska, pyta albo mówi, że nie zrozumiał. Sam nie usuwa, nie przesuwa i nie obraca, jeśli polecenie nie jest zarejestrowane i potwierdzone.
