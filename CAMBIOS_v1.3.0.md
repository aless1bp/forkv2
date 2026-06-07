# YSS Read v1.3.0 — Changelog

## Bugs corregidos

### 🔴 Críticos
- **[BUG-C1]** `video-block.js`: El timer de 25s ya NO desbloquea el audio si YSS está activo.
  El timer ahora se cancela automáticamente cuando el reader arranca correctamente.
- **[BUG-C2]** `src/dubbing-init.js`: DubbingEngine ya NO se inicializa al cargar la página.
  Solo arranca cuando el usuario activa dubbing desde el popup. Elimina los errores
  de red constantes a puertos 8020/8021/8022.
- **[BUG-C3]** `src/clients/OllamaTranslator.js`: Reemplazado fetch directo a localhost
  por el proxy en background.js. Elimina errores CORS intermitentes.

### 🟠 Altos
- **[BUG-A1]** `subtitle_fixer.js`: Sync catch-up threshold 3s → 8s.
  El TTS ya no se cancela constantemente durante la traducción con Ollama.
- **[BUG-A2]** Coordinación de overlays: cuando dubbing está activo, el gapReaderLoop
  cede el control del overlay para evitar texto doble en pantalla.
- **[BUG-A3]** `video-sync.js`: Timer duplicado de 25s eliminado.
- **[BUG-A4]** `popup-tabs.js`: Reemplazado localStorage por chrome.storage.local.
  El tab activo del popup ahora persiste correctamente entre sesiones.

### 🟡 Medios
- **[BUG-M2]** `manifest.json`: Permiso `webRequest` eliminado (no se usaba, generaba advertencias).
- **[BUG-M3]** `src/dubbing-init.js`: Añadido MutationObserver para detección inmediata de cambios de video.
- **[BUG-M4]** `subtitle_fixer.js` + `src/dubbing-init.js`: Añadido listener `yt-navigate-finish`
  para reset correcto al navegar entre videos en YouTube (SPA).

### 🟢 Leves
- **[BUG-L1]** `background.js`: Timeout total de 20s para ambos intentos de Ollama combinados.
- **[BUG-L2]** `subtitle_fixer.js`: Console.logs frecuentes del loop (cada 250ms) silenciados.
  Activar con `window.YSS._debugMode = true` en consola para debugging.

## Archivos modificados
- `video-block.js`
- `video-sync.js`
- `src/dubbing-init.js`
- `src/clients/OllamaTranslator.js`
- `subtitle_fixer.js`
- `popup-tabs.js`
- `background.js`
- `manifest.json` (versión 1.2.0 → 1.3.0)
