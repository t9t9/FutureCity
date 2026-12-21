# Build Future City

The [live player](https://t9t9.github.io/FutureCity/) requires no installation. The source tree contains the game in `FutureCity/` and the shared rendering and camera modules it uses in `Engine/`. Keep those two directories together.

## Build the single-file player

Install Node.js 22 or later with npm. From the repository root, run these commands.

```sh
cd FutureCity
npm ci
npm run pack
```

Open the generated **FutureCity.html** in a WebGL 2 browser. The packer embeds the shaders, models, textures, audio, workers and WebAssembly. It uses `prebuilt/city.wasm` on a fresh checkout and prefers `build/city.wasm` after a native rebuild.

## Recompile the C++ and Rust modules

On Windows, install PowerShell 7, Rust via rustup and LLVM with the WebAssembly target. Put `clang++` on PATH or set `EMSDK` to the root of an Emscripten SDK installation. In the same game directory, run the following after installing the npm dependencies.

```powershell
rustup target add wasm32-unknown-emscripten
npm run build
```

The build compiles the surface and cloud generators and the camera physics, links them with rust-lld and packs the player. The packer checks camera movement, collision, wet pavement and cloud density.

## Test

With Google Chrome installed, run `npm test` from the game directory after building. The test runs offline and exercises the menu, camera selection, sound, cinematic playback, resume and emulated touch input. Run `node --test ../Engine/Render/web/*.test.mjs` with Node.js 22 or later to check renderer modules.

## Assets and distribution

The game uses the processed assets in Audio, Models and Materials. The optional Python scripts for producing models and audio require their own tools and original inputs. For crowd processing set `MINT_PEOPLE` to the input directory. The game build requires neither Blender nor the original recordings. See [credits and source links](CREDITS.md).

The Pages workflow verifies the release ZIP against its pinned SHA-256 and serves its FutureCity.html as index.html. The ZIP and this repository are separate downloads.