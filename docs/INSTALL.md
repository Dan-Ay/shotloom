# Choose the shortest setup

**Just watch.** Download Shotloom.html and open it in a modern browser with JavaScript enabled. If a phone preview shows code, open the downloaded file in the browser. Some preview services disable scripts. No hosting is required.

**Just chat.** Use New idea to make a brief, or attach DIRECTOR.md and ask the chat to follow it. No tool connection is required for text. When an assistant cannot return files, ask for one JSON code block per production or episode. Paste that block in Open project, then attach the art. A chat that cannot render images should produce a separate named prompt for every requested image.

**Install where supported.** The packaged archive contains a single shotloom directory with SKILL.md, agent metadata, reference guides, the compiler and player assets. Check the source before installing. For personal uploads follow the [official ChatGPT instructions](https://help.openai.com/en/articles/20001066-skills-in-chatgpt). Feature availability and upload permissions depend on the workspace. Select Shotloom in a supported chat, or ask for it by name. No account tier is assumed.

**Use a repository-based marketplace.** For supported workspaces, an administrator can use the [official GitHub marketplace import](https://help.openai.com/en/articles/20001504-importing-and-syncing-plugin-marketplaces-from-github) with the URL of this repository or a reviewed fork. Use the root directory. The local catalog points to plugins/shotloom and its compatibility manifest. This adds instructions and local resources. No remote tool server, access tokens, or video vendor is bundled. [OpenAI packaging reference](https://developers.openai.com/plugins/build/plugins).

For a local Codex setup with marketplace support, run `codex plugin marketplace add .` from the repository root. In the plugins browser choose Shotloom and install it. If local plugins are restricted use the plain director file. Other compatible agents can use the folder under plugins/shotloom/skills/shotloom. Consult the host for its supported locations. An app that accepts only text will need an external image tool.

## Rebuild and adapt

Use Python 3.9 or newer. The files in plugins/shotloom/skills/shotloom are the source of truth. Maintain the guides there. Run `python3 tools/build.py` from the root to refresh the portable prompt and demo. Run `python3 tools/package.py` to refresh the installable archive. Test with `python3 -m unittest discover -s tests`. The JavaScript and Python validators cover the same core constraints. Exercise both after a contract change.

For an editable project keep the JSON and its original images together. The compiler looks beside the JSON and in its media subfolder. Use unique filenames and local PNG, JPEG or WebP. The player limits individual uploads to 25 MB and the compiler limits a build to 120 MiB of images before encoding. Large HTML files use more browser memory than the compressed images. Use the compiler’s --episode option to package one installment at a time.

To share a final cut plan without code, open Export. Print to PDF, download the CSV and SRT, or download a standalone HTML file. Protect the HTML as you would a folder containing every attached image and production note. The JSON alone does not include image data. The player runs offline, displays timed text cues silently and never contacts the video provider.
