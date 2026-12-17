# Shotloom

**See your story cut together before you pay to render it.** Bring a line of dialogue, a short film idea or a product. Your AI chat directs the work, and Shotloom plays the still frames on a real timeline.

![The Last Ferry, a timed Shotloom storyboard with six camera angles](docs/preview.jpg)

## Try it in a minute

1. Download [Shotloom.html](Shotloom.html) with the file’s **Download raw file** button, or download the repository ZIP from **Code** and extract it. Open the HTML file in a browser. No account, server, model key or installation is needed for the player.
2. Press **Play**. In *The Last Ferry*, the camera sees the blank back of a card, moves to the reader’s hand, then reveals the handwritten word from her viewpoint. Three angles fit into the first five seconds. The second clip plays automatically. The two lines of internal dialogue appear as text. [Play the silent MP4 preview](examples/last-ferry.mp4) if HTML playback is unavailable.
3. Open **References** and choose **Characters**, **Locations** or **Props & tools**. **Download image** saves just the selected image. The character has one visible face, a clothed standing front view with both hands and a complete back view including hair and heels. Each place and each item has its own file. Use **Review frame** to flag a correction. Open **Shot prompts** for either one angle or the complete clip. **Download this frame** gives you the still for that cut.
4. Choose **New idea**. Select **Series**, **Short film** or **UGC ad**, type a sentence, set the duration and framing and copy the director brief into your AI chat. You can also download it as a text attachment.
5. Ask the chat for the story first, then the reference images and timed project. If the chat can run the included compiler it can return the player directly. Otherwise open **Open project**, paste its JSON and click **Open plan**. Match your image files by filename in **References**. You can also replace any single frame manually.
6. Watch the result. **Export → Standalone HTML** saves a new portable copy including the attached images and notes. Keep your original images separately. **Editable JSON** saves only the plan and image filenames. Changes live in memory until exported.

Use Space to play or pause, arrow keys to step, or select individual frames, clip titles or playback speed. Use **Open project** to load the 30-episode or ad examples. Use **Details** to inspect the season outline, ad concepts and review status. Long series work best as one illustrated file per episode.

## What a creator receives

Someone types “At the pier, a woman opens a note from the person who just boarded the last ferry.” The director asks about length, framing and the emotion to leave behind. Here the choice is an eleven-second vertical short film about keeping a promise.

- [Mara](examples/media/mara.png) has a white studio sheet. Her outfit is worn on the same person in both standing views. Only the portrait shows her face.
- [The pier](examples/media/pier.jpg) shows the location in both directions.
- [The card](examples/media/card.jpg) shows its written face and blank reverse.
- [The storyboard](examples/last-ferry.json) binds those independent files to six shots. From the front, Mara can read the card and the audience sees the blank back. When the camera switches to her point of view, the audience can read the word.
- The player offers independent image downloads, clip prompts, shot prompts, a printable board, a shot list and subtitles. The compiler also writes one text prompt per reference under reference-prompts.

## Bring it to a chat

| Your setup | Start here |
| --- | --- |
| A chat that can read text or Markdown | Upload [DIRECTOR.md](DIRECTOR.md) or paste its contents, then say “Follow Shotloom. Ask me for my idea first.” This works without GitHub access. |
| A chat that can read this repository | Ask it to read DIRECTOR.md and use the workflow for your idea. If it cannot access the file, use the download above. Connecting GitHub alone does not install the director. |
| A compatible agent with a personal instructions directory | Copy the [shotloom folder](plugins/shotloom/skills/shotloom) into the agent’s supported skills directory, retaining SKILL.md and its sibling folders. Follow the host’s installation and review process. |
| ChatGPT with uploads enabled in Skills | Download [shotloom-skill.zip](shotloom-skill.zip), review its contents, and use **Skills → Add → Upload from your computer** where available. If the option is missing, use DIRECTOR.md. |
| OpenAI workspace administrator or compatible desktop installation | This repository includes a [marketplace catalog](.agents/plugins/marketplace.json) and [plugin manifest](plugins/shotloom/.codex-plugin/plugin.json). See [setup details](docs/INSTALL.md). The package is independent of any public plugin directory listing. |

