# Villain Fit

A character creator in your browser, made for [Villain Wear](https://github.com/Villain-GH/Villain-Wear): [villain.fit](https://villain.fit)

1. Choose your game folder, or drop it on the page.
2. Dress Lucia or Jason.
3. Press **Save character**, put the file in Villain Wear's `villain-wear-characters` folder and import it in the game.

**Face from a photo** (button at the bottom left of the figure): pick a straight-on portrait and the page reads the shape of the face and the eye colour, on your PC, with Google's MediaPipe Face Landmarker (Apache-2.0, `docs/face/`; its usage metrics are switched off, see `docs/face/CHANGES.txt`). The next Export carries them as face sliders and an eye colour line. It is a rough likeness: Villain Wear has 34 face sliders, this sets 12 of them, and the measures are first estimates (`docs/likeness.js`).

You need your own copy of the game, version 1.0.2.1. The page reads the models from it on your PC.

- **Nothing is uploaded or saved.** No cookies, no accounts, no statistics. A reload forgets everything.
- **No game files here.** This repository has only code, and a list of piece names and where each one lies in the game's own file.

Colours are close guesses for now, without prints. Brows, makeup, tattoos and body sliders are not in yet.

## License
[GPL-3.0-or-later](LICENSE)
