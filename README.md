# Villain Fit

A character creator in your browser, made for [Villain Wear](https://github.com/Villain-GH/Villain-Wear): [villain.fit](https://villain.fit)

1. Choose your game folder, or drop it on the page.
2. Dress Lucia or Jason.
3. Press **Save character**, put the file in Villain Wear's `villain-wear-characters` folder and import it in the game.

**Face from a photo** (button at the bottom left of the figure): pick a straight-on portrait and the page reads the shape of the face and the eye colour, on your PC, with Google's MediaPipe Face Landmarker (Apache-2.0, `docs/face/`; its usage metrics are switched off, see `docs/face/CHANGES.txt`). It sets only the 17 face sliders that move the head's own vertices, because the page shows the head with exactly those: the sculpt is Villain Wear's own code (`face_deform` in `menu.wasm`) run on the game's own head vertices from your game folder, positions only, as the mod does. The sliders that turn skeleton bones (head size, eyes, ears, teeth, neck) are not set, since the page has no skeleton to show them. Choose a name and Lucia or Jason, then Save into the game (Chrome, Edge, Brave on https) or Download file; in the game, Saved outfits, Import. It is a rough likeness (`docs/likeness.js`).

**Face tab:** the menu's own Face tab works here as in the game, with all 34 sliders. A photo fills them in, and you can adjust any of them before you save. The head on the page follows the 17 that move the head's own vertices (jaw, chin, cheeks, nose, lips, mouth), using the mod's own sculpt code. The other 17 (head size, eyes, ears, teeth, neck) turn skeleton bones, which the page does not have: they are saved in the file and show in the game.

You need your own copy of the game, version 1.0.2.1. The page reads the models from it on your PC.

- **Nothing is uploaded.** No cookies, no accounts, no statistics. A reload forgets everything, with one exception: "Save into the game" remembers which folder you picked, in this browser only (IndexedDB holds the folder handle, not a file or a path). "Forget folder" removes it.
- **No game files here.** This repository has only code, and a list of piece names and where each one lies in the game's own file.

Colours are close guesses for now, without prints. Brows, makeup, tattoos and body sliders are not in yet.

## License
[GPL-3.0-or-later](LICENSE)
