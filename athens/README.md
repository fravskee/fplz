# Athens, 416 BCE

A calm first-person walk through Athens in the lifetime of Socrates, seen through a pair of AR glasses. No combat, no levels.

Run it from any static server and open the page in a WebGL 2 browser:

```
cd athens && python3 -m http.server 8000
```

Nothing to build. Everything (city, people, textures, sound) is generated in the browser; the only library is three.js, kept in `lib/`.

| File | What it holds |
| --- | --- |
| `js/content.js` | The 80 scan entries, timeline, thinkers, roadside facts and guided walks |
| `js/dialogue.js` | The 19 people you can talk to, with a source under each answer |
| `js/terrain.js`, `acropolis.js`, `agora.js`, `city.js` | The land and buildings, at true scale (1 unit is 1 metre) |
| `js/figure.js`, `people.js`, `props.js`, `art2d.js` | Bodies, crowds, objects, painted and carved images |
| `js/nav.js`, `world.js` | Collision, walking rules and route finding |
| `js/lod.js`, `post.js`, `sky.js`, `materials.js` | Distance detail, lens effects, light |
| `js/hud.js`, `audio.js`, `main.js` | The glasses, the sound and the main loop |

Add `?dev` to the address for a paused build with test helpers on `window.G`.

Each entry is graded as well attested, reconstructed or conjectural. Conversations are modern writing based on ancient texts. Free-text questions to characters work only when the page is opened as a Claude artifact.
