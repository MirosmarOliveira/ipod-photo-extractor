@echo off
chcp 65001 >nul
title Extrator de Fotos iPod Nano 6G
cd /d "%~dp0"

echo ====================================================================
echo  Extrator de Fotos iPod Nano 6G (.ithmb) - v2.0
echo  Consulte README.md para instrucoes
echo ====================================================================
echo.

echo [1/2] Verificando Python...
python --version
if errorlevel 1 (
    echo [ERRO] Python nao encontrado. Instale o Python e adicione-o ao PATH.
    pause
    exit /b 1
)

echo [2/2] Verificando biblioteca Pillow...
python -c "import PIL" >nul 2>&1
if errorlevel 1 (
    echo Pillow nao encontrado. Instalando...
    python -m pip install Pillow
    if errorlevel 1 (
        echo [ERRO] Nao foi possivel instalar Pillow.
        pause
        exit /b 1
    )
)

echo.
echo Extraindo e aprimorando fotos...
echo.
python "%~dp0extrair.py"

echo.
pause
