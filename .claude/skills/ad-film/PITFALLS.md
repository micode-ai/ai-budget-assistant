# Ad-film pitfalls (грабли)

A living list. **Every film adds to it**: when a scene agent, a critic or the director hits a
defect that cost a re-do, write it here as *symptom → cause and fix* before the film is delivered.
Read it at the start of every film and paste the relevant rows into the scene brief.

Collected from `receipt-journey`, `real-salary`, `shared-family`, `oddam-pietnastego`, `kto-placi`
(and their `-en` copies), `paragon-anime` (the anime house style), `sprawa-pieniedzy` (noir), `na-glos` (1930s cartoon), `rpg-subskrypcje` (8-bit RPG), `import-typo` (kinetic typography), `okna-95` (90s OS), `cien-podwojny` (shadow puppets), `tarcza-papier` (cut paper), `kto-komu-ile` (1920s silent film), `super-okazja` (VHS teleshopping), `bogaci` (wall mural), `kropka-do-kropki` (pointillism), `co-mowia-karty` (art nouveau), 2026-09/12.

## Story and timing

| Symptom | Cause and fix |
|---|---|
| N events "on 8ths" don't fit their window (seven rows in five 8ths; 49 coins "two per 16th"; three ticks on 8ths in a quarter-beat) | The storyboard was written without counting. Count every timed list against its grid before handing it out: events ≤ window ÷ step. |
| The first tap of a shot lands 3 frames after the cut, so its sound cue is early | Frame 0 must equal the previous shot's end, so nothing can change on frame 0. Put the first action at least one 16th after the cut, and put the cue there too. |
| Running totals in the film differ from the storyboard's numbers | The app's maths (a shared line divides among whoever has claimed it so far) beats the storyboard's invented sequence. Let the cast compute from state; write only the endpoints in the storyboard. |
| Viewers can't finish reading a caption before the cut (noir: line 2 finished typing 0.4 s before the cut) | Type EVERY line within ~0.7 s of the shot start and hold it to the cut; budget ~15 characters per second of hold. When a shot is too short for its caption, keep the card up over the first beat of the next shot. Move the typewriter-clack cues with the typing. |
| A caption is half-typed on frame 0 | House rule: captions type on over 6 frames. Only the thumbnail shot (01) draws its caption complete on frame 0. |

## Readability at feed size

