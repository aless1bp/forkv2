@echo off
setlocal enabledelayedexpansion

echo Iniciando Ollama local en http://127.0.0.1:11434 ...
set "OLLAMA_PATH=C:\Program Files\Ollama\ollama.exe"
if not exist "!OLLAMA_PATH!" (
  if exist "%ProgramFiles%\Ollama\ollama.exe" set "OLLAMA_PATH=%ProgramFiles%\Ollama\ollama.exe"
)
if not exist "!OLLAMA_PATH!" (
  if defined ProgramFiles(x86) if exist "%ProgramFiles(x86)%\Ollama\ollama.exe" set "OLLAMA_PATH=%ProgramFiles(x86)%\Ollama\ollama.exe"
)
if not exist "!OLLAMA_PATH!" (
  for /f "delims=" %%P in ('where ollama.exe 2^>nul') do (
    set "OLLAMA_PATH=%%P"
    goto :FoundOllama
  )
)

:FoundOllama
if exist "!OLLAMA_PATH!" (
  echo Usando Ollama en: !OLLAMA_PATH!
  start "Ollama" "!OLLAMA_PATH!" serve --host 127.0.0.1 --port 11434
  echo Ollama iniciado. Espera unos segundos y luego prueba la extensión.
) else (
  echo Error: no se encontró ollama.exe.
  echo Asegúrate de que Ollama esté instalado y disponible en el PATH, o edita este archivo para fijar la ruta correcta.
  echo Ruta esperada por defecto: C:\Program Files\Ollama\ollama.exe
)
endlocal
