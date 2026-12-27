@echo off
call "C:\Program Files (x86)\Microsoft Visual Studio\18\BuildTools\VC\Auxiliary\Build\vcvars64.bat" >nul
cd /d "%~dp0"
cl /nologo /utf-8 /std:c++20 /O2 /fp:fast /arch:AVX2 /openmp /EHsc bake.cpp /Fe:bake.exe /Fo:bake.obj