| Symptom | Cause and fix |
|---|---|
| The key UI state (a status chip, a pill, a total) is ~13–16 px and lost on a phone feed | A phone held by a character is ~300 px wide, so its UI text is tiny. Plan a **magnifier lens or zoom panel** for every payoff state in the storyboard, popping on the beat, joined to the real element by two ink lines. |
| A tapping finger hides the word being tapped, or the price | Aim at the edge of the control (icon end, lower-right corner, chip's bottom edge), never its centre. |
| Speech-bubble tail crosses a face, or a bubble sits on someone's quiff | The cast's tail is vertical. Place bubbles side by side above the heads in speaking order and end each tail in the gap beside the speaker's cheek. Two lines at ~52 px beat one line that runs into the next head. |
| Big phones in a three-shot cover the characters' bodies | Accepted trade-off for readability; keep the faces clear and raise the phones above the table line. |
| A dashed motion line crosses a face | Route overlays through the gaps between heads, or under the chin. |

## Gate and engine

| Symptom | Cause and fix |
|---|---|
| Gate fails "text below y 1540" | A phone or bill placed low draws real text. Keep all UI text above 1540; cast helpers fall back to grey dashes automatically, scenes must not force text there. |
| Frame-cost WARN, 400–900 ms first frames | Cast sprites are cached per pose/scale/boil/target; every new pose or moved hug target rebuilds one. Fine for a WARN; avoid changing poses on every frame. |
| ~100 ms per frame spent on the background | Live `L.stripes` with continuous drift in a set helper. Cache the stripes per boil drawing like the other layers. |
| A "glow" makes an illustrated shot look computer-made | Radial gradients are allowed only on the blueprint plate. Use buzz lines / ink rays on paper. |
| An undefined palette name draws black | Copied scenes reference colours the new film's `lib.pal` lacks. Grep every `P.<name>` against `src/lib.js` after copying a scene from another film. |
| `snap.cjs --help` rendered the whole film | It has no help flag. Always pass `--shot <id> --only`. |
| `render.cjs` output name differs from the expected slug | It names the file after the project folder (`kto-placi-en.mp4`). Adapt the transcode commands. |

## Shared work between agents

| Symptom | Cause and fix |
|---|---|
| Two blueprint shots that should be "the same diagram" drift in styling | No owner for the shared geometry. Name one scene as the owner, make it write the shared block (`// ===== G3 … =====`) **first**, and have the others poll for it and copy it verbatim. |
| A match-cut shot's frame 0 doesn't equal the previous shot's end | The director must forward the exact final-frame calls (stripes call, character pose and opts, screen state) from the finished shot to the next agent. Ask every scene agent to describe its final frame's calls in its report. |
| A characters' expression can't be changed ("grin wider", "eyes slide", "head turns") | The cast API had poses only. Design cast characters with expression parameters (grin level, brow, gaze direction, head turn) from the start. |
| Scenes hand-place hands and props and they drift from shot to shot | The cast exposed whole poses only. Give the cast **hand anchors** (returned points for each hand) and **arm-only / forearm calls** (`CAST.forearm`, `CAST.phoneHeld`) from the start, so a scene attaches a phone or a pointing finger instead of guessing coordinates. |
| A message to a scene agent went to the wrong agent | Keep a written shot → agent map when launching a wave. |
| Characters drift between shots | Characters, phones, app screens and sets live in one `src/cast.js`; scenes call it and never redraw them. |

## Characters, hands and poses (from `paragon-anime`)

| Symptom | Cause and fix |
|---|---|
| A phone held and tapped by two hands tangles into crossed forearms | Both hands came from the same side of the body. Hold the phone with one hand and tap with the hand from the **other** side. |
| A pose with crossed forearms, or a hand floating beside the head, reads as broken | The elbow is hidden or detached. Keep every elbow attached and visible; tightly folded arms need a short, foreshortened forearm (`L2`) or the sleeves cross into an X. |
| A pose looks different in every scene that uses it | Scenes overrode the pose's arm per shot. Fix the cast's default for that pose once and remove the per-scene overrides. |
| An arm looks dislocated: a sleeve floating beside the body, a one-segment stick arm, or a skin stub on the shirt (`kropka-do-kropki`) | Each pose placed its arm pieces by hand (a hard-coded elbow, a redrawn forearm, a too-short bone), so there was no shoulder → elbow → hand chain. Fix in the cast, not per scene: one 2-segment IK arm for every character. Put the shoulder inside the torso's top corner. Draw the upper arm as a shirt-coloured sleeve with no outline seam, then a skin forearm and a hand. Pick the elbow that bends down and out, never above the shoulder for a cup at the mouth. Clamp an out-of-reach target so the hand stays on the arm, and hang props off the real hand. Size the bones so a relaxed arm reaches mid-thigh. Check every pose flat **and** dotted on an all-poses sheet. On a same-coloured shirt, use the shirt's shade tone and an inner fold so the upper arm still reads. |
| A real-person caricature keeps coming back for "one more fix" | Likeness converges feature by feature (hair, then eyes, then relative height). Plan several short rounds, one feature each, and get the likeness sheet + style frames approved **before** any scene is written. |

## Windows and files

| Symptom | Cause and fix |
|---|---|
| A Windows path in a doc turns into `D:\Work<TAB>ools<FF>ilms` | Python/JS string escapes (`\t`, `\f`) in hand-written paths. Use forward slashes, `chr(92)`, or write the file with the editor tool. |
| A bash heredoc fails with "unexpected EOF while looking for matching `'`" | Mixed quotes inside an unquoted or nested heredoc. Write the script to a file with the editor tool and run it. |
| An English string breaks a single-quoted JS literal | Straight `'` in "I'll", "don't". Use typographic ’ “ ” in on-screen English. |
| `sed -i` silently changed a file's line endings | Git Bash `sed -i` writes LF. Keep each file's existing endings; check with `file` after editing. |

## Rendering and audio (from the HyperFrames pencil test, `D:\Work\tools\films\pencil-test\`)

| Symptom | Cause and fix |
|---|---|
| An event drawn one drawing (83 ms) after its sound | The seek time sits just below k/24, and `floor(t*12)` rounds down. Quantise with a tolerance of **+0.05 drawing** (`floor(t*12 + 0.05)`, ~4 ms) — HyperFrames seeks further below k/24 than `+1e-3` covers, so that one still lands on the previous drawing (paragon-anime), and snap cue constants to the drawing grid (`round(c*12)/12`). A reveal `prog(T, cue, …)` is 0 *on* the cue drawing — start it a hair before the cue. |
| `loudnorm I=-14:TP=-1.5` lands at −13 or overshoots the peak | Two-pass linear loudnorm can't reach −14 inside the TP cap on a −15/−16 LUFS mix and falls back to dynamic mode. Two-pass loudnorm then `alimiter`, and measure again. |
| A home-made limiter misses the true peak | Decimating a 4× oversampled signal with `[::4]` drops the inter-sample peak; take the max per group of 4. |
| An eraser leaves striped residue or a ghost that clutters the poster | Sweep a filled band with a rough edge (not a zigzag wider than the brush), pad the rect by overshoot + wobble, and erase to 93–95 % for a "clear the page" rub. |
| "Make the music more anime" | It means a TV-anime **J-rock OP**: double-time drums (120 bpm felt at 240), two rhythm guitars hard L/R + a lead, the royal-road progression IVmaj7–V7–iii7–vi in the choruses, and a key change up a step for the last chorus. Template: `paragon-anime/audio/synth.py`. |
| Sound cues are inaudible or unmeasurable in a dense mix (onset check fails) | The bed masks the cue's attack. Duck every stem for ~45 ms before each cue (paragon-anime: −9 dB) and sharpen the cue's transient; check every onset against the WAV (`audio/onsets.py`, budget 10 ms). |
| HyperFrames is no faster than our renderer on Windows | Screenshot capture mode (~8 fps) plus encoding: ~80 s for 12 s. Iterate with `hyperframes snapshot --at`, render once at the end. |

## Truth

| Symptom | Cause and fix |
|---|---|
| A push in the film says `50 zł` but the real app says `50 PLN` | The product's push copy prints the currency code (`50 PLN`, `EUR 50`). Copy push text verbatim from `notification-i18n.ts`; brand money style applies everywhere else. |
| A child is in the frame and the set has a bar or bottles | No alcohol in any set or receipt when a child appears (paragon-anime moved the scene from a bar to a café; the receipt has no alcohol lines). |
| A feature claim the code doesn't support | Every string, number and status comes from the wiki page, `pl.ts`/`en.ts` or the server i18n. Name the source in the art bible's subject section. |

## Noir grade (from `sprawa-pieniedzy`)

| Symptom | Cause and fix |
|---|---|
| Every panel of a look-test sheet shows the same frame | `FILM.render` memoizes per drawing. Render each panel at a different time (`100 + 10 * i`). |
| The kept colour, the tint or a key light lands beside its object in a zoomed shot | Grade options are SCREEN coordinates and the camera moved the object. Compute them from the camera (the turn: phone at (540, ~976) after the zoom), or from anchors returned this frame. |
| Blind bands stripe across the payoff card and make it hard to read | Mark the card `unlit` (light = 1, no vignette) from the drawing it appears. |
| A grey box shows where the app icon will pop | A `raw` rect leaves pixels ungraded even before the icon draws. Gate `raw` on the icon being visible. |
| A pop, stamp or flash shows one drawing after its sound | `prog(cue, …)` is 0 on the cue drawing (the pencil rule again). Start it ~0.08 s before the cue. And point the sync region at where the event really is (the stamp lands at y 1440, not mid-frame). |
| The orange flood makes the phone screen unreadable | Do not apply the tint inside the keep rects; the screen stays neutral white with only its orange in colour. |
| A Story crop cuts off the hero's hat | Crops copied from another film's Story script: check the frame before you build the card. |

## 1930s cartoon (from `na-glos`)

| Symptom | Cause and fix |
|---|---|
| "Something is wrong with every character's right hand" | The glove was drawn the same way on both sides, so the right one came out inside out (thumb pointing backwards). Mirror the glove across its own axis on one side, so both thumbs point outward. |
| One arm of every character is missing ("не видно правой руки") | The arm target was mirrored twice (the pose already said "outward" with a minus, then the rig flipped it again), so the left-of-frame arm went inward, behind the body, beard or curls. Write arm targets in the figure's own x, check BOTH hands in every shot's contact sheet, and keep a raised hand outside the hair cloud and inside the frame. |
| A bow reads as the whole family tipping sideways | A rotation about the feet is a lean, not a bow. Front view: squash the figure from the feet and close the eyes. |
| A woman reads taller than the man in a two-shot | Hair counts toward height. Measure the top of the hair, not the head (Kasia: figure scale 0.84). |
| A cut opens on a black frame | An iris that opens from radius 0 shows nothing on the first drawing. Start it at ~160 px, centred on the hero's face, and close the previous shot onto the same face. |
| The sync check reports a tap 170 ms early | The approaching finger enters the region before the press. Check the press frames in a snapshot; such a region is a false positive. |
| A `✓` (or other symbol) renders as a box in a Pillow Story | Segoe UI Bold has no glyph for it. Use text only, or a font that has the glyph. |
| `cat > file <<'EOF'` with JS inside fails again ("here-document delimited by end-of-file") | Already in Windows and files: write scripts with the editor tool. A heredoc that holds both quote kinds breaks. |

## 8-bit RPG, kinetic typography, 90s OS (from `rpg-subskrypcje`, `import-typo`, `okna-95`)

| Symptom | Cause and fix |
|---|---|
| Pixel art looks like a blurry vector drawing | Antialiased shapes at full size. Draw at the native low resolution, snap the palette, then scale up nearest-neighbour; text must be thresholded, not just drawn small. |
| "The hero has no eyes in the battle" | The genre's back-view player sprite hides the face, and a caricature of a real person needs his face. Turn the party to the camera; put the supporting cast (the son) in the fight too, reacting to every hit. |
| A victory screen feels empty | A bare "YOU WIN" is no reward. Give the ending a goal from the genre: a castle, a treasure chest that pays out the saving, a princess (Kasia) who joins the party. |
| Polish letters vanish in the pixel font | The stock 8x8 NES fonts have no ą ę ł ś ż. Render a system font at native size and threshold its alpha; bold Consolas/Tahoma at 11 px and up keep the diacritics. |
| A string in the EN version is still Polish ("AI Budżet" in a push, "-87,40" in a column) | A literal in a scene instead of a `STR` key. Every visible string, including brand names and number formats, goes through `strings.js`; check the EN contact sheet frame by frame. |
| A wide word overflows the frame on its first frame | The slam starts at 1.6x scale. Use a smaller `from` (1.15) for long headlines. |
| A typed/stacked layout leaves the bottom third of a 9:16 frame empty | The Reels UI covers the bottom 20 %, but empty is not the same as safe. Fill it with decoration (ground, fence, flowers, a taskbar) that carries nothing must-read. |
| A claim the feature can't back ("AI reads your PDF", "the app cancels the subscription") | Check the gate and the actor: AI PDF reading is Pro, the tracker only reminds — the user cancels. Say who does what on screen ("MICHAŁ anuluje…"). |
| A real-world UI parody drifts toward a trademark | Use the era's grammar only (bevels, title bars, an hourglass), our own product name, our own sounds. |

## Shadow puppets (from `cien-podwojny`)

| Symptom | Cause and fix |
|---|---|
| A figure vanishes against the house or the bed | Ink on ink: a silhouette in front of an ink set has no edge. Pass `{ rim: SH.LIGHT }` to `SH.puppet` (a light outline under the puppet), or keep a strip of screen light between figure and set. |
| Two puppets read as one blob (the baker and his double, a couple in bed, a family sitting up) | Silhouettes merge wherever they touch. Measure the placed figures' x-extents and keep ≥ 20 px of light between figures that must read separately; a front-view puppet is wider than it looks (the baker at s 0.95 is ~270 px). |
| People in bed read as a crumpled lump or "half a body" (user: "образы в тени вообще не понятны") | A front-view figure turned a quarter under a blanket, or cut at the waist to "sit up", has no readable outline. Bed poses are PROFILE poses (Reiniger's own rule): `lie` = a human profile face up (forehead, nose, lips, chin) on a pillow edged by a cut line, above a blanket hump; `sit` = the whole upper body upright, never a torso cut at the waist. Two sleepers: the far one higher, on her own pillow. A circle with a triangle for a nose reads as a cat's ear. |
| A close-up of a held phone hides the family it belongs to | Show the family reacting first, then cut to an INSERT (the room dimmed behind the phone); the tapping hand is a short hand from the frame edge (finger, knuckles, palm, wrist), not a long stick across the frame. |
| The payer looks like the villain (a black mask with white eye slits) | Glasses punched as filled holes read as a burglar's mask in silhouette. Cut the glasses as RIMS (rings), not slots. |
| The son reads as an owl or a cat | His cat-ear headband plus dot-eye holes, without a body below, make an animal head. Take the headband off when he sits up or sleeps. |
| Arms raised "to wake up" read as cheering | Sitting-up poses reach forward/out (≤ the head top), never straight up. |
| The magnifier crops the payoff text | An optical zoom of a 170–420 px phone is wider than the lens. Lay the payoff out at large size IN lens coordinates (`SH.lensPush` / `lensRows`), at the FINAL radius — the pop only scales it, or the lines re-wrap and touch during the pop. |
| The turn's flash looks like a dim | A full-frame translucent overlay greys the ink. Light the turn additively ('lighter') around the source, under the ink, and keep the room warmer afterwards. |
| The proscenium frame slides during a camera push | `SH.frame` must draw under the identity transform; a punch-in whose fixed point lies below the frame bottom shows past the canvas (white strip) — keep the fixed point inside the frame. |
| cues_check fails by 90–210 ms although the picture is on the beat | The detector catches the FIRST change in the window: a coin's flight, a hop, a rise toward the event, or a hard cut inside its baseline window. Make the sync region cover only the EVENT (the coin's resting band, the bubble), let the object hold still before it vanishes, and cap the baseline (a cut is not boil). |
| The action reads as the app doing it ("the app removed the charge") | A bare rod or a disembodied effect after the phone shot gets credited to the app. Put the family's hand on the rod — the app only warns. |
| A shared set or cast value in the storyboard is physically impossible (arms crossing, figures overlapping) | The storyboard was written from numbers, not from the placed figures. Before briefing scene agents, place every figure of the shared geometry once in a test frame and look. |

## Cut paper (from `tarcza-papier`)

| Symptom | Cause and fix |
|---|---|
| Storyboard positions collide (a headline over the window, a phone floating in the air, an arrow missing its target) | Numbers typed into a storyboard are not placed figures. Put every shared position in ONE file (`src/geometry.js`), render one key frame per shot from it (`tools/geometry.cjs`) and LOOK before the scene brief; scenes read GEO, never retype numbers. It caught three collisions before any scene agent started. |
| A product moves "by itself" (packs fly into the basket) | Reads as the app acting — the app only suggests. Put a hand at the object on its cue (a `reach` pose; the object leaves FROM the hand). |
| A metaphor over-claims ("the shield stops the price arrow" = "the app stops inflation") | Keep the metaphor true to the feature: the shield guards the family's STOCK while the arrow keeps climbing; the price rises again and they are covered. |
| A visible sum that a viewer can check does not add up (+1,50 × 4 ≠ ~12 zł) — and then "fixed" to a sum the APP does not compute (gap × qty, while Inflation Shield halves the end-gap) | On-screen arithmetic must follow the feature's own formula, read from the code/wiki, not the obvious one: here gap × qty / 2 ≈ the estimate (a sharp viewer's gap × qty then over-reads, never under-reads, the claim). Test it in `truth-test.cjs`; the final reviewer caught the first version. |
| Text on a big standing page is legible at 1080 but not in the feed (~25 %) | Size it for the feed: a page scaled from the phone screen (1.4×) put the push body at ~5 px in the feed. Give the page an absolute width so the body is ≥ ~38 px at 1080 and pin it with `tools/feed-check.cjs` (reads the scene's `pushRect(T)`). |
| The amount wraps alone onto the next line („~12,00 / zł”) | Format money like the app does: a no-break space between amount and currency (Intl uses U+00A0); test the format. |
| A lens line falls outside the circle at a different radius | Lay lens text out circle-aware (each line wraps to the chord at its height), shrink when it cannot fit, never split the last short line (`nowrap`), test at every radius the storyboard uses. |
| A pop-up/fold shows sheared text or too few in-betweens | Draw text only at fold ≥ 0.8; check the easing gives ≥ 5 visible mid-fold drawings (a pure ease-out overshoots to ~1 in 4). |
| A continuing cut jumps (the same kitchen, different paper edges) | Two shot files drew the same figures with different seeds / lean. Share seeds across a continuing cut and test the last/first drawings with `tools/cut-check.cjs`. |
| A per-letter jiggle done by overriding `ctx.translate` | Fragile monkey-patching of the canvas API; add the option to the engine (`PA.letters({ jitter })`). |
| An action that is only implied ("he reads the paper": a newspaper standing on the table edge in front of a man with no hands) | The user could not tell what he was doing. An action needs its body: a pose that does it (`CAST michal('read')`: both hands up at the shoulders) and the prop IN the hands, with the hands drawn again over the prop so they grip it; the face peeks over. Pinned in `cast-sheet.cjs` (the paper sits at the reading hands). |
| A member of the agreed cast is simply missing (the son never appeared) | The cast list lives in the series spec, but scenes are briefed shot by shot and nobody checked the sum. Check the cast per shot in the storyboard, and pin it (`cast-sheet.cjs`: every home shot's GEO has `syn`). |
| A comment inserted mid-line (`a: 1, // note b: 2,`) silently drops the rest of the object | Happened three times in this film via sed/patch scripts; the key-parity check in `truth-test.cjs` and a page error caught them. Put comments on their own line. |

## Woodcut (from `kronika-daniny`)

| Symptom | Cause and fix |
|---|---|
| A gate shot reads as one black tangle (portcullis, a hooded figure and the dog merge; the lever invisible) | Woodcut black masses have no tonal separation. Keep a mid-tone (hatched) passage behind a grille, thin bars with WIDE ivory gaps, the figure behind it hatched rather than solid, a plaque in a bar gap, and the actor's mechanism big and in front (a lever post gripped and pulled). Guard it: no bar pixels over the plaque text at hold frames (`sets-test.cjs`). The director's review caught it after delivery. |
| A push-in crops the family at the frame edge | Check every cast member's bbox inside x 60–1020 at every push-in frame (`sets-test.cjs` guard); drop the push-in when the subject is the whole family. |
| Seek is not deterministic with sprite caches | A cache key built from raw float geometry flips an edge pixel between forward and backward seeks. Normalise geometry to the bbox (1/256 px) before hashing; key plaques by their exact text + size. |
| Chain clinks before a slam steal the slam's onset in the sync check | End the preparatory SFX before the event's sync region, or exclude it from the region. |
| The push amount reads „43,00 PLN” in the film but the phone shows „43.00 PLN” | The server cron fills `{amount}` with `Number(amount).toFixed(2)` — a dot, not the locale comma. Read the FILLER, not just the template; the truth test pins it. The in-app screen uses `formatCurrency` (pl-PL comma; EUR as de-DE „47,47 €”). |

## Clay (from `ulepione-z-paragonu`)

| Symptom | Cause and fix |
|---|---|
| A clay frame costs seconds (blur filters per piece: core shadow, contact shadow, specular) | Never blur per frame. Bake each figure pose / prop / set piece once into an offscreen sprite keyed by pose + seed + scale and blit it; animate by transforming sprites; draw text (receipt, screen, lens) directly so it stays crisp. A busy frame went to ~1.5 ms. |
| A sprite cached under a rounded radius but drawn with the exact one breaks seek determinism | Key AND build the sprite on the same rounded value (`CL.roll`); `seek-check.cjs` caught it. |
| Home shots waste the top half of the frame (wall, window) and the family, bowls and flying balls are tiny in the feed | Push the camera in (~1.25×, capped by the width that keeps every cast member in frame) per shot, framed on the subject; captions, bubbles and lenses stay in screen space; the same camera across a continuing cut (cut-check 0 %). Re-place the set in world px to fit the push-in. The director's review caught it after delivery. |
| A HyperFrames render comes out ~6 dB quieter than the score (master −22.3 LUFS from a −16.1 WAV); render.log says "Audio lowered by 6.2 dB to stay under −1 dBTP" although the WAV's true peak is −1.9 | A near-full-scale onset in the first ~25 ms sits in the AAC encoder's priming window; HyperFrames' pad/trim pass re-encodes to AAC, measures +4.7 dBTP there, and lowers the WHOLE track. Make the first ~70 ms of the score soft (×0.45 to 25 ms, back to 1 by 70 ms), then check render.log for "Audio lowered". |
| A "the app saved it" beat shows a word before the tap | Nothing may say saved before the user's tap: a wordless tick appears only after „Zapisz wydatek”, and the truth test checks the cue order. |

## Silent film (from `kto-komu-ile`)

| Symptom | Cause and fix |
|---|---|
| The "hand-tinted" colour pass looked like the original colours, only paler | Desaturating + posterising the chroma keeps every hue the drawing had. Stencil colour is a few DYES: snap each pixel's (soft, low-res, off-register) wash hue to the nearest of ~8 period dyes at 2–3 strengths (`SI.DYES`), keep greys bare, give skin a flesh dye. |
| Off-register colour turned into a garish rainbow halo round every white | A 7 px offset on a 1/8-res wash plus full-strength dyes. Keep the misregistration at 2–4 px, the wash at ~1/6 res, the dye at ≤ 0.85, and a saturation floor (< 0.22 = no dye). |
| Intertitle letters came out with random gaps („Bartek iO la”) | The card drew per character but inherited `textAlign = 'center'` (and letterSpacing) from an earlier draw call. Set `textAlign = 'left'` and `letterSpacing = '0px'` explicitly in every per-character text routine. |
| Sleeve garters rendered as round balls at the elbow | A short tube segment through `tubeFrom` gets round end caps wider than the arm. Draw a band as a quad between the sleeve's two edges. |
| A sitting dog's hind legs stuck out like sticks | Rotating the standing barrel + legs does not make a sit. Author `sit` as its own silhouette: upright torso on a haunch, hind paw tucked forward, front legs straight, short neck. |
| Friends' phones vanished behind the hero's QR phone | Draw order: the figure drawn LAST covers everyone's props. Draw the hero first and the people leaning in after, with their phones on their own side. |
| Bulb glow smeared into a white fog band across the sky | 'lighter' radial glows at 0.55 alpha on bulbs 70 px apart overlap into a solid band, and the sepia LUT lifts it further. Glow alpha ≤ 0.4 with a fast falloff. |
| A python patch silently changed a CRLF file to mixed endings | `open()` in text mode translates CRLF on read; writing with `newline=''` then keeps LF for old lines and CRLF for new. Read/write bytes, or normalise the whole file after patching (`file` to check). |
| The bash heredoc with JS inside failed again | Already in PITFALLS (Windows and files) — it happened again here; write the snippet to a scratch file with the editor tool and insert it with a short script. |
| A film burn left dark smudges on the faces round the hole | Blisters scattered out to 1.6× the burn radius landed on mouths and eyes. Keep blisters in a tight ring at the rim (1.08–1.3 R, small) and the char halo ≤ 1.45 R. |
| A look-test sheet came out showing only one panel | Parallel agents ran the same sheet tool with a panel filter and overwrote the shared `.tmp/<style>-sheet.png`. Read the per-panel PNGs, or write filtered runs to their own sheet name. |
| The render's sync check failed by 165–250 ms on the turn, the colour reel and a screen flip, although the shots looked right in snapshots | The cue drawing carried no visible change: a FROZEN jam frame with a burn at p 0.24, a leader numeral change under a music hit meant for the picture, a quiet hero-label swap. The event the sound marks must be a big change ON its drawing: a one-drawing lamp flare + the burn already at p 0.45, the picture opening on the hit (a real Academy leader beeps on "2" and cuts to picture — no "1"), a shine pulse on the card that flips. |
| A flat colour poster run through the stencil grade came out muddy (dye blotches, lifted blacks, halos round every letter) | The 1/6-res off-register wash is built for drawn scenes, not flat type. Draw the end card in `post`, after the grade, in hand-picked period colours; leave only the raw icon box ungraded, on a mount 6 px larger than the box so the gate weave never pulls background into it. |
| A round lens showed a lighter square box round it | An `unlit` rect stops vignette/flicker at its straight edge. Draw round lenses in `post` after the grade (offset by the weave), or approximate the circle with many thin unlit bands. |
| An empty intertitle plate appeared before its cue; a plate typed to the last drawing never showed complete | `SI.card` draws its black plate even at p 0, and a type-on running to the cut ends on the drawing before it. Gate the call on the cue (`info.on(cue − 0.06)`), and finish typing ≥ 2 drawings before the cut. |
| A patch script turned a 40 KB scene into 4.9 MB | `s.index('})();')` matched an earlier IIFE, the slice was empty, and `str.replace('', new)` inserted the text between every character. Anchor on `rindex`/a unique marker and assert the slice is non-empty before replacing. |
| The EN copy project still rendered Polish in `tools/shot.cjs` sheets | The standalone harness has no HyperFrames runtime, so the `lang` composition variable is never read. Set the default in `strings.js` (`lang: 'en'`) as well as in `index.html`. |
| The app screen in the film painted the owed amount in brand orange; the real app shows it green | The engine author guessed the colour. Read the real component (`GroupBalanceHero.tsx`: owed → `success`, owes → `danger`, settled → only a grey label) before drawing any app state; brand orange only where the app uses it. |

## VHS teleshopping (from `super-okazja`)

| Symptom | Cause and fix |
|---|---|
| The grade cost 300 ms on the rewind, 130–280 ms elsewhere | ~14 full-frame passes (a separate soft-luma pass, two chroma ghosts, an oversized grain fill, scanlines and vignette apart, and, likely, a CPU-backed (willReadFrequently) chroma canvas that made the downscale read the whole GPU frame back). Merge: draw the geometry bands FROM the squeezed soft copy, pre-ghost the tiny chroma canvas on itself, bake scanlines × vignette into one multiply, one dark noise texture `'screen'`ed (lift + grain + chroma noise), bloom only over the red bbox, keep the readback canvas tiny and GPU-side. ~5 passes. |
| Timings jumped 70 → 300 ms between identical runs | Other processes (playwright, dev servers) contending for the GPU/CPU; even the ungraded panel went 3 → 120 ms. Measure with a GPU sync (`V.sync`) and take the MIN of many drawings, not one cached frame. |
| The Host's face blew out to white under the studio lights | Additive light cones at 0.22 over pale anime skin. Cones ≤ 0.1 alpha. |
| The Host's hair read as a loaf / a hat with a yellow band; the mullet read as long hair down the cheeks | A symmetric dome with the frosted tips as one band; a mullet wider than the jaw. Build the quiff from a back volume + an asymmetric front wave with a forelock curl, frost as a ragged band clipped INSIDE each lock; keep the mullet narrower than the jaw (only the nape flip shows). |
| Kasia's open coat showed a bare-skin stripe to the waist | A cream sweater between the coat panels reads as skin. Give the knit a clear colour (dusty blue) and rib lines. |
| Receipt prices overprinted the long product name (`14Rg99`) | 380 px paper for `Kawa ziarnista 1 kg` + `47,99 A` at 26 px Consolas. Widen to 440 (measure the longest line). |
| A phone held out to the side floated with a single dangling finger | The figure's hold puts the wrist at the phone's lower corner (1.04 w below centre); beyond the arm's reach the IK clamps and the hand hides behind the phone, leaving only the thumb. Hold the phone in front of the torso; give hold poses a longer forearm (`L1 300, L2 330`). |
| The payoff lens lines crossed Kasia's face | Corner-to-corner lines from a phone beside the face. Put the panel on the far side of the phone from the face, or join to the near edge (`join: 'near'`). |
| The mic did not reach the mouth in `shout` | The far wrist at local y 400 is chest height; the mic grille sits ~146 units up the fist's axis. Wrist ~[-176, 300], handAng 0.36 puts the grille at the mouth corner. |
| Props in a fist (mic, basket handle) | The figure bakes the hand into its sprite. Recompute the hand from the pose (`CAST.heldProp`), draw the prop, then re-draw the same hand (`CAST.hand` with angle π − a and the mirror toggled for facing −1) over it. |
| The app's scan screen was going to show brand brackets and app strings | The app opens the SYSTEM camera (ImagePicker); the brackets were an earlier film's invention. Draw a generic camera; the app's own UI starts at the processing state. |
| Kasia's elbows "moved in a weird way" (user): flat across the chest at shoulder height while carrying, pointing INTO the torso on a hanging arm, folded over the chest with a remote | The IK bend sign is relative to the shoulder→wrist direction, so a per-pose `bend: 1` puts the elbow below for a wrist out to the side but ABOVE / inside for a wrist across the body. `src/cast.js` `armIK` chooses the elbow side from the BODY by the wrist's direction, changes side only through a ±10° crossover band (continuous), and soft-clamps the reach (tanh past 92 % of L1+L2). Never fix an elbow with a per-pose sign. |
| The sync check failed by 166 ms on the REWIND although the picture tore on the cue drawing | The `flash` sync region measures whole-frame BRIGHTNESS; a rewind tear changes structure, not mean luminance. Give the cue drawing a brightness event too (a one-drawing white head-switch flash, a 0.55). |
| The English version printed „PLN 8.00” | The app's `formatCurrency` formats PLN with pl-PL + „zł” in EVERY UI language. Copy the formatter, not the language: „8,00 zł” in EN too. |
| A hanging „%” sale sign in the aisle next to the app's „costs more than usual” | Reads as „the promotion was not applied”, which the price-check copy rule forbids. No sale signs anywhere near the product the card talks about; the TV shop's shouting is the fictional channel's, never the shelf's. |
| An English caption ran edge to edge (outside x 60–1020) | Teletext Consolas is wide; a 30-character line overflows. Count characters per line for the EN table too, and re-snap the EN copy before rendering. |
| The counter jumped at a cut | One tape = one counter: write the formula once in the brief (forward from START, backwards at 40× during REW, forward again from where REW stopped) and have every scene compute it, not copy a value. |
| An old snapshot looked like an unfixed drawing | `t1.167.png` from an earlier grid survived next to the new `t1.166.png`. Delete `.snaps/NN-*` before re-snapping a fix. |

## Felt (from `prognoza`)

| Symptom | Cause and fix |
|---|---|
| A key change (a sign flips, a chip appears) showed one drawing BEFORE its sound | Scenes wrote `on(cue - 0.06)` to "land early". `info.on(g)` is already `T >= snap(g) - 1/24`, so the cue drawing is the first one that is on; subtracting more moves the change to the previous drawing (83 ms early on twos). A DISCRETE switch uses `on(cue)` exactly; only a continuous ramp (`prog`, the pencil rule above) starts ~0.08 s before. Write it in the scene brief before the agents start: two of nine got it wrong. |
| Polish words in the caption plates came out in a fallback face with wrong widths | Cooper Black (`F.FONT.cut`) has no ąćęłńśźż. `F.plText` sets the BASE letter in Cooper Black and adds the mark: the acute and the dot clipped from Cooper's own é/É and i, the ogonek and the ł bar drawn; `F.measure` measures the base letters. Every text path (`F.text` stroke and fill, `o.stroke`, both `F.embroider` fills) must go through it. Snap one word with each mark (ś ł Ę ą ż) before rendering. Check any display font for the Polish set before choosing it. |
| A caption wider than the safe zone (x 60–1020) | `Uwaga! Nadciąga front rachunków.` in two 70 px lines. Re-split by meaning and measure both tables, PL and EN. |
| The poster's pill sync failed by 167 ms although the pill appeared on the cue | The `flash` region measures the first brightness change in a window BEFORE the cue; the board was still dropping into the region two drawings earlier. Nothing may move inside an event region during the two drawings before its cue: settle the board at 26.75 for a 27.0 pill. |
| Shot 05 started from a different board than shot 04 ended on | The flip agent drew its own start state. The director forwards the exact end-state calls (board, flip point, cast poses) from the finished shot to the next agent, and the next shot interpolates from them (`F.MAP` → `F.BOARD` during the flip). |
| The fronts on the map suggested a per-day forecast ("Friday 40 zł") | Safe-to-Spend is ONE number for TODAY. The fronts are the app's already-subtracted breakdown rows (subscriptions, recurring, goals); the flipped board shows the real rows (2 400 − 210 − 840 − 342 = 1 008, / 12 = 84). No amounts on future days anywhere in the film. |
| The EN copy project's `node_modules` became a 1 GB copy | Git Bash `ln -s` copies on Windows. Make a junction from PowerShell: `New-Item -ItemType Junction -Path node_modules -Target D:\Work\tools\films\paragon-anime\node_modules`; before removing a wrong one, check `(Get-Item node_modules).LinkType` so you never `rmdir` the real tree. |
| The EN copy carried `.snaps`, `exports`, `.tmp` from the PL project | The exclusion list matched `ls` output with type suffixes (`exports/`). Copy with explicit excludes (`robocopy … /XD .snaps exports .tmp node_modules`) and check the copy's size. |
| A 35 MB social cut could not be sent for review | The chat upload limit is 30 MB. Send the 720p phone cut for review; the social cut is only for publishing. |

## 1950s home of tomorrow (from `dom-przyszlosci`)

| Symptom | Cause and fix |
|---|---|
| The cover (frame 0) rendered its title in a fallback serif in the runtime, correct on every later frame | `FILM.mount` rendered t=0 before the bundled faces loaded and the per-drawing memo kept that frame. `film.js` now `document.fonts.load()`s every face with the Polish set at mount (so `fonts.ready` waits) and clears the memo when they arrive. Check frame 0 through `npx hyperframes snapshot --at 0`, not only `shot.cjs`. |
| Headless Chrome drew a Windows display face (Gill Sans Ultra Bold) as a fallback | It does not resolve installed Monotype faces by family name. Bundle the TTF (fsType 8 = editable embedding is allowed) with `@font-face`; one file needed its cmap language ids rewritten with fontTools before Chrome's OTS accepted it. Prove the Polish set: the same letters measured in "face, serif" and "face, monospace" must be equal. |
| The turn's fade 1 → 0 hardly read | The first "aged print" was a gentle tint. Make the before-state clearly aged (cyan fade + warm/magenta cast, lower saturation and contrast, grain, dust, a scratch, a dark gate border) — the turn is the difference. Gate weave folded into the camera matrix as whole pixels (a copy-based weave cost ~70 ms). |
| The storyboard's push text produced NO merchant in the app | „Płatność kartą 47,99 PLN · SKLEP OSIEDLOWY” — the parser needs a connector („w”, „at”). Bundle the app's real parser (esbuild) and run the film's push text through it; the app also writes the description as `${merchant} (auto-captured)` in English in every language, so the row truncates to „Sklep Osiedlowy (aut…” — show it as the app does. |
| The app was going to show a "saved" toast after capture | The toast handler in `captureService.ts` is never registered. Read the UI path before drawing feedback: the row simply appears in the list. |
| A dimming cue ("lights out") failed sync by 83 ms | `cues_check.py` measured only brightness INCREASES for `flash` cues and found the recovery. It now takes `abs(diff)`. |
| The poster pill failed sync by 209 ms although nothing moved before 27.0 | The baseline subtraction took the hard cut at 26.5 (one value) as the boil baseline and made the whole window negative, so `argmax` returned the window's first frame. A baseline now needs ≥ 3 changed drawings. When a check disagrees with the frames, probe the region frame by frame before moving the animation. |
| A robot with `facing: -1` showed its nameplate mirrored | The flip mirrors the baked sprite including its text. Keep text-bearing characters at facing +1 (or bake text unflipped). |
| `R.rowLens` cut off the amount line | Below r ≈ 340 the last line leaves the glass. Budget the lens and the plate under/over it together before placing either. |

## Real 3D / Three.js (from `gdansk-w-kuli`)

| Symptom | Cause and fix |
|---|---|
| A brass/wood "material" look drawn in 2D canvas (baked volume sprites) was rejected as cheap and the idea as boring | Fake material in flat canvas reads as clip-art next to real 3D. For a material look use Three.js (`D:\Work\tools\films\gdansk-w-kuli\` is the reference: `src/world.js` scene, `src/film.js` compositor, `src/overlay.js` 2D layer). Check the mechanic against past films first: balls-into-bowls had already been the clay film. |
| Whole frames went black at a few exact camera angles, reproducibly, and only with bloom on | A grazing GGX highlight on the glass produced a NaN pixel; `UnrealBloomPass` blurs it over the whole frame. A `ShaderPass` right after `RenderPass` replaces NaN/Inf with black and clamps to 64. After render, scan the master: `signalstats` YAVG over all frames, none dark. |
| `node tools/snap.cjs` timed out waiting for the film while a plain 8 s sleep found it loaded | `page.waitForFunction` returning a GSAP timeline object (not a boolean) never resolved in puppeteer-core 25. Poll `page.evaluate(() => !!window.FILM_READY)` instead. |
| The first snapped frame showed the cover instead of the requested time | The page's own initial `render(0)` ran after an `await img.decode()` and overwrote the snap. Set `FILM_READY` only after that first render and wait for it. |
| WebGL in headless Chrome | Works with real GPU (ANGLE D3D11, Iris Xe), ~10–15 ms/frame at 1080×1920; HyperFrames render 30 s in ~3.5 min. `preserveDrawingBuffer: true` so the GL canvas can be `drawImage`d into the 2D compositor canvas. Module scripts + an importmap to `./node_modules/three/...` load under file:// with `--allow-file-access-from-files`. |
| A popup "pop" failed sync by 40 ms | It scaled from 0 at the cue, so the first visible change was a frame late and too small for a full-frame region. Make it visible on the cue frame (start the ramp one frame early) and give the sync region the popup's own box. |
| Frosted/clear glass on a dark studio read as flat plastic, however the env and the mirror floor were tuned | Transmission shows what is BEHIND the glass; on black there is nothing to show. A bright warm-white cyclorama + matte floor makes coloured acrylic glow (`zoom-paragon/src/studio.js`); exposure ~0.55 there. |
| A "continuous dive" across ×1000 of scale lurched (fast at the start, crawling at the end) | Interpolate the camera's look point linearly but its distance in LOG space (`film.js` `camAt`), with keyframes as look + offset; near plane = 2 % of the distance. |
| The macro landed on blank paper | The camera aimed at the middle of the receipt line — the gap between the name and the price. Aim at the glyphs (`line` anchors: the name, the price). A super-resolution patch over one line (a 4096-px dot-matrix texture, faded in only for the last 2 s) gives real thermal-print dots without a huge base texture. |
| A phone viewer "zoomed" at 2.5× showed half-cut prices | The app clamps a zoomed photo to the screen edges (`receiptZoom.ts`); the film's viewer must clamp too, or zoom around the column you want to show. |
| A neon 3D "city" of 365 day-columns on a month grid was called cheap and hard to read | A grid of bars reads as an Excel chart however it glows. The year as a DIAL (365 thin rounded glass rays on a ring, one brand gradient from January violet to December orange, the stat in the ring's centre) reads instantly; depth of field (`BokehPass`, focus = camera distance) and a real planar reflection (`Reflector` at half resolution under a semi-transparent dark floor) sell it (`twoj-rok/src/city.js`). Show a look test WITH mock captions — bare 3D frames were not understood. |
| A card value contradicted the picture (July out-tallied the "biggest month" December) | Compute every figure the 3D shows (total, best month, category %) FROM the same data the scene draws, in film.js; keep only figures the scene does not show as fixed strings. |
| A liquid inside a glass vessel was invisible (only the empty glass rendered) | Three's transmission pass draws only OPAQUE objects into the transmission buffer, and a transparent object behind a transmissive one fails the depth test. The liquid is opaque (glossy, emissive tint); a see-through effect inside the glass (the ghost level) is `depthTest: false` with a high `renderOrder` (`prognoza-3d/src/vessel.js`). |
| A notification banner failed sync by 164 ms although it started on the cue | It slid in from off-screen, so nothing visible changed in its region for 4 frames. A UI event that must land with its sound pops in already ~60 % visible on the cue frame, then eases the rest. |
| A data figure in the Story/copy did not appear in the film (the day-20 projection was only on screen for half a second before the next drop changed it) | Quote the figure the viewer actually reads on screen (look at the frame the copy cites), not the one from the data table. |
| A split-flap clatter's sound and its picture could disagree (from `kurs-na-tablicy`) | Compute EVERY flap step once, in `tools/gen-cues.py` (`CUES.flaps` per cell + `CUES.flapClicks`); `world.js` poses the flaps from it and `synth.py` puts a click on every landing. Two implementations of the same stagger drift apart. |
| The gag clatter measured 207 ms late in `cues_check` although the flaps started on the cue | A staggered clatter's first flips are a few small cells, so the region's change only crosses half its peak ~5 frames later. Give the cue frame its own big visible event (the relay kicks the board lamp: `hallLamp` 2.1 → 1 over 0.4 s) — the sync passed at 0 ms. |
| A peg-doll beard modelled as a sphere shell read as a black face mask | The shell covered the mouth. Paint the beard into the face texture as a U from temple to temple with the mouth left open; keep only a thin chin shell for volume. |
| The dog "sitting up" sank its rear into the floor | `rotation.z` turned the body about its centre. Rotate about the haunch: `position = pivot − R·pivot` every frame. |
| The app form on a 700-px phone was unreadable at feed size and the lower half of the screen was empty | A form scene needs the phone ~1000 px wide with its top at y ≈ 140 (bottom off-frame); text then lands at 36–46 px and the button stays above y 1536. |
| Lowering the camera's look point to "move the board down" moved it UP | The look point is where the frame centre goes: raise `ty` to push content DOWN the frame. Snap after every framing change. |

## Time-stop anime (from `monolog-przy-kasie`)

| Symptom | Cause and fix |
|---|---|
| The user rejected the man's hands three times (sausage fingers on the phone edge, a lumpy fist, a mannequin arm) | Comparing against an older approved film proved nothing — it had the same defect. Hands are their own look-test item: the phone grip as ONE hand (palm behind the phone joined to the wrist, thumb on the near edge, short tapered fingertips round the far edge, `CAST.phoneGrip` back/front passes), the fist with the thumb folded ACROSS the fingers, sleeves with flat cuff ends. Show 2× hand close-ups, not only the full frame. |
| A whole shot rendered black in HyperFrames while `shot.cjs` sheets looked fine | A scripted one-line edit put a `//` comment in the middle of a `const A = …, B = …, C = …;` line and commented out B and C; the page threw on every frame of that shot and film.js painted paper. After ANY scripted edit run `node --check` AND one runtime probe (`FILM.render(T)` inside the page with a try/catch), and extract a frame strip from the final MP4 before trusting the sync report. |
| The sync check reported the card pop 210 ms early although the per-frame table showed the change exactly on the cue frame | `cues_check.py` subtracted a "boil baseline" taken as the median of the non-zero changes before the window; a frozen shot has no boil, so the baseline was the previous cut / key taps and swallowed the event. Baseline = 75th percentile of the pre-window (fixed in `monolog-przy-kasie/tools/cues_check.py`). Also start any camera push AFTER the sync window, or the push becomes the window's biggest change. |
| A typed caption over a pushed-in phone screen read as a mess (the orange user bubble showed through) | A caption over busy UI needs an opaque scrim band (0.96) under it, faded only at its lower edge. |
| An unfreeze at a cut from an un-graded shot was invisible | Reveal colour with a ring: `keepPaths` circle (true colours inside) with the duotone outside for two drawings, its radius shared with the drawn `FZ.ring`. |
| STOP lettering read as "S TOP" | `A.sfx` jitters every letter's size and baseline; impact WORDS that must read at a glance are drawn as one string (`FZ.stopText`). |
| Rendering failed: "Low disk space" (0.7 GB free on D:) | Render to the scratchpad on C: (`npx hyperframes render . -o <C:path>`), copy the MP4 into `exports/`, then `node tools/deliver.cjs --skip-render`. Old films' `.snaps/` are disposable. |

## Fake anime opening (from `opening`)

| Symptom | Cause and fix |
|---|---|
| Two cues measured 40 ms early in the delivered video (the turn drop, the eyecatch sting) | A riser / reverse cymbal / snare build swelling INTO the cue starts the attack walk-back early. Cut every swell 60–80 ms before a sync cue and duck the mix −18 dB over that window; the dip before the drop is acceptable. |
| A "frame tilts in" on a card shot broke the sync rule | The cut sat 3 drawings before the name slam, so any motion after the cut lands in the slam's sync window. Put the transition motion in the PREVIOUS shot's tail (a wipe across the cut), not on drawing 1. |
| `shot.cjs` reported 2 ms for a card that really cost ~140 ms | It measures CPU only; the GPU work shows up only when something forces a flush (a second card, a clip, `getImageData`). Profile with a flush; never `drawImage` a whole card through a scratch canvas. |
| HyperFrames `snapshot --at` showed the drawing BEFORE a cue | It samples at 30 fps; cue times between two 30 fps frames land on the previous drawing. Judge cue frames with `shot.cjs` or the final MP4, not with snapshot. |
| An image still (a frame of another film) could render blank | Load it as an `<img data-anime-image>` in index.html and make the scene's `top()` return false until it is decoded, so the runtime retries instead of keeping a blank frame. |
| The Story said "Ep. 1 already on the profile" while the opening was scheduled first | Check the publishing order before any cross-promo line; "coming soon" until the episode is out. |

## Crayon (from `ile-kosztuje`)

| Symptom | Cause and fix |
|---|---|
| The wax looked lighter and streakier than the approved look test | The look test composited at 1× and the anti-aliasing spread fed the tooth threshold; at 2× the same marks lose it. Widen the marks at bake (`CR.LW_K = 1.35`) and compare a panel against the look test before anything else. |
| 70–490 ms a frame although every stroke was cached | Every frame resampled the 8-MP paper and dozens of 2× element sprites, plus `ctx.filter = blur()` shadows (10–40 ms each) and `shadowBlur` cards. Bake finished elements + table + sheet into one PLATE per shot view at screen resolution (rebuilt only when its key changes), pre-blur every shadow silhouette once, and put a resting phone into the plate. Shot 1: 54 → 10 ms. |
| A cross / strike that should land on its beat was missing on the cue drawing | An instantaneous element (start == end) computed progress (T − d0)/ε = 0 at the snapped cue time. Instant elements use the `info.on` rule: on from `snap(cue) − 1/24`. |
| The bill's words ran under the phone and „100 ZŁ" was clipped (director's review) | Text placed by eye beside a phone placed elsewhere. A geometry check measures every element's bbox against the phone body and the shot's safe area (`tools/geometry-check.cjs`); wrap to more lines rather than shrink below feed size. |
| Moving the camera's look-at point right moved the content LEFT off the safe area | Same trap as the 3D look point: `toScreen = 540 + (x − fx)·s`. Shift fx the other way, then re-run the geometry check. |
| Mom's hand laying the phone showed only fingertips | The phone itself filled the bottom of the frame, so a hand behind it was off-frame. Rest the palm ON the dark phone (skin on black reads), fingers up-left, sleeve leaving at the lower right. |
| The writing hand's thumb read as a detached stick | Its base sat outside the back-of-hand silhouette. Draw the hand as ONE silhouette (all parts filled over a darker stroke of all parts) with a thumb pad (thenar) that the thumb grows from; blend finger bases with a soft skin spot. |
| The strike's sync check read 84 ms early | The writing hand was still arriving inside the sync region two drawings before the cue. Arrive 0.25 s early and HOLD still before an instantaneous stroke — on the entry arc too, not only between elements. |
| The floating crayon changed colour in mid-air (user) | On a pen lift between strokes of different colours, fade the crayon out while it rises and bring it back already in the new colour; fade it in/out over the first/last 0.1 s of each element. |
| The HAU! bubble's honey-yellow picked the BRAND orange crayon before the turn | Nearest-colour crayon lookup. Give every colour the son uses its own named crayon (MIODOWA, GRAFITOWA…) so the brand crayon can only appear after the turn. |
| Two onsets measured 26–40 ms early | A soft cue 125 ms after a cross's snare is masked by the snare's tail. Put a crisp tick (wood + bell partial) on the cue's attack. |
| `node_modules` junction target vanished (`paragon-anime/node_modules` no longer exists) | Point the junction at any surviving real tree with hyperframes 0.8.111 + puppeteer-core 25.12.0 (`kto-komu-po-wakacjach/node_modules`) and check `(Get-Item node_modules).LinkType` first. |
| Mom's correction „1" landed across the word above it and read as a stray mark; „BYCIE" read „BYCE", the G read „O" (director's review of the delivered cut) | A correction written "above" a number has no free line in a tight bill; a lone crayon stem vanishes at feed size; a G arc closing to 65° reads as O. Put the correction in its OWN free space on the same line („1 ~~100~~ ZŁ"), big; give I serifs + a triple stem, G a wide mouth and a full-width crossbar; check the bill crop of the DELIVERED cut at feed size. |

## Thermal print (from `za-dlugi`)

| Symptom | Cause and fix |
|---|---|
| The world set drew a second Kasia and Yoka behind a close-up | A world helper that draws default figures. Make figures opt-in (`st.kasia` / `st.yoka` undefined = nobody). |
| The tapping finger vanished under the crisp app screen | The real screen is composited over the printed picture. Cut the printed hand out of the overlay (`TC.handPath` + `clip('evenodd')`). |
| A lens showed an offset / clipped picture | The roll renderer resets the transform. A lens draws the roll through its own view with a screen centre (`view.cx/cy`) and receives the pop scale as `inside(ctx, k)`. |
| A crisp phone screen floated in before its picture printed, and the previous one vanished during a feed | Crisp overlays do not ride the roll by themselves: clip a new screen to the print head (`y < headY`) and keep drawing the previous shot's screen at its strip position while the roll feeds. |
| Cues on quarter beats measured 40-80 ms off | At 120 bpm on twos only 8ths (3 drawings) sit on the drawing grid. Author every cue on 8ths. |
| The sync check read a lens pop / the poster 80–210 ms early although nothing moved for frames before the cue | `cues_check.py` subtracted a "boil baseline" from an earlier feed / print; a style that never boils has none. A region perfectly still for the 4 frames before the CUE now gets base 0. And end every print ≥ 0.25 s before its first cue; run the last feed in the previous shot's tail. |
| The cast-sheet tool crashed with "Target closed" | ~20 full PNGs passed back into the page. Assemble contact sheets in Python (`tools/contact.py`, Pillow). |
| Small receipt type (≤ 30 strip px at dot pitch 3) printed glitchy letters | Thresholded type below ~10 cells cap loses strokes. Must-read receipt type ≥ 30 px, or magnified. |
| The yard sky behind a tiny hero was empty; the first fill (a skyline block) swallowed him | Fill skies with outlined clouds, a moon and falling snow, and keep the air around a small figure clear of mid tones. |

## Real 3D toy + one-line drawing (from `znikopis`)

| Symptom | Cause and fix |
|---|---|
| Every chat pop / card / result read exactly ONE frame early (−42 ms) in the sync check | The "on twos" rule `on(cue) = T >= snap(cue) − 1/24` was copied into a film rendered at 24 fps (no twos): it switches on the frame BEFORE the cue. At 24 fps use half a frame of tolerance: `T >= cue − 1/48`. |
| The UI cues failed sync by 84–250 ms in the stub animatic although every pop started on its cue | The camera was still easing into the chat framing, so the camera move was the biggest change in each sync region. Keep the camera STILL for ≥ 0.2 s before every UI cue (author camera keys around the cues), and remove any idle "breathing" drift. |
| A tap (button press) measured 208–250 ms late | The next chat message landed 0.25 s after the tap and its list jump inside the 0.25 s window outweighed the press. Put a big change ON the tap frame (full press shade + ripple at 25 %) and keep the next UI change ≥ 0.3 s after the tap. |
| A grip/lift synced early: the hand's approach was inside the region | The hand arrives and HOLDS ≥ 0.35 s; the lift SNAPS to 70 % on the grip frame. |
| A hand made of small capsules read as a plastic peg floating beside the toy | Wrong scale: a real hand is ~75 % of a 24 cm toy's width. Build it at true scale (palm 0.4 tall, finger radius ~0.045 toy units), fingers curled over the front rim onto the bezel, a knit sleeve. Look at a full-res crop. |
| A single-line contour "hand grabs wrist" became an unreadable bundle of parallel lines | In one-stroke contour art two arms that meet read as a tangle. Stage contact so lines don't run parallel: the hand that was already on the shoulder pulls back, the stretched arm snaps back. |
| A retracted segment still drew a join line from its old end to the next segment | The "line never lifts" join must start from where the previous segment's VISIBLE part ends now (a retracted segment ends at its start). |
| The erased stretch's powder ghost still read "1800" on the poster | A ghost is a fresh trace: fade it from ~0.9 to ~0.3 in 2.6 s and to ~0.05 by ~9 s. |
| An inline `//` comment from a scripted edit swallowed the rest of the line (`p = blendPose(...)` vanished) — again | Already in Shadow/Cut paper rows: comments on their own line; `node --check` after every scripted edit. |
| A chat message slid in below the safe area for 3 frames (geometry-check FAIL) | A bottom-anchored chat list that animates its scroll briefly shows the new message below the bottom. Snap the list on the cue frame (as the app's auto-scroll does); the older messages leave off the top and are excluded from the safe-area check. |
| The powder-hiss texture was a broadband wall in the spectrogram | Low-pass the hiss and keep it ~−10 dB under the music; look at `showspectrumpic` of the master, not only the onset check. |

## X-ray lightbox (from `przeswietlenie`)

| Symptom | Cause and fix |
|---|---|
| A cold seek differed from a warm render by 5–17 levels on the X-ray hands (41–344 px), so seek-check failed 2/12 | Two causes, both needed. (1) Bakes reused one growing scratch canvas: a blurred sub-rect of a bigger canvas came out a few levels different depending on what was baked before — give every bake a scratch EXACTLY the target's size. (2) A fresh page draws its first big blended sprites through a different path than a warm one — `FILM.warm()` renders five hand-less frames at init. Pinning canvases to the CPU (`willReadFrequently`) did NOT help; probe by rendering the same T after different warm-ups and diffing pixels. |
| Phone screen canvases (10 MB each) piled up during a scroll, and a lens leader pointed at the wrong tile after a cache hit | One cached canvas per scroll drawing, and the layout side outputs (`_tiles`) were set only when a canvas was BUILT. Give screens their own LRU (8) and store the layout outputs WITH the cached canvas. |
| Empty lit glass blew out to white and dominated the cover | Tube bands at full strength over a bright diffuser. Tubes 0.36 × level over a 160/176/200 diffuser, and push the cover in so the film fills the frame. |
| The X-ray hand's fingers read as loose sticks; the thumb never met the index | Top-view flex was only foreshortening. Taper each phalanx, add knuckle bulges and a rounded fist pad over curled fingers, splay the curled ones, and SOLVE the thumb (search its spread/flex for contact with the index tip or the pen grip) instead of guessing angles. |
| The schnauzer's beard floated as a separate block below the muzzle | Fur tufts alone have no mass. Add one soft beard mass hanging from the muzzle and the jaw, start the tufts at the jaw line. |
| Orange appeared before the turn (planned for a tag stripe, an underline) | In a "cool before, warm after" film the brand colour is a cue. Michał's marker is WHITE, captions underline in chalk before the turn, tags (with the orange stripe) only after; truth-test checks the cue order. |
| The brief said „4 320,00 zł” but the app prints „4320,00 zł” | pl-PL Intl does not group 4-digit numbers (it does group 5+: „21 460,00 zł”). Format through the app's formatter and pin it in the truth test. |
| A loupe stayed up over content that scrolled under it | Close a loupe before the screen under it changes (the 360 loupe closes at 19.0, the scroll starts at 19.0). |
| A film sliding in reached the clip region in the same drawings as the clip snap's sound | Finish every slide a quarter-beat before its snap and hold, so the sync region is still for the two drawings before the cue. |
| The score passed the onset check but sat at −23 LUFS, then a hard tanh knee pushed the true peak to +3.4 dB | Lift the band against the effects, use a gentle soft limiter (knee 0.55 of the peak), and normalise the sample peak to −4.2 dBFS so the TRUE peak stays under −1 dBTP (HyperFrames otherwise lowers the whole track). |
| An Android heads-up in the film showed „AI Budżet” as its header; the real push shows „AI Budget Assistant” | The notification header is the Android app LABEL (`android/app/src/main/res/values/strings.xml` `app_name`, = app.json `name`), not the brand name used in captions and the poster. Read it from there and pin it in the truth test (caught after the PL delivery, both languages re-rendered). |
| A data string (expense descriptions, merchants, the list-row date locale) stayed Polish in the EN copy | Literals in the data module, not in `strings.js`. Store KEYS in the data (`desc: 'food'`) and translate at draw time (`STR 'data.desc'`), the Intl locale too (`app.intl` = getIntlLocale: pl-PL / en-US); keep money in the app's PLN format (pl-PL) in every language. |
| EN captions overflowed the safe width at the PL sizes („How much does a dog cost?” is ~1400 px at 88 px) | Caption size and baseline belong to the language: `STR 'layout.hook' / 'layout.mechanism' / 'layout.reminder'` = {size, y}, read by the scenes AND by `geometry-check.cjs`; the Story script auto-fits its headline to W − 100. |
| The published Reel's top caption was invisible in the Instagram feed („Ile kosztuje pies?” at y 60–200) | The feed shows a 9:16 Reel center-cropped to 4:5, cutting ~240 px off the top and bottom. Must-read lives in y 260–1536: wide shots at s 0.9 with the world lowered (glass from y 452) so the captions sit on the dark housing at y 260–440; the cover's bag lowered under its caption; loupes ≥ 260; the phone close-ups lowered so the stack header and the push title land ≥ 290. `geometry-check.cjs` "feed band" rows enforce every caption, loupe, tag (in the wide camera's SCREEN space), the phone header/push points and the poster slogan. |
| TikTok viewers left at 0:01 of the X-ray film, which opens calmly on a still lightbox while the tubes come on | Cut a TikTok variant IN the film project, never an ffmpeg splice: `src/cut.js` (output time -> source time segment table, loaded only by `cuts/tiktok.html` in a subfolder, because two root-level compositions fail `hyperframes lint`) re-renders the same scenes: a 2.5 s cold open on the turn (13.5-16.0: Assign 24 pressed on frame 0, the tags slap on) with the hook caption `"Not much," he said.` COMPLETE on frame 0 in place of the mechanism caption (`CUT.cold`), then a hard cut back to 4.0 (the wallet clip). Every segment boundary on a drawing, the joins on bar lines; `tools/tiktok-audio.py` splices the master score with the same table (12 ms fade into the -9 dB pre-cue duck, the story's own cut hit takes the downbeat, no ring-out - it would double the hit). AAC 128k re-encode lifts the true peak ~1 dB: limit the upload's audio separately. `cues_check.py --cut` re-checks sync per mapped cue (worst 3 ms). |

## Real 3D segment-LCD handheld (from `nie-zlapiesz`)

| Symptom | Cause and fix |
|---|---|
| A segment LCD's big ghost word read as a watermark over the whole game | Ghosts at 0.085 make a 50 px word legible. Ghosts at ~0.055, big words at ~0.03; a word that must read on the poster goes big in empty LCD space (the sky), not in a crowded corner. |
| The LCD score said 1240 after the correction had set it to 1180 | The frozen tick still carried the pre-turn score. Derive EVERY displayed value per time window (frozen / corrected / resumed), never from the last tick alone; gen-cues asserts the game ends on the wallet figure. |
| The lit POPRAW cap read pale yellow-cream, not brand orange | A warm spot + emissive + ACES push orange to yellow. Lamp low, emissive ≤ 0.2, a deeper base orange (#D0601A); check a 2× crop. |
| An SDF hand at a "skin" #E2B096 blew out to near-white under the lamp | Deeper base (#B9775A), low sheen, vertex-colour mottling (two octaves of value noise) — no UVs needed. |
| A finger tapping a link in the middle of a phone screen lay across the whole card (user: "a long finger must not dominate") | A real-scale fingertip is ~20 % of the screen width. Tap only targets near a frame edge with a fingertip from THAT edge; type digits with no hand (the keyboard's key-preview bubbles carry the taps) and mark a mid-screen tap with an Android "show taps" dot. |
| The busy answer screen after saving crowded the second act (user cut it) | Do not fake its absence either: CUT from the save spinner to the next real screen — the omitted state is elided, never shown wrong. |
| `hyperframes lint` failed on `performance.now()` in `index.html` | Keep any timing inside the module (`film.timed`), never in the page's inline script. |
| The geometry check passed a caption at y 260 that the 4:5 feed crop cuts | The true centre crop of 1080×1920 to 4:5 keeps y 285–1635. Check captions against 285 (stricter than the house 260). |
| TikTok viewers dropped at 0:01 | The cover must already move: frame 0 on the subject (not a wide establishing shot), a coin mid-fall, the camera pushing from frame 0, the caption complete. |
| The EN copy threw on the note magnifier (`note lens text drifted from app.cbNote`) | The scene split the app's note into lens lines as a POLISH LITERAL in `film.js`, checked against `app.cbNote` — correct for PL, a throw for any other table. A verbatim app string broken into lines for a lens/plate is copy: put the lines in the table (`lens.note`) and let the scene check `lines.join(' ') === app.cbNote`; grep the scenes for literals with Polish letters before copying a project. |
| Nothing measured whether a language's LCD words / faceplate prints fit (the geometry check covers only overlay captions in screen space) | „▼ KOREKTA” → „▼ CORRECTION” is +32 %, „GRA A” → „GAME A” +27 %. `tools/fit-check.cjs` (gate step `fit`) measures every table's strings with the film's font at the drawn size against the room each has (score box, RECT.gameOver/gameOn, chute tab, faceplate ≤ PL + 5 %, captions at `layout.cap`, CTA card); the EN caption size went 84 → 80 („Instead of game over:” = 953 px at 84 in a 960 safe width). |

## Racing anime (from `zjazd-do-wyplaty`)

| Symptom | Cause and fix |
|---|---|
| The phone's tab bar in the film said „Główna / Wydatki / Budżety / Czat” — the app says „Pulpit / Transakcje / Budżet / Analityka / Czat AI” | A look artist guessed the tab labels. EVERY string on a drawn app screen, however small, comes from `pl.ts`/`en.ts` (`nav.*`, account names, pills) through `strings.js`; grep the module for literal Polish before the EN copy. |
| A look module (`look-cabin.js`) hard-coded Polish, so the EN copy kept a Polish phone | Build the module on `STR.t()` from the start (it loads after `strings.js`), dates through the UI locale (`en-US` → „Jan 9”), money through the app's formatter (PLN stays pl-PL „1840,00 zł” in every language). |
| `tools/deliver.cjs` named the outputs after the previous film (`monolog-przy-kasie*.mp4`) | The slug is a constant in the copied tool. Change it when you copy a project, or rename `exports/*` after every run. |
| A road-as-chart reveal: a dip seen along the road from behind the car reads as "going downhill", not as a trough | Shoot the dip SIDE-ON with the road running left to right like the chart's days, and make the trough deep (6.5 m Gaussian well); `pitchB` on a slope detaches the wheels — rotate the whole car drawing about its ground contact. |
| A white `flash()` on a dark dash greyed the turn frame instead of lighting it | Light the turn with a warm `screen`-blend layer drawn inside `draw` (0.42 → 0.2 → 0), not a white overlay. |
| The amber lowest-day bar of the real chart is ~8 px tall (212 against 5352) and invisible in a lens or a Story | True to the app, so keep it — and add a film-side pointer („najniższy dzień” tag in the lens, a small amber marker in the Story mock). |
| Story crops of film frames carried slivers of the burnt-in caption and cut the chart's edge labels | Crop below the caption's last line (+20 px), and give a wide chart frame its own wider crop (the photo card adapts its height). |

## Natural-history atlas plate (from `tata-pospolity`)

| Symptom | Cause and fix |
|---|---|
| The storyboard showed the 80 % push the moment the cap was saved | The cap's `upsert` never checks; `checkAccount` runs on the next EXPENSE WRITE (any merchant, same currency) and pushes to the cap's CREATOR. Read the trigger path, not just the copy: show the push after the cap exists without claiming what fired it, on the creator's phone (Kasia's), and keep spent = the calendar month's sum (8 × 30 = 240 already this month). |
| A tap measured 166 ms early although the finger held still | The magnifier from the previous beat was FADING OUT over the tap target inside the tap's sync window. Close a lens ≥ 0.25 s before the next cue whose region it covers (lens 28–29.25 b for a tap at 30 b). |
| The first tap after the turn measured 209–251 ms off | The turn's warm flash was still decaying 0.34 s into the shot, over the tap's region. Decay a turn flash to 0 within ~0.2 s when the next cue is ≤ 0.5 s away. |
| The tapping hand jumped between two controls | Per-target windows overlapped (chip 12.5, field 13.0) and the first match won. Drive the fingertip from ONE keyframed track: arrive ≥ 0.3 s before each press, hold, glide to the next target, leave. |
| A ring "glint" cue failed sync by 207–249 ms | A small sparkle on a character with an idle bob: the bob and the arm's arrival were the region's biggest change. Freeze the bob in the shot, let the arm arrive 0.25 s early, and make the glint a big bright burst (filled disc + long rays) on the cue drawing. |
| Crop-mark-like strokes stuck out of the phone's corners | A Catmull-Rom spline through a polygon with sparse corner points overshoots on the long straight edges. Sample rounded rects densely (`AT.rrect`: arcs + subdivided edges) before boiling/jittering them. |
| A two-line narrator plate ran past x 60–1020 („Po raz pierwszy zaobserwowano:” at 64 px Georgia italic) | Auto-fit the plate's font to 880 px and pin the box in `geometry-check.cjs` (caption + cap-height rows) for both tables. |
| The specimen caption's last note line sat at y 1562 | Atlas captions grow downward line by line; place the whole block (incl. the rewrite) in the band (Ryc. 1. at y 1372) and pin its box. |
| Gouache figures at a close-up scale got clumsy 5 px outlines | The pen width scaled with the figure. Scale the nib by `1 / s^0.7` (`AT.lw`) so a 2.5× figure keeps a fine line, as a real plate drawn larger would. |
| The EN cut failed a tap by 210 ms while the PL cut of the same code passed, and the frames showed the press exactly on the cue | The harness was copied from `przeswietlenie`, whose `tools/cues_check.py` predates the za-dlugi rule: the finger's ARRIVAL before the window became the "boil baseline" and swallowed the event (EN's shorter chip moved the target into the region). Port the rule (region still for the 4 frames before the cue → base 0) into every copied `cues_check.py`, and read the per-frame row before moving any animation. |

## 1950s chase cartoon (from `nie-patrz-w-dol`)

| Symptom | Cause and fix |
|---|---|
| The BOING measured 40 ms late although it popped on its cue | b52.75 is a 16th (1.5 drawings at 120 bpm on twos): the cue sat on a HOLD frame. Every sync cue on 8ths; `gen-cues.py` now asserts it (`b * 2` integral). |
| A ding read 167–209 ms early: his body was still moving in the region | The stair gait interpolates the hip linearly between plants 5 s apart, so he drifted the whole time; a trailing plant also landed ON the cue. Add a REST plant (same foot, same spot) so the hip holds until 0.6 s before the next step, keep plants off sync cues, and make the gait skip the lift between two plants at the same spot. |
| The ding region still failed after the burst was moved | The sync region was typed beside an effect that later moved. `geometry-check.cjs` writes `tools/sync-regions.json` from the SAME offsets the scene draws, and gen-cues reads it — move the effect, re-run the check. |
| The push pop failed by 82 ms | It slid in from 65 % (mostly above the screen) while the caption typed into the top of the region. A heads-up lands ~90 % on the cue drawing, and its region starts below the caption plate. |
| Michał floated above the steps at 0.72 scale | The stair gait's hip height was in unscaled px; the IK clamped and the feet stopped short. Scale `hipH`/`lift` by the figure's scale. |
| The cover's sign was cut at the left edge | A softplus follow-camera is ~42 px at v = 0, so frame 0 had already panned. Subtract `camX(0)`; check frame 0 with the family. |
| A price tag and its PIIP burst popped under the caption plate | Placed relative to his hip, not the plate. Place in-air effects below the plate's box and snapshot each purchase drawing (both cameras). |
| Holding hands read as brown cones at the frame bottom | Big tapered "arms" from the frame edge. A front-view phone grip is three fingertips curled round each side edge (palms hidden behind the phone). |
| The smear was invisible at feed size | Ghost legs at 0.16 alpha with an ease-in-out swing (slow at the plant). Snap the foot into the plant (`x ∝ u^1.7`) and draw the two previous frames at 0.26 / 0.42. |
| Rubber-hose risk in a cartoon style | Angular rig (tapered limbs with real elbows/knees via 2-bone IK, miter ink), plain skin hands with knuckle ticks, lidded almond eyes, no beat bounce; the look test's flat-vector feel is fixed by a paint-texture pattern pass in every fill + a ~1 px line boil + baked dry-brush backdrops. |
| The look test's system fonts (Segoe UI Black, Impact) risk a headless fallback | Bundle them under aliases (`NPWD Black`, `NPWD Sign`) with `@font-face` and `document.fonts.load` them at mount. |
| The brief's figures used grouped thousands („1 250,00 zł”) and a push timing guess | Again: pl-PL does not group 4 digits, and the card reminder fires 3 days before the DUE date to the ACCOUNT OWNER (`CardCycleReminderCron`). Run the API's own date maths in `truth-test.cjs` (strip the TS types, run in `vm`). |
| A bash heredoc with JS failed again | Write JS with the editor tool (third film in a row). |

## PRL evening kids'-TV cartoon / wieczorynka (from `dobranoc`)

| Symptom | Cause and fix |
|---|---|
| Dark cut corners on every baked set (a hard diagonal at each frame corner) | `smooth()` passes through edge MIDPOINTS, so an 8-point rectangle fed through the curve smoother rounds every corner by a quarter of its side and the wash's clip leaves the canvas showing. Double the corner points (`WN.rectPts`) for any rect that goes through the smoother, and fill a plain rect under full-frame washes. |
| The look test's figures read as modern flat vector | The contour is a FILLED RIBBON whose width follows the outward normal (heavier on the lower right) plus a slow noise, re-boiled per drawing; fills get a hard-edged cel-shade crescent (shade the whole shape, then put the base colour back on the shape shifted up-left), two baked gouache texture tiles and a soft inner bleed; backgrounds are baked watercolour (blurred cauliflower blooms, granulation, edge bleed). |
| The curled schnauzer read as a seal, then a badger | Front-view curls hide the breed. Draw her in PROFILE: a long rectangular head, a silver brow block over the eye, a beard hanging under the muzzle in a LIGHTER silver than the paws (or the paws read as the beard), a folded ear on top, a compact loaf body with a black saddle. |
| Kasia's big curly hair read as a flat lobed octagon | A lobed outline is not curls: ring the base cloud with ~15 inked curl blobs, each with a highlight spiral. |
| A gentle room push-in (1.1×) clipped the bedside clock at the frame edge | The clock carries the story's times. Props at the frame edge decide the camera: keep the identity camera (or move the prop) and check edge props in `geometry-check.cjs`. |
| The brief wanted Kasia to switch on quiet hours for the family | Quiet hours are PER USER (`User.quietHoursEnabled`): the switch must be flipped on the phone of whoever gets the pushes, so she grabs MICHAŁ's phone. Read the model, not only the settings screen. |
| "The second episode" showed the same night's pushes waiting on the doormat | Pushes already delivered cannot be held after the switch. The plate says "następnej nocy…" and night 2 uses NEW real pushes; the exchange-rate watch is one-shot, so it cannot recur on night 2. |
| The brief's 03:40 exchange-rate push | The rate cron runs `0 * * * *`: the push lands on the hour (03:00). Run the API's own window maths on the film's clock times in `truth-test.cjs` (`quiet-hours.util.ts` in a vm, Europe/Warsaw). |
| Sync failed by 168 ms on a push popping out of a buzzing phone | The buzz shake ended INSIDE the window and the envelope appeared at 35 % scale. End the buzz before the window, pop the envelope at ≥ 65 % with a two-drawing star-burst on the cue. |
| HAU! measured −82 ms; the poster +81 ms | The burst scaled in over three drawings (its biggest change came late) — draw it full size on the cue drawing. The S9 lens closed 0.08 s before the poster cut (a brightness change inside the window) and the poster's frame was as bright as the phone screen before it: close the lens ≥ 0.5 s before, and put a darker, different picture (the morning room) behind the poster. |
| A settings list scrolling under the stack header printed its section title over the status bar | The status bar strip needs its own background fill before the time is drawn. |
| The HyperFrames master was 72 MB for 30 s (the channel takes 30 MiB) | `tools/deliver.cjs` now re-encodes the master two-pass to a 28.6 MiB budget (video ~7.8 Mbit/s, audio copied) and keeps the render as `<slug>-render.mp4`. |
| Brand orange before the turn on the real settings screen | The other rows' switches are ON by default, so their tracks are `primary` orange — true to the app. Accept it and keep the warm accent (captions, plate, morning) for after the switch. |

## Life-sim game parody (from `czynsz-x12`)

| Symptom | Cause and fix |
|---|---|
| seek-check failed 1/12 (5-56 levels on the legs and the dog) although every cast call drew identical pixels in isolation, and rendering the SAME frame twice in one page differed | Canvas state left over from the previous frame (a property film.js did not reset) changed the next frame's strokes. Call `main.reset()` (Canvas 2D reset) at the start of every `FILM.render`, then set what the frame needs; `tools/seek-probe.cjs` (cold vs after-other-frames diff with a bbox) and `tools/cast-determinism.cjs` (each cast call drawn twice into fresh canvases) located it in minutes. `willReadFrequently` on the main canvas did not cause or fix it, and made frames ~4x cheaper here. |
| The brief described a description line ("Automatycznie dodawaj ten wydatek każdy okres") and a "Okres" label on the Repeat row | The i18n keys exist but `RecurringExpenseFields.tsx` never renders them: draw only what the component renders (icon + label + Switch; chips when ON) and pin it in `truth-test.cjs` (the key is absent from the component AND from the film's table). |
| The look test showed an orange switch | The app's `<Switch>` passes no trackColor, so Android AppCompat / react-native-web draw their DEFAULT teal (#009688 thumb, light-teal track). Read the component's props before colouring a control; it also kept brand orange out of the pre-turn phone. |
| The brief's push wording/timing ("2400.00 PLN automatically added", "08:00") | The EN template is `${currencyCode} ${amount} auto-logged (${period})` → "PLN 2400.00 auto-logged (monthly)"; the cron's 08:00 is server time = UTC in prod (no TZ in compose/Dockerfile) = 09:00/10:00 Warsaw, so the HUD shows dates only; the push goes to the series CREATOR (`template.userId`), so it lands on the phone of whoever saved it (Kasia). Run the cron's own `addPeriod` in the truth test for the push dates. |
| The punchline (taking the leash) was unreadable in the wide dollhouse: the dog is legally tiny, panels covered the man | A "small reaction" character in a wide iso shot is ~20 px. Give the payoff beat its own push-in (door camera 2.0x), move both to clear floor (away from the pool's draw-over), put the dog's need panel on the side away from the man, hide other panels in that shot. |
| The reach-for-the-leash pose reached BACKWARDS with the figure facing left | Arm targets are in the figure's own local x (facing +1); mirroring by `scale(-1, 1)` flips them. Write targets as "forward = +x" and check both facings in the cast lab (`tools/castlab.cjs`). |
| A keyed reach jumped (sync −165 ms) | Its first key (`walk end`) was LATER than its second (`leash − 0.4`), so the interpolation ran backwards. Assert key order in gen-cues (`walk2[1] <= leash − 0.45`). |
| Save cues read +250 ms: the tile's check pop was on the cue but the fly-out/shift started 0.17 s later and was the region's biggest change | Keep every follow-on motion in a sync region OUTSIDE the window (start ≥ cue + 0.3 s); show the event at full size on the cue drawing. |
| The geometry check measured "head top below the knee" at a crouch frame and failed | Compare heights above each one's OWN floor point (they stand at different depths) and measure at a standing frame. |
| Pool action vanished behind the bottom caption plate in the wide shot | A bottom caption band hides the lowest world props; end the caption before an action that happens low in frame (split it: `auto` 14.6–16.5, `auto2` in the push-in) or reframe that shot. |
| A heredoc with JS failed AGAIN, and `mkdir -p … ../en` in a chained command created a stray folder outside the project | Write files with the editor tool; never use relative paths in chained shell commands. |

## Painterly oil animation (from `cztery-kropki`)

| Symptom | Cause and fix |
|---|---|
| One frame took 17 s (each boil variant re-painted every part and the 1220×2060 set from scratch: ~16 s per variant) | `OIL.paint` keeps its underpainting + direction field in a closure on the canvas; a VARIANT is the painting + a sparse re-stroking (35 % of the middle pass, a few coarse strokes) with another seed (`OIL.variant`): ~1.5 s for the whole cast + set. The base paints once per (key, scale) at mount. |
| Painted hands over the phone looked translucent / pastel while the rest of the frame was graded | The grade excludes the phone screen (crisp modern object) with an evenodd hole, so anything painted ON the screen escaped it. Draw those parts (hands, the neighbour's face, smears) on a layer, grade the layer, `destination-in` its own alpha, composite (`KIT.overGraded`). |
| The phone screen rendered in a serif fallback while the live captions were Montserrat | The app screen canvas is CACHED; the first renders ran before `document.fonts.load` resolved. Clear the app cache when the fonts arrive (`APP.clear()` in film.js and in `_page.cjs` after `fonts.ready`). |
| A lens / layout box pointed at the wrong amount after a cache hit | The layout outputs (`APP.L`) were set only when a screen canvas was BUILT. Store the layout on the cached canvas (`cv.__L`) and read it from the phone's canvas (the X-ray rule again). |
| Scrolled widgets slid over the safe-to-spend figure | The home hero is OUTSIDE the ScrollView in the app; clip the widget column below the hero (y ≥ 154 dp) and above the tab bar. |
| A value passed from `draw` to `post` through the timeline's `I` was undefined | `timeline.js` builds a new info object for every dispatch; share per-frame state through a module store (`SCN.ph`, `SCN.last`). |
| A large painted holding hand (fingertips round the phone edge, the thumb) read as a stack of sausages in the insert | Hands are a known weak spot in this style: let the phone run off the bottom edge (the hold is implied, the hand is seen in the wide shots) and keep only the ONE tapping finger from the nearest frame edge, aimed at the icon's edge. |
| The arms could not reach the phone (IK clamped, the far hand floated beside it) | Size the arms from the pose: shoulder-to-lap distance ≈ arm length (seated, 410 px here), and put the hand targets on the phone's LOWER edges, never over the amounts. |
| The brief's / look test's "4 812,00 zł" | pl-PL Intl does not group 4 digits: "4812,00 zł"; the mask is "••••" with NO currency, and the signs the components print outside the formatter stay ("+••••", "-••••", "z ••••"); pinned in `truth-test.cjs`. |
| A 'smear lands' sync cue had no visible event on its drawing (the knife band moves every frame) | Put a discrete change ON the cue drawing in a region the band has already left: the dots pop (bigger + highlight) for 0.25 s on the budget card. |
| The magnifier at the turn showed four blurry blobs, and its dots looked like eyeballs | A lens that upscales the cached screen canvas (3 px/dp) blurs at 5-7×; draw the lens content as VECTORS from the same layout (`APP.vector` with the canvas's stored state). Shade an impasto dot as one radial body + a small highlight, never an inner darker ellipse (it reads as a pupil). |
| Words cut by the lens rim ("Bezpie…", "mie…", "…rtfe") | Frame every lens around a whole text block and solve the zoom: the block's width must fit the chord at its height, and the nearest texts above/below must lie outside the rim (here kk ≥ 2r / 138 dp, centre at dp 129 for the safe-to-spend block). Scale the lens CONTENT with its pop too, or the half-open lens crops words the full one shows. |
| The long beard disappeared behind the phone in half the shots (read as a scarf) | A phone held at chest height covers a chest-length beard. Likeness first: hold the phone low and to the side (lap height), put the hand targets on its lower edges, lengthen the arms to the pose, and check the beard in EVERY hero frame. |
| A sync cue failed by 250 ms although its event was on the cue drawing | A later lens popped over the same region inside the window (lens 0.25 s after the cue). Pick a region the later overlay never covers. A camera push still easing into the window failed the next cue: end every push ≥ 0.3 s before a cue. |
| The warm grade turned the whole painting brown-orange mush | Warm the lights only: soft-light amber at ~0.4, a pale cream multiply, then `lighten` with a deep blue-violet (#2C2A5A) so the darks keep cool blues; the window strip keeps its violet sky. |
| Ceiling and background drifted toward a famous swirling-sky painting | The structure tensor wraps strokes round every bright shape (lamps) into vortices. Give sets a strong FORM field (vault, perspective floor, verticals) that wins over the tensor except at real edges (`formStrong`), and keep one swirl motif only (the neighbour's eyes). |
| The knife band read as a pale beige stripe | Build it from the field it crosses: the screen's own rows averaged and dragged sideways (orange over the header, white over cards, grey text streaks), relief lines, a torn trailing edge, a rolled ridge of the same paint with a cast shadow and a highlight — and show the steel knife itself riding the edge. |

## Wall mural (from `bogaci`)

| Symptom | Cause and fix |
|---|---|
| Every small facial detail (eye highlights, glasses hinges, the inside of mouths) was drawn 3–8× too big: yellow "lenses", white blobs in the mouths | The ellipse helper clamped radii to `Math.max(0.1, r)`, and the cast draws in LOCAL rig units (1 u ≈ 80–100 px), so 0.1 u is 8–10 px. Never clamp in a helper that is used under a scaled transform; clamp at 1e-4. Zoom into a face crop at 3× before the review. |
| The mural read as "a clean flat vector cartoon placed over a wall photo" (coordinator review) | Paint on plaster needs the paint's own marks, not just a textured wall: a brush outline of varying weight (a main stroke + a second wobbling one + a thin dry one), the fill laid a hair off the line (misregistration), bristle drags across the edges, absorption mottling and darker paint in the seams (world-anchored plates used 'source-atop' on the paint layer), paint skipping in the pores, a soft spray overspray halo (a 1/6-size copy of the layer blown back up under it), and a chalky palette (every figure colour pulled 16 % toward the plaster, brand orange untouched). `MU.part` + `MU.layerEnd`. |
| A painted figure lost its head behind a window | The "no paint on glass" rule (paint cut out of every window opening) crops whatever overlaps a window, including heads. Route every pose so the head stays on plaster: windows of one row offset from the row above (no window directly under a hanging figure), no jump arc into a window, a vertical drop. Check the head centre AND the head top against every window on EVERY drawing (`geometry-check.cjs`); a 0.5 s sample missed a 2-drawing hit twice. |
| Ghosts turned the wall into a milky fog by 8–11 s and covered the labels | Too many ghosts (13) with one uniform alpha. Keep 5–7 key poses; age them (the newest at ~0.4 cover, the oldest ~0.9 seven seconds later); draw the whitewash as visible roller passes (roller-width bands, each with its own coverage, streaks, lap edges, misses, drips); paint labels and chalk AFTER the ghosts. |
| Window labels got painted over a face, or a face covered a label | Draw the labels after the figures (always readable), clipped `evenodd` around each live head; place labels so no head ever reaches them (heights checked in geometry). |
| Chalk sums vanished on the whitewash and crossed faces | White chalk on white wash is invisible: slate-blue chalk, drawn over the ghosts, written at hip height where no face ever is, spaced by measured widths (`chalk sums apart`, `chalk sums clear of the faces` in geometry-check). |
| A painted speech bubble was erased where it crossed a window | The bubble is paint, so the window cut-out removed it. Bubbles get their own painted pass without the window cut (comic convention): the same roller, pores, mottle and halo, with the type drawn crisp AFTER the light pass so the grade never dulls it. |
| A round lens on a phone row cut the words above and below at its rim | Rows are wide and close together; a circle cannot frame one row. A reading-ruler bar magnifier lying on the phone (`APP.ruler`, in-place zoom of a dp rect) or a framed zoom panel with leaders (`APP.panel`) shows exactly the rows it frames. Keep the ruler ≤ the frame width (kk ≤ 2.75 for a 326 dp card on an 860 px phone). |
| The held phone covered the face at the catch | A phone held "at the chest" in side view sits in front of the profile. Hold it forward at full reach and check the phone bbox against the face box at the catch AND later (geometry-check). |
| The turn's sun read as a colour change only | Light the relief: inside the lit side of the sweeping edge, a second relief pass, sill and window-reveal shadows that lengthen with the sun, seam-lip shadows, a warm highlight above each seam, glints on the wet brand paint. |
| The 4-second phone insert dropped the cast and felt like an ad break | Keep the cast in the insert: the painted hand behind the phone's edge with the thumb repainted over it, the son peeking round the other edge and following the magnifier. |
| A context pull-back showed the plate's edges | The world plate must cover the widest camera: bake it with room (here 2000 × 2720 world px at 1.35 px/px), with context outside the end wall (distant blocks, the long facade receding, trees, a lamp), plaster only on the block. |
| Yoka half out of frame after a camera push | Place the small dog well inside the frame and check her screen bbox on every 0.5 s of the film (`Yoka always fully in frame`). |
| Five sync cues read 166-209 ms early in the first render | Two causes. (1) A painted-variant boil changed every second drawing in every region; a mural is still paint, so `KIT.v = 0` (only a moving figure is repainted). (2) Motion inside the 0.5 s baseline/0.2 s window: an arm rising into the count pose, chalk flying into the total, a ruler sliding to its next row, a hop onto the last bar, Yoka's tail, a camera punch-in returning. Raise the hand 0.33 s before the first finger, end the merge 0.17 s before the total, lift the ruler instead of sliding it, hold the figure still then throw the arms up ON the cue, stop the tail around a bark, and end a camera move >= 0.7 s before the next cue (gen-cues asserts it). |
| The phone cut failed loudness (TP -0.8 after AAC) although the limiter loop went down to 0.52 | A drum-heavy score overshoots in AAC after a linear loudnorm + sample limiter. `deliver.cjs` now uses a dynamic `loudnorm=I=-14:TP=-3` (stepped to -4.5 if needed): -14.4 LUFS, TP -1.9. In one render HyperFrames also lowered the score by a constant 1.56 dB without logging it (master -17.7 from a -16.0 WAV); compare WAV vs master RMS on a few windows when the master's loudness looks off. |

## 2003 Flash web cartoon (from `pomin-intro`)

| Symptom | Cause and fix |
|---|---|
| A sync cue read 163 ms early ("shutter 4") although the shutter flash was on its drawing | The fast pass switched the screen to the camera view 2 drawings BEFORE the shutter, inside the cue's 0.2 s window, in the same screen region. In a fast loop put the view change ON the cue drawing (capture view until the shutter, then camera + flash at once). |
| Four full-frame white flashes in four seconds (one per shutter) strobed the whole picture | A repeated event must not flash the frame: flash the phone screen only, and measure the cue in the screen region instead of `flash`. Keep the full-frame flash for the one turn. |
| The giant pencil's body lay over the very characters it had just written | A tool held from the left while writing rightwards covers the text. Angle it from BELOW (lead up-right, `toolA -0.62`) so the body stays under the line, and solve the hand from the next character's position. |
| A first version aimed the pencil from the PREVIOUS frame's pad position (a module variable) | Any value carried between frames breaks seek determinism. Draw the pad first in the same frame and solve the hand from it (`K.stage` takes `mi` as a function of what was drawn before). |
| The held phone covered Kasia's whole face in the wide shot | Hold the phone out to the side at arm's length (hand target beside the hip, phone above the hand) and pin "face clear of the phone" in `geometry-check.cjs`. |
| A round lens cannot frame the session pill ("5 paragonów zeskanowanych w tej sesji" is ~300 dp wide) | Use a rectangular, Flash-framed zoom panel (`APP.panel`) drawn as vectors, with dashed leaders only while the source is on screen; keep it out of the pill's own sync region. |
| The minimised window and its cast read too small for the jaw-drop gag (scale 0.36) | A "small window" still carries a character beat: 0.5 of the frame width keeps a face readable at feed size; check the punchline face in the 4:5 band. |
| The 4:5 Story kept a ~400 px empty band between the cards and the CTA | Three cards in a row leave the 4:5 half empty; use two columns (one big card left, two stacked right) and assert the CTA clears the footer. |
| A fork could not hand the score to a background agent (sub-agents are not allowed there) | Write the score in-session from a previous film's `synth.py` helpers (drums, limiter, loudness) and check it with `audio/onsets.py`. |

## Embroidered makatka (from `makatka`)

| Symptom | Cause and fix |
|---|---|
| Every stitched caption reached the sync check one drawing (83 ms) after its sound cue | A ramp `prog(T, cue, end)` is 0 on the cue drawing, so the first stitch shows a drawing late. Start stitching ramps 1/12 s early (`st(T, a, b) = prog(T, a - 1/12, b)`) so the FIRST stitch is on the cue; keep discrete switches (a hoop popping on) at `T >= cue` exactly. |
| `cues_check.py` placed the turn 200 ms early although the change sat exactly on frame 288 | Its baseline (median change of the 12 drawings before the window) was set by the push-in camera move just before; when the baseline exceeds the event, `argmax` returns the window's first frame. Settle the camera 0.25 s before a cue and take the baseline from the 4 drawings just before a 0.1 s look-back. Read the per-frame table before "fixing" the film. |
| The "linen dissolves into the chart" read as a digital pixel glitch | Square cells revealed by a noise threshold look like a codec error. Reveal the card in 6-px warp-thread COLUMNS that grow up from the bars' baseline, staggered by the distance to the nearest bar — the bars visibly become the card. No gap between columns (a 0.6 px gap striped the finished card). |
| Yoka's pull did not read: the head tipped down and one leg dangled; the teeth were invisible | A sitting pose rotated is not a pull. Lean the body back, lift the nose, draw BOTH front legs from the rotated chest to paws planted far forward in the unrotated ground frame, add strain ticks behind, and draw the bite as an open jaw (dark gap) with four teeth over/under the thread; push in to ~2× on the bite. |
| A must-read probe region missed its element (the hoop region was 500 px above the hoop) | Sync / geometry regions are SCREEN coordinates under the shot's camera; derive them from the scene's shared geometry (`FILM.Q`, `FILM.readables`) and look at the snap, never guess. |
| A 30 s stitched film drew 80–300 ms per frame live | Bake every COMPLETE element into a layer keyed by the set of complete ids (`FILM.stack`), and during the unravel key the layer by the index of the element being unpicked (elements before it intact, after it holes); only the partial element is stroked live. Render: ~1.5–2.3 min for 30 s at `-w 6`. |
| `waitForFunction(() => window.__timelines.main)` timed out although the page was ready | Puppeteer cannot hand back a GSAP timeline as the predicate's value; return a boolean (`!!(...)`). |

## Art-nouveau lithograph (from `co-mowia-karty`)

| Symptom | Cause and fix |
|---|---|
| Four sounds (celesta run, sparkle, woodblock, tap) measured exactly −40 ms in `cues_check.py`; a −40 that equals the search window is the window edge, not a real offset | The check reads only >2.5 kHz. A soft instrument has little energy there, so the music already sounding before the cue crossed the threshold and the search stopped at the window start. Two fixes, both kept: start each synced sound with a 1 ms click + ~6 kHz ping ON the cue sample (`strike()` in `audio/synth.py`), and measure the onset from the quietest point before the cue's own attack (`tools/cues_check.py`), not from the window start. Do NOT "fix" it by moving the picture a frame early: that puts the picture 40 ms ahead of the sound. The fixed `cues_check.py` is now in `D:/Work/tools/pencil-film/template/tools/` and in `kropka-do-kropki`; copy it forward to the next film. |
| `audio/onsets.py` said every cue was on time while the delivery check failed | It measured the full band and reported whichever reading was closer. Measure the same band as the delivery check (>2.5 kHz); keep the full band only behind `--any-band`. |
| A sync region still pointed at the character's OLD position after a layout fix (glasses-clear read a change of 4 instead of 17.8) | Regions in `tools/gen-cues.py` are screen coordinates; whenever a critique round moves or rescales a figure, move its region and regenerate `src/cues.js`. |
| The phone floated beside the heroine's hand; Madame's sleeve and second hand lay over the app screen | A held prop needs a grip: solve the arm (two-segment IK from the shoulder) to the prop's lower corner, palm BEHIND the prop, only the thumb over the bezel. Draw the other arm behind the prop or clear of it; the app screen must read in full. |
| A figure cut by the frame edge to head + one hand (Michał bottom-left in 05) | No half-figures: either half-length with head, shoulders and both hands inside the frame and clear of the caption plate, or out of the shot. Check the 4:5 band (y 260–1536): a background gag below it is lost in the feed. |
| On the Story the arched frame rule and its flower garland ran through the eyebrow, the headline and the subline | An arch is a full-width curve: on 9:16 set its crown above the canvas (`top = -150`) and keep the garland off the crown where the text sits; check the longest language's headline (EN) against the rules. |

## Astrophoto star atlas (from `pierwsza-gwiazdka`)

| Symptom | Cause and fix |
|---|---|
| The delivery sync check put the turn 165 ms and the poster 208 ms early although picture and sound were both built on the same cue | The visual change ON the cue frame was too small for the check, so it found an earlier, larger change (the camera settling, the poster's ease-in). An eased reveal that starts at 0 on the cue frame reads as "nothing happened". Make the cue frame itself carry a jump: on the turn every matched star steps to 60 % and the grade steps 45 % of the way; the poster pops at 60 % ON its cut (complete 0.5 s later); a tap dot appears ON the tap frame, never one frame early. Point the probe at what honestly changes on the cue (for a search: the list becoming results), not only at the decorative layer. |
| The hook's atlas pointer from the son's finger to the first star never drew | `CAST.anchor()` returns `{x, y}` objects; indexing `tip[0]` gave `NaN`, and a canvas path with `NaN` draws nothing and throws nothing. Destructure anchors into arrays in one place, and snap frame 0 after any hook change. |
| The scroll gag ended on a nearly empty sheet (two rows left) | The flick distances summed past the list's length. Sum the scroll against `rows × rowHeight − visible height` and give the list enough rows (18 here) for three flicks. |
| An EN search result title ran out of the magnified row ("How much did we spend on Christma…") | The app shows the title on ONE line, so at the phone's width a long title is truncated in the app too — the film must not cheat the width. Write a shorter first message ("What did Christmas Eve cost us?") so the key word is inside the line, and check the lens in every language. |
| The look test invented UI the feature does not have (a "3 results" chip, a date on the result row, the whole word highlighted in a pill) | Read the component before drawing it: `ChatHistorySheet` has no counter and no date on a search row, and `splitHighlight` bolds only the first occurrence of the typed letters, not the word. Also: the snippet is the NEWEST matching message (hits sorted createdAt desc), not the first, whatever the wiki says. |

## Frost on glass (from `niech-ostygnie`)

| Symptom | Cause and fix |
|---|---|
| The frost read as bird feathers (first try) and then as a cobweb of scratches (second) | Real window frost is a fern DENDRITE, not a feather: a wavy stem whose side branches leave at ~55° at slightly irregular spacing (5–6 px at the top level), shrink toward the tip, and branch again two more levels. Long straight top-level stems with sparse random twigs read as scratches; regular single-level barbs with gaps read as feathers. Bake the strokes once, add a blurred copy (the milky body between crystals) and a density field heavier at the bottom and edges, then animate only by thresholding. |
| The breath gag's ghost letters were invisible | Over regrown frost a gentle multiplier on the letter mask (milk ×0.7, ice ×0.82) is lost in the melt. The ghost must cut the fog AND the ice where the letters were (fog ×0.38, ice and haze ×0.4–0.45 on the letter mask, scaled by local fog) — faint against the whole pane, but plainly readable as the word. |
| The seek-purity check failed at one time only, the same pixel count on every run | A per-frame mix canvas drawn with plain `drawImage` keeps the previous frame wherever the plate is not fully opaque. Start each mix with `globalCompositeOperation = 'copy'`. GPU blur rounding is real noise (a few levels on <0.2 % of pixels), so compare with a tolerance; a real leak shows thousands of pixels off by tens of levels. |
| The writing arm was a brown pole with a glove floating above it | A sleeve reaching away from the camera tapers hard (twice as wide at the frame edge as at the wrist), carries folds and a warm rim, and a ribbed cuff overlaps the wrist so the glove grows out of it. Charcoal wool reads as a coat; brown reads as a stick. |
| A schnauzer drawn from behind at the glass read as a penguin | Seen over the owner's shoulder, the dog's face is only visible as its REFLECTION in the glass: draw the front face (folded ears, white brows and beard, black nose exactly on the print) faint, and the real head as a blurred dark shape near the lens. |

## Thermal camera (from `gdzie-ucieka-grudzien`)

| Symptom | Cause and fix |
|---|---|
| The look test's phone card was invented (a "Grudzień 2026" header, "Wydano w tym miesiącu", a mniej/więcej legend, a today ring, a selected-day sheet) | `MonthCalendarCard` has none of these: a section title outside the card, a one-line summary, narrow weekday headers, the grid (surfaceSecondary under primary at opacity 0/.25/.45/.7/1, white numbers from level 3, future cells transparent), the peak caption, the hint. Draw the component, not the look test. The gate transpiles the app's own `monthHeatmap.ts` and compares every cell. |
| The brief said "tap a day → that day's expenses"; the app does not do that in one tap | `openDayDrillDown` opens Explore Data at MONTH level narrowed to the day: one weekly bar ("Week 2", an untranslated server label) under the title "Wydatki: " with an EMPTY month (app bug: the breadcrumb's month id is undefined). The list is two more taps away (bar → week, Saturday bar → day). Show all three taps, switch the screen one 8th after each, and report the deviation. |
| A small hot object (the wallet) read orange, not white-hot | Lens blur + the quarter-res bloom mix + vignette pull a small object's peak down ~0.1. Give the hero object a core ABOVE the white point (heat + 0.03, clamped) and a contrast stretch on the field (×1.07 + 0.015), not a hotter whole scene. |
| The warm "after" palette made every warm thing the same orange (people, radiator, dog) | A brand palette that only runs brown→orange compresses the 0.4–0.75 band where all the bodies live. Give its cold end plum/aubergine (keeps the night) and spread 0.4→0.82 over deep red → orange → light peach. |
| Yoka read as a fox / a loaf, not a schnauzer | In LWIR fur is cool and thin skin warm: draw a PROFILE with a flat skull, a long straight muzzle, a jutting brow visor (cool), a squared beard block hanging onto the paws (cool, strands), a folded V ear tipping forward (warm), a cold black nose. Keep the whole head inside the frame on her beat (the sofa camera had to go to scale 0.95). Still the weakest read at feed size: a front-facing head would read more surely. |
| The son's reflection in the window looked like an alien in a chef's hat | A cool hair cap drawn ABOVE a warm head ellipse reads as a hat. Draw the hair as a larger cool mass behind the face (rim on top and sides), add warm ears and a neck. LWIR glass is a mirror, so the reflection is legitimately there. |
| Sync FAIL 168 ms on a lock beep although the readout popped on the cue | The event region was where the readout sat in an earlier camera framing. When a camera key changes, re-aim every sync region in `gen-cues.py` at where the element is NOW. Same check failed a type-on caption that starts at 0 chars on the cue — start it at ≥ 60 % typed. |
| An EN app string was written from memory ("Tap a bar to drill deeper"; en.ts says "Tap a bar to explore deeper") | The PL gate checks only the PL table. Run `gate.cjs --lang en` BEFORE the EN render, and in a chained pipeline stop on the gate's failure (`&&`), not `;` — the first EN run rendered on past the FAIL. |

## Banknote engraving (from `pod-swiatlo`)

| Symptom | Cause and fix |
|---|---|
| Sync FAIL −42 ms on a pop although it appeared exactly on the cue frame | `cues_check.py` takes the video onset as the first frame whose change exceeds 0.5 × the region's MAX change. A 60 %→100 % scale pop makes the NEXT frame the bigger change, so the onset lands one frame late. Anything that must hit a cue appears at FULL size on the cue frame (`s = 1`), with only a short life pop (≤ 0.05) or a wash after it. A progressive reveal (rosette, line glow) must finish ≥ one 8th before the cue, or the cue sees a ramp instead of a hit. |
| Sync FAIL 100–200 ms on the value / lens / sweep cues | The region was aimed at an earlier layout, or something else moved inside it before the cue (the UV sweep started at the cue but entered the region a frame early). Re-aim every region at where the element is NOW, start a sweep outside its own region, and nothing in a region may move before its cue. |
| The look test's "Rozpoznano z: paragon / wyciąg / push" chips and a green check were invented | The expense detail shows "Zapłacono: Karta · •1234" (one line, NO line at all when the method is unset) plus the source badge (Skan paragonu / Zaimportowano / Autozapis). Each source fills its OWN expense at creation — there is no "recognised from" UI. The card label is `•1234` (`cardLabelFromText`), not `•••• 1234`; BLIK infers as transfer. The gate transpiles `payment-method-text.ts` and runs it on every printed receipt/statement/push text. |
| The brief wanted the user to fix the method on a saved expense | The method cannot be edited after saving (known gap). Put the "picks it himself" gag on the receipt confirm card BEFORE saving; never show the app guessing on a faded receipt — no chip selected until the finger taps. "Nie podano" exists only as the Analytics bucket. |
| Yoka as a watermark read as a white cartoon sticker | A watermark is a tone, not a drawing: engrave her from a soft grey source at alpha 0.55 (0.28 under UV) in the paper's own cream-light, never white fill with an outline. |
| Michał's raised arm read as a flat paper strip, then as disconnected boxes | Draw the sleeve as ONE stroked path (outline 104 / cloth 96 / light 60) from shoulder to cuff, then cuff, forearm, hand and a thumb sprite on top. Separate rectangles per segment never join at feed size. |
| UV shots were too pale and the fibres looked like confetti | Grade with a lavender MULTIPLY (#5E44B8) plus a 0.32 screen gradient, then add fluorescence as `lighter` layers; fibres short, thin and sparse (≈330) with a small bloom. Exclude the phone screen from the grade with an evenodd clip. |
| The faded receipt vanished under UV | A blank paper on a violet field has no edge. Give it a drop shadow and a faint bluish own glow — it must read as "a receipt with nothing on it", not as nothing. |
| Microtext rendered as reversed gibberish | Canvas text on a path was drawn with a negative scale. Draw microprint with plain `fillText` along rows (Arial, small), never mirrored; keep must-read microprint large enough for the jeweller's loupe shot. |
| Fibres and the grade painted over the phone's black OFF screen | The clip hole must exist whenever the phone exists (`ph`), not only when it is on. |
| The burin disappeared behind the medallion and the "?" stamp was small and pale | Z-order the tool above the vignette layer; a stamped glyph is a payoff — orange, bold, ≥ 1.5× the line height. |

## Assembly manual (from instrukcja-obslugi)

- **A switched-off phone must not be a black slab.** In a print-look film an off screen drawn as real-colour black
  (#121416) became the darkest, biggest object in every frame below the live phone. Draw an off screen as PRINT: the
  phone body's ink outline plus two gloss strokes on the K plate, and only paint real colour while the screen is live.
- **A tap hand anchored to one camera leaks into the next shot.** The hand's exit (`c + 0.55 s`) ran past the cut to
  the next panel, where the same page coordinates map elsewhere, so a giant sleeve swept across panel 6. Clamp each
  hand/lens lifetime to its shot's end (and ≥ 0.25 s before the next cue in its region).
- **`clear()` exact-on-cue tolerance.** `e8(k)` is rounded to 6 decimals, the cue table to 4: `abs(d) < 1e-6` never
  matched, so a chord change exactly ON a cue was rejected as "not clear". Use `1e-3`.
- **A helper that sets `strokeStyle` poisons the next shape.** `MN.line(..., WHITE)` (the ribbon's white core) left
  the context stroking white, and the gift's bow and lid vanished (white on white). Reset ink after any white line.
- **Sync probe on a falling object.** The arm's flight crossed the landing region for 0.3 s before the cue, so the
  frame before the cue already had ≥ half the window maximum. Aim the probe where ONLY the landing burst appears (the
  floor dashes beside the impact, clear of the flight path) and drop any post-landing bounce.
- **Tap feedback must be visible to the probe.** A 6–10 % pressed tint and the show-taps dot gave a 2.0 diff — too
  faint. Pressed state ≥ 16–22 % alpha, and a press ring on share-sheet targets, gave 12–15.
- **Cast at feed size needs zoom AND furniture.** At s 1.1 on a 916-px-wide panel the figures were ~170 px tall with
  an empty top half. s 1.4 plus wall props that carry story (a calendar with 21 days crossed off = "three weeks
  later", a night window) fixed both.
- **Caption box top = y − 10.** A caption at y 292 put its label box at 282, outside the 285 feed band; the gate
  caught it. Captions at y 300; a lens under the caption starts ≥ 520.
