# Above the cloud sea

`index.html` is the whole scene in one file, with three.js and the meshes inside it. It loads nothing from the network.

The dragon and the cliff are signed distance sculpts in `src/sculpt`. `npm run sculpt` meshes them into `src/data`, and needs Python with `xatlas` and `numpy` for the unwrap. Set `PYTHON` if it is not on the PATH. `npm run build` bundles everything into `index.html`.

The browser paints the scales, wing veins, sky and rock on the GPU while the page loads. Add `?q=high`, `?q=mid` or `?q=low` to the address to force a quality level.
