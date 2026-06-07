@echo off
setlocal enabledelayedexpansion

echo Abriendo Brave con remote debugging port 9222...
set "BRAVE_PATH=C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe"
if not exist "!BRAVE_PATH!" (
  for /f "delims=" %%P in ('where brave.exe 2^>nul') do (
    set "BRAVE_PATH=%%P"
    goto :FoundBrave
  )
)

:FoundBrave
if exist "!BRAVE_PATH!" (
  start "" "!BRAVE_PATH!" --remote-debugging-port=9222
  echo Brave iniciado. Cierra y abre OpenCode para usar Chrome DevTools MCP.
) else (
  echo Error: no se encontró Brave en la ruta especificada.
  echo Verifica que Brave esté instalado y ajusta la ruta en brave-debug.bat.
  echo Ruta esperada: C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe
  echo Si usas otra carpeta, edita el archivo y actualiza BRAVE_PATH.
)
endlocal
