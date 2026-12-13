# Jozi Taxi Rush geometry and optics

The game imports a freestanding C++17 module through dist/precision.js. Its WebAssembly bytes are embedded in dist/visuals-wasm.js to work on file URLs without fetching another asset. The only host functions are sine and cosine. The module has one transient float buffer. Copy values before invoking another kernel.

From the repository root, with Zig 0.13.0 and Node 20 or newer, run

```sh
sh tools/build-visuals.sh
node tests/precision.mjs
npm install --no-save esbuild
node tools/ses-bundle.cjs Jozi-Precision.html
```

Set ZIG to a specific compiler executable if needed. Commit the generated JavaScript module with its C++ source. Check the studio and the Bree test drive with Chrome. Use the 3D front and left presets to inspect the wheels, and V during the test drive to orbit the vehicle.

* The approved 18 pairs are swept in axial/radial coordinates. The spokes share the original position, normal, colour and UV buffers of the casting. Wheel geometry is cached by fitment.
* A 96 by 3 RGBA8 table contains the split-sum GGX coefficients for paint, glass and metal. WebGL interpolates the response using the view angle. It supplements the existing environment lighting and Fresnel response. The software fallback uses its own lighting.
* Folded metal profiles and curved knee braces join the existing shop and rank meshes. Dimensions are in metres. The braces are an architectural interpretation for Bree and MTN.
* All three features run at asset construction time. The game continues to use Three.js and its existing local material maps. If WebAssembly is disabled the original spokes, fascia and lighting remain available.