The host model does the creative writing. An image-capable chat can make photographs and reference sheets. A text-only chat produces prompts and a structured plan. Running the offline player sends no story, image or credentials to a network service. Pasting material into an AI service shares it with that service. Do not include confidential material in a public fork.

## Three ways to begin

- **Series** — “A Lagos tailor finds her aunt’s name sewn inside the dress that made her mother famous. Outline 30 episodes in 9:16. Map every payoff and ask before making images.”
- **Short film** — “A woman finds a note as the last ferry leaves. Give me a complete eleven-second film. Let us read the note only through her eyes.”
- **UGC ad** — “A travel case has two cable loops and a mesh pocket. Find three audiences and two hooks per audience. Show the product in use. Build a 30-second ad for hotel guests.”

| Included project | What is complete | What remains |
| --- | --- | --- |
| [The Last Ferry](examples/last-ferry.json) | Six original AI-generated stills, three reference sheets, two clips, eleven seconds | A film render and sound recording are optional |
| [The Inside Label](examples/series.json) | Thirty distinct episode outlines and nine shots across the first two 15-second episodes | Fourteen initial image slots are empty. Episodes 3–30 need shot planning |
| [One Empty Loop](examples/ugc.json) | Three audience angles, six hooks and two timed scripts of 30 and 15 seconds | Twenty-two image slots are empty. Product and brand are hypothetical |

## How the camera rules work

Specify the position of the camera relative to the reader, who owns the item and what the camera sees. A reader-facing camera cannot see writing through an opaque card. A cut to their point of view can. A changing grip needs an explanation. The same applies to a phone or an object passed across a table.

The validator checks the structured descriptions. It catches inconsistent reading surfaces, missing references, timeline errors, unmotivated axis changes and unexplained recorded changes of state. These checks depend on the supplied fields. It cannot see a sixth finger or spot an image model that ignored the prompt. Inspect every frame, record fixes, then watch the cuts in real time. [See the directing checklist](plugins/shotloom/skills/shotloom/references/continuity.md).

## When the board is approved

Review the one-shot or multi-shot directions and the cut list. Choose a video tool that supports the necessary framing, timing, references and voices. If the chat offers an appropriate generator, connect it through that platform after review. Otherwise export the directions, original stills and captions for another tool. Use one prompt per angle if it cannot make timed cuts. Trim external clips to the shot list and keep speech continuous across the edit.

The player never submits a render. Its optional calculation multiplies seconds by a rate you supply. Check live pricing, minimum durations, quotas and account access separately. Confirm scope and cost before generating. Keep a record of a job ID before retrying a failed or uncertain submission.

## For builders

Python 3.9+ with its standard library is sufficient. From the extracted repository root run

```sh
python3 tools/build.py
python3 -m unittest discover -s tests
python3 plugins/shotloom/skills/shotloom/scripts/studio.py check examples/series.json
python3 plugins/shotloom/skills/shotloom/scripts/studio.py pack examples/last-ferry.json my-board.html --strict
python3 plugins/shotloom/skills/shotloom/scripts/studio.py export examples/last-ferry.json my-shoot
```

For an optional silent, captioned video preview install FFmpeg with libx264 and libass. Run `python3 plugins/shotloom/skills/shotloom/scripts/preview.py examples/last-ferry.json preview.mp4`. The export displays each still for its planned duration, rounded to the closest 1/20 second. It preserves the stance and framing in the image. It does not synthesize speech or motion.

The compiler protects existing output paths. Use a new name for each revision. The build script rewrites the bundled demo and DIRECTOR.md. For the optional offline browser tests install Playwright and its Chromium runtime and run `node tests/browser.cjs`. Set CHROMIUM_PATH for a local Chromium executable. The browser tests cover import, file attachments, planning, playback, mobile, export and reopening.

Read [the data contract](plugins/shotloom/skills/shotloom/references/format.md), [installation and packaging](docs/INSTALL.md), and [how this compares with other projects](docs/COMPARISON.md). The source is under the [MIT license](LICENSE). Example pictures are original generated illustrations released for reuse with this project. The people, brands and stories in the examples are fictional. You keep your own inputs and are responsible for rights to material you bring.
