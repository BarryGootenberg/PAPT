@echo off
rem One-time setup for the rabbi voice test (about 6 GB: Python, PyTorch for the GPU, the voice model).
cd /d "%~dp0"
chcp 65001 >nul
where uv >nul 2>nul || (
  echo Installing uv ^(the Python tool^)...
  powershell -NoProfile -ExecutionPolicy ByPass -Command "irm https://astral.sh/uv/install.ps1 | iex"
)
set "PATH=%USERPROFILE%\.local\bin;%PATH%"
echo Installing Python, PyTorch ^(GPU^) and Hebrew ChatterBox. This takes a while the first time...
uv sync || (echo. & echo Setup failed. Send Claude a screenshot of the messages above. & pause & exit /b 1)
if not exist phonikud-1.0.int8.onnx (
  echo Downloading the Phonikud Hebrew nikud model...
  curl -L -o phonikud-1.0.int8.onnx https://huggingface.co/thewh1teagle/phonikud-onnx/resolve/main/phonikud-1.0.int8.onnx
)
uv run python -c "import torch; print('GPU ready:', torch.cuda.get_device_name(0)) if torch.cuda.is_available() else print('WARNING: no GPU found, it will run slowly on the CPU')"
echo.
echo Setup done. Put the 3 WhatsApp recordings from the rabbi in the input folder, then double-click test.bat.
pause
