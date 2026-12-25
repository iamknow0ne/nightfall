# NIGHTFALL

[Play NIGHTFALL in your browser](https://iamknow0ne.github.io/nightfall/)

A solo cyberpunk action RPG with 50 playable operatives, personal weapons, four-hit chains, signature attacks and a rooftop raid. Everyone is available from the start. Recruiting improves ranks using in-game currency.

**Contains blood, dismemberment and bright flashes.** Click the settings icon in the lobby or press Escape to turn gore off before deploying.

## Movement in 1.9

Choose **Loadout → Free Run**. Hold **W** to sprint, then switch directly to **S**. Watch the lead boot brake and the other foot take the next step. Try **Shift** from a standstill and again while running. **V** switches between side and chase views. Hold **Z** to walk or tap **Space** to dash.

All 50 operatives use the new turn. Their gaze leads the shoulders into the change of direction, arms balance the weapon and coat panels move around the legs. Jumps now ease into lift-off and landing without changing attack timing.

## Start playing

Open the game in a current desktop browser with WebGL 2 and hardware acceleration. Choose **Play game** to download about 86 MB. Use the fullscreen control in the top-right corner before launch, or move the pointer to the top center during play.

Choose **Operatives** to switch fighters. Choose **Loadout → Training** to test a weapon or **Deploy** to enter a mission. Use the controls during loading to see the key bindings.

| Input | Action |
| --- | --- |
| WASD or arrows | Move |
| Hold Z while moving | Walk |
| J or left mouse | Attack and chain strikes |
| K | Weapon follow-up after contact |
| X | Signature move |
| Q / E / R | Skills and ultimate |
| Space / Shift | Dash or counter / jump |
| F / H | Execute / hijack |
| Tab | Manual → auto path → auto battle |
| C | Freeze and enter photo mode |
| A / D, W / S, P in photo mode | Orbit, zoom, download PNG |
| Escape | Pause or return |

Progress saves to the current browser profile on this site. Clearing site data removes those saves. The browser and native app have separate profiles.

## Web edition

Version 1.9.0. The `docs` directory contains the compiled Unity player for GitHub Pages. It includes a WebAssembly executable, the game assets, and a loader that assembles compressed files with automatic retries. The Unity editor project is maintained separately.

## Credits and notices

- [Humanoit](https://github.com/azakhary/humanoit) rendering code and Soft Porcelain v1 maps by Avetis Zakharyan and Humanoit contributors, adapted under the [MIT license](docs/StreamingAssets/Humanoit-License.txt).
- The facial meshes adapt the [MediaPipe canonical face model](https://github.com/google-ai-edge/mediapipe/tree/master/mediapipe/modules/face_geometry/data), using fitted landmarks, subdivision and additional scalp and jaw geometry. [Apache 2.0 license](docs/Assets/LICENSE-MediaPipe.txt).
- The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. Motion clips retargeted from [Bruce Hahne’s BVH conversion](docs/Assets/CMU.txt).
- [Barlow](docs/Assets/Barlow.txt) and [Barlow Condensed](docs/Assets/Condensed.txt), SIL Open Font License.
