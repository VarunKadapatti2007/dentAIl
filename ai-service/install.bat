@echo off
REM DentalAI AI Service - Windows install (avoids Pillow wheel build failures)
echo Installing AI service dependencies (pre-built wheels only)...
python -m pip install --upgrade pip
python -m pip install --only-binary :all: -r requirements.txt
if %ERRORLEVEL% NEQ 0 (
  echo.
  echo ERROR: Install failed. Ensure you use 64-bit Python 3.9-3.12.
  echo 32-bit Python is not supported - Pillow has no pre-built wheels for it.
  exit /b 1
)
echo Done.
