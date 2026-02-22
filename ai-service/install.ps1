# DentalAI AI Service - Windows PowerShell install (avoids Pillow wheel build failures)
Write-Host "Installing AI service dependencies (pre-built wheels only)..."
python -m pip install --upgrade pip
python -m pip install --only-binary :all: -r requirements.txt
if ($LASTEXITCODE -ne 0) {
  Write-Host ""
  Write-Host "ERROR: Install failed. Ensure you use 64-bit Python 3.9-3.12." -ForegroundColor Red
  Write-Host "32-bit Python is not supported - Pillow has no pre-built wheels for it." -ForegroundColor Red
  exit 1
}
Write-Host "Done."
