# Villain Fit

A face tool for [Villain Wear](https://github.com/Villain-GH/Villain-Wear), in your browser: [villain.fit](https://villain.fit)

Make Lucia or Jason look like a face, then take the result into the game. Clothes, hairstyles, tattoos, makeup and outfits are done in the game, not here.

1. Choose your game folder, or drop it on the page. The page reads the head from your own copy of the game.
2. **Face from a photo**: choose Lucia or Jason, then a straight-on picture. The page fits the face sliders to it, and sets the eye colour, the skin tone and the hair colour (each can be switched off).
3. Adjust anything in the **Skin**, **Face**, **Eyes** and **Hair** (colour) tabs.
4. Save the character into the game's `villain-wear-characters` folder (Chrome, Edge, Brave on https) or download it; in the game, Saved outfits, Import. Skin tone has its own small file (`Skin tone file`), because the character file has no skin lines.

- **Nothing is uploaded.** No cookies, no accounts, no statistics. The photo is read on your PC. A reload forgets everything, with one exception: "Save into the game" remembers which folder you picked, in this browser only (IndexedDB holds the folder handle, not a file or a path). "Forget folder" removes it.
- **No game files here.** This repository has only code and numbers: a list of piece names and where each one lies in the game's own file, the palette index of each face bone, and the typical colour of each skin sheet.

## How the photo becomes a face

- **Landmarks.** Google's MediaPipe Face Landmarker (Apache-2.0, `docs/face/`; its usage metrics are switched off, see `docs/face/CHANGES.txt`) finds 468 points on the photo.
- **The fit** (`docs/fit.js`) matches proportions. Nine ratios are measured on the photo (face length, upper and lower jaw width, cheek width, nose width and length, mouth width, lip height, chin height, each in face widths) and the same ratios on a render of the head, found by the same landmark finder, so the finder's habits cancel. Ten sliders (head height and width, jaw, cheeks, nose, mouth, lips, chin) are then moved until the head's ratios equal the photo's (Gauss-Newton on the ratios, three rounds, a few renders each). The dialog says how many ratios matched and which could not be reached. Comparing all 468 points instead was tried and dropped: most of them cannot be moved by any slider, and the finder's jitter (about 0.6% of the face width) swamped the rest.
- **Depth.** Pictures turned well to one side (20 degrees or more; the camera, a video, or several photos) show how far the nose and the chin stand out. The page reads each picture's angle from the finder's head pose, renders the head at the same angle (the render camera is calibrated against the finder's own pose numbers on renders, so no sign convention is assumed), and matches the nose and chin projection, in face lengths, with the nose-bridge and chin-forward sliders. It is a second stage with the front proportions held, because folding it into one solve let the turned pictures pull the front sliders the wrong way.
- **More than one picture.** Choose several photos, a video, or use the camera and turn your head a little each way. Pictures within 6 degrees of straight are averaged into one low-noise reference shape. `tools/test_multiview.js` renders known sliders from three angles and checks what comes back (face length, head width, jaw width, lip height and chin projection within a few percent; cheek fullness and nose projection can be wrong when they trade against other sliders). Video needs the browser to play the file; the camera needs https.
- **Undo.** Undo, Redo and Reset in the top bar act on the face, eye, skin and hair values (the menu's own undo only knew outfits). A photo import is one step.
- **Limits.** The base head is the game's own and its skin texture cannot change: a photo moves the shape, the colours and the size of features, not the age, the pores or the brows. A selfie lens makes noses and chins larger than they are; the ridge keeps sliders from chasing that.
- **Eye colour.** The game's own rule (`recolour_own_eye`): the eye texture's alpha is the iris mask, the pupil and white stay. The iris mean per eye texture is measured once (`tools/iris_y.py`).
- **Skin tone.** The mod's ten named tones pair a tone and a warmth with a skin colour; the page blends them by distance to colour any tone and warmth, and finds the tone and warmth whose skin, on the character's own skin sheet (`tools/skin_base.py`), looks like the skin sampled from forehead and cheeks. Lighting in the photo can fool it: the checkbox turns it off, and the Skin tab adjusts it.
- **Hair colour.** The colour above the forehead, as the base colour of the game's own root-to-tip ramps (`haircol::stops` and `bake_ramp`); tips, streaks, highlights and lowlights are in the Hair tab.

## The sliders on the head

- The 17 mesh sliders (jaw, chin, cheeks, nose, lips, mouth) run Villain Wear's own head sculpt (`face_deform` in `menu.wasm`) on the game's head vertices, as the mod does.
- The other bone sliders move the mesh by the head's skin weights (decoded from the game's file, `tools/rig.py`): head width, height and depth, ears, throat, neck, back of the head; the eyes turn about their own middles; hair, hats and eyes follow the head bone. The pivots are the weighted centres of each bone's vertices, an estimate: the skeleton's rest poses were not found. Iris, pupil and teeth size have nothing to turn on the page and show in the game only.

## Reshape the face (free-form)

The sliders cannot make every face, so the head can also be reshaped by hand the way a character creator does it. **Reshape the face** turns it on: press on the face and drag, and the face follows; press beside the face to turn the head; double-click a gold dot to take it away; **Mirror** moves the other side the same way; **Clear reshaping** takes all of it away.

- Each press-and-drag sets one **handle**: a vertex of the character's own head and how far it was moved (up to 25 mm, up to 96 handles). The head around a handle follows smoothly: the handles are solved as a regularised Gaussian interpolation (`warp_offsets` in the mod's `face_mesh.rs`, width 3 cm), so a handle's vertex lands where it was dropped, two handles side by side do not add up to more than either asked, and the sliders keep working underneath (the two add).
- The code is the mod's, shared with the page (`menu.wasm`): the page and the game run the same maths. In the game the mod reads the handles from the character's face file and applies them with the sliders (**untested in game**).
- The handles are `warp <vertex> <dx> <dy> <dz>` lines (millimetres) in `villain-wear-face-<model>.txt`, after the `face` lines; the face tab's sliders and the warp are one history, and a whole drag is one Undo step. **Save into the game** writes that file as well as the character card when there are handles (an older face file of the same character is kept as "previous"); without a folder, **Face shape file** downloads it.
- **From a photo (experimental, on by default; untick it in the photo dialog).** The checkbox in the photo dialog fits handles to the lower face: a render of the fitted head is read by the landmark finder once, each landmark names a vertex (the camera's ray through its pixel) and the difference to the photo's landmark is a move of that vertex; neighbouring moves are smoothed (2 cm), then the head is rendered with the handles to check. Only jaw, nose below the bridge, lips and chin get handles: handles near the eyes made the lids droop, since the eyeballs do not follow the surface. On a render the finder answers only part of a change in the geometry, so it is not asked a second time. On three test photos it moves the head's landmark points about 10 to 20 percent closer to the photo's, which is small; the hand editor is the main tool.

## Tests

`node tools/test_likeness.mjs` runs on its own. The rest (`tools/test_*.js`) run in a headless browser against a local server: `python3 tools/serve.py 8765`, then `node tools/shot.mjs http://127.0.0.1:8765/ out.png 1400 900 tools/test_facetab.js <game folder>`. `test_photo.js` needs a photo of a face as `docs/_photo.jpg` (git-ignored, never commit it).

## License
[GPL-3.0-or-later](LICENSE)
