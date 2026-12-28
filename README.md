# Villain Fit

A character creator in your browser, made for [Villain Wear](https://github.com/Villain-GH/Villain-Wear): [villain.fit](https://villain.fit)

1. Choose your game folder, or drop it on the page.
2. Dress Lucia or Jason.
3. Press **Save character**, put the file in Villain Wear's `villain-wear-characters` folder and import it in the game.

**Face from a photo** (button at the bottom left of the figure): one dialog does it all. Choose Lucia or Jason, see what a good photo is, then choose or drop the picture; the dialog shows the face it found, the eye colour and how many sliders it set, and the sliders and eye colour land in the Face and Eyes tabs. The page reads a straight-on portrait and the page reads the shape of the face and the eye colour, on your PC, with Google's MediaPipe Face Landmarker (Apache-2.0, `docs/face/`; its usage metrics are switched off, see `docs/face/CHANGES.txt`). It fills in the 12 sliders it can measure, out of 34, in the Face tab. The head on the page shows the ones that move its own vertices: the sculpt is Villain Wear's own code (`face_deform` in `menu.wasm`) run on the game's own head vertices from your game folder, positions only, as the mod does. Choose a name and Lucia or Jason, then Save into the game (Chrome, Edge, Brave on https) or Download file; in the game, Saved outfits, Import. It is a rough likeness (`docs/likeness.js`).

**Face tab:** the menu's own Face tab works here as in the game, with all 34 sliders. A photo fills them in, and you can adjust any of them before you save. The head on the page follows the 17 that move the head's own vertices (jaw, chin, cheeks, nose, lips, mouth), using the mod's own sculpt code. The other 17 turn skeleton bones. The page does not have the skeleton, but it has the head's skin weights, so it moves the head, ear, throat, neck and back-of-head sliders on the mesh the way the bones would (pivots are the weighted centres of each bone's vertices, an estimate), and turns the eyes about their own middles. Hats, hair and the eyes follow the head bone. Iris size, pupil size and teeth size have nothing to turn on the page (the iris and pupil are painted on the eye texture, the teeth are not drawn); they are saved in the file and show in the game.

You need your own copy of the game, version 1.0.2.1. The page reads the models from it on your PC.

- **Nothing is uploaded.** No cookies, no accounts, no statistics. A reload forgets everything, with one exception: "Save into the game" remembers which folder you picked, in this browser only (IndexedDB holds the folder handle, not a file or a path). "Forget folder" removes it.
- **No game files here.** This repository has only code, and a list of piece names and where each one lies in the game's own file.

**Colour panels:** the menu's Eyes, Hair and Garment Dye panels work here and the figure follows them. Eyes use the game's own iris rule (`recolour_own_eye`: the eye texture's alpha is the iris mask, the pupil and white stay), with the iris mean measured once per eye texture (`tools/iris_y.py`). A dye sets a piece's base colour and its pattern layers' colours; prints keep their own. Hair draws through the game's own root-to-tip colour ramps (`haircol::stops` and `bake_ramp`, exported by `menu.wasm`), so base and tips are the game's colours; the streak, highlight and lowlight strands use the same ramps, but how many strands of each kind a style has is an estimate. Beard and brows are not drawn yet.

**Hair:** the strands are the game's own guide strands, thickened into about 9,000 ribbons, shaded darker at the root. The game curls its child strands by rules the page cannot read, so styles the game itself names `wavy` or `curly` get waves of an estimated size (`CURL` in `docs/decode.js`); `straight` ones are left as they are. It is a stand-in, not the game's hair.

**Makeup & Nails:** fingernails, nails and toenails draw on the figure (they are real meshes in the game). Brows and lashes do not: in the game they are strand data like hair and the page has no index for it yet, and their mesh is a one-triangle placeholder. Lipstick, eyeshadow, eyeliner and blush do not draw yet: the game's table for them has not been found.

Colours are close guesses for now, without prints. Brows, makeup, tattoos and body sliders are not in yet.

## License
[GPL-3.0-or-later](LICENSE)
