$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
New-Item -ItemType Directory -Path build -Force | Out-Null
function Assert-CompileResult {if($LASTEXITCODE -ne 0){throw "Build failed ($LASTEXITCODE)"}}
$llvm = if($env:EMSDK) { Join-Path $env:EMSDK 'upstream\bin' } else { '' }
$clang = if($llvm -and (Test-Path "$llvm\clang++.exe")) { "$llvm\clang++.exe" } else { 'clang++' }
& $clang --target=wasm32 -std=c++17 -O3 -ffreestanding -fno-exceptions -nostdlib -c src/material.cpp -o build/surface.o
Assert-CompileResult
rustc --edition 2021 --crate-type lib --emit=obj -C panic=abort -C opt-level=3 --target wasm32-unknown-emscripten ..\Engine\Physics\orbit_flight.rs -o build/flight.o
Assert-CompileResult
$lld = Join-Path (rustc --print sysroot) "lib\rustlib\$( (rustc -vV | Select-String '^host: ').ToString().Substring(6) )\bin\rust-lld.exe"
& $lld -flavor wasm --no-entry --strip-all --export=fly --export=rig_pointer --export=asphalt --export=mist --export=slide --export=bounds_pointer --export=eye_pointer build/flight.o build/surface.o -o build/city.wasm
Assert-CompileResult
node tools/pack.cjs
Assert-CompileResult
