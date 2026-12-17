# Interchange and delivery

Return a JSON object. Use seconds, plain filenames, and stable IDs. Every shot has its own frame filename. All times are relative to the clip. The next shot starts exactly where the prior shot ends. Start each clip at zero. Preserve audio independent of shot boundaries. A valid example follows.

```json
{
 "version":1, "title":"Gate Five", "format":"film", "ratio":"9:16",
 "style":"Photorealistic. Cool window light, ochre jacket, wet steel.",
 "refs":[
  {"id":"ada","kind":"cast","name":"Ada","details":"32, cropped dark hair, ochre jacket","voice":"Soft and low","image":"ada.png"},
  {"id":"gate","kind":"place","name":"Departure gate","details":"West window, bench east, two metres to door","image":"gate.png"},
  {"id":"note","kind":"prop","name":"Note","details":"White card. One written face. Reverse blank.","image":"note.png"}
 ],
 "episodes":[{"number":1,"title":"The decision","clips":[{
  "title":"One word","place":"gate","seconds":5,"sound":"Distant rain, paper rustle.",
  "lines":[{"at":0.1,"end":2.4,"who":"ada","text":"I knew that handwriting.","mode":"voiceover"}],
  "shots":[
   {"at":0,"frame":"s01.jpg","camera":"50 mm chest height, locked","view":"front","action":"Ada holds the card just below her chest, eyes down.","why":"Establish the reader","refs":["ada","note"],"reading":{"reader":"ada","object":"note","visible":"back"},"state":{"note":"both hands"}},
   {"at":1.6,"frame":"s02.jpg","camera":"65 mm looking down","view":"pov","action":"Her thumbs grip the bottom corners. The word Wait is upright.","why":"Reveal content","refs":["ada","note"],"reading":{"reader":"ada","object":"note","visible":"content"},"state":{"note":"both hands"}},
   {"at":3.6,"frame":"s03.jpg","camera":"85 mm eye level, slight push","view":"profile","action":"She glances towards the door. The card stays below crop.","why":"Land the decision","refs":["ada"],"state":{"note":"both hands"}}
  ]
 }]}]
}
```

- format is film, series or ugc. ratio may be 9:16, 16:9, 1:1, 4:5 or another positive integer pair. Use one photographic style throughout. Put one film or one selected ad variant in each file, or multiple UGC variants as separate entries in episodes. For ads include segment, hook, evidence, disclosure and cta on each entry. Add overlay to an individual shot when useful. Use hypothetical examples only when clearly marked.
- For series require episodeCount and outline. Each outline row has number, title, hook, turn, exit and carry. Keep all rows even in single-episode files. episodes contains fully timed entries for all installments completed so far. Number from 1, preserve IDs when resuming. Never present missing numbers as finished. Add a checkpoint text field with decisions and work remaining.
- refs kinds are cast, place, prop and product. Give each item one unique reference ID, one independent image file and descriptive details. Tools use kind prop. Supply optional voice notes separately. Keep the character, location and each object in separate files. Never reuse a mixed image under different names. Use letters, digits, underscores or hyphens for IDs. All media filenames must be unique, flat, and end in .jpg, .jpeg, .png or .webp. Reserve each frame even when art is pending. Use names such as e03-c02-s04.jpg. Include all active character and object IDs in shot refs, including an off-camera reader when relevant. A clip supplies place separately.
- view is front, back, profile, ots, pov, edge, overhead, wide, insert or other. Lens, height, motion and eyeline belong in camera and action. Whenever a one-sided letter, phone or other opaque surface is being read, supply reading with reader and object IDs plus visible as back, edge, content or hidden. Use front for camera facing the reader, ots for the reader's shoulder, pov for the reader’s eyes, edge for a grazing view. Use hidden for reaction crops. Break a turn to show someone else into its own shot after reading ends.
- state maps object IDs to exact current holder, hand and condition as a compact string. Persist until changed. On change add change as an object mapping the changed ID to the visible transfer or cause. For same-scene camera moves add axis as left, right or neutral. Give bridge as text explaining a deliberate reversal. A new location resets camera side. Use optional review as checked or fix only after inspecting actual images. Use optional note for corrections.
- Each spoken line needs a cast ID, exact text, local at and end, and mode such as on camera, off screen or voiceover. Use [] for silence. Do not split dialogue at camera cuts. Sound design lives in sound. Extend a clip or tighten a line if it cannot be acted naturally.
- Run python3 scripts/studio.py check /path/project.json. Then run python3 scripts/studio.py pack /path/project.json /path/playback.html with image files next to JSON or in a sibling media folder. Use --strict for an illustrated delivery. Use python3 scripts/studio.py export /path/project.json /path/new-folder for shot CSV, captions, separate reference prompts, shot prompts and a status record. Use --episode 2 on pack or export for one installment. Existing files are protected. The player supports direct paste, image import by filename, individual image replacement, reviewing and downloading an updated self-contained copy. Save downloads before closing.
- For motion, give the approved start image and next action, duration, camera path, verbatim speech and ambience. Lock identities and wardrobe. Keep still prompts free of future actions. Use the matching approved still at each cut. Set exact times and carry state. A per-shot generation includes overlapping audio only as an edit cue. Record a continuous voice track once when speech bridges sources. Never promise consistent voices without working reference support.
- For a portable silent MP4 of the actual timed stills, run python3 scripts/preview.py /path/project.json /path/preview.mp4 when FFmpeg with libx264 and libass is installed and a preview is requested. Pick one episode with --episode NUMBER. Dialogue appears as captions unless --no-captions is used. The preview rounds cuts to 1/20 second, contains no synthesized speech or animation, and requires the individual frame files. Only run this after art is in place. Always keep the original HTML player available.
