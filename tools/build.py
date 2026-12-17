"""Rebuild Shotloom.html and the portable chat brief with the Python standard library."""
import sys
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/"plugins/shotloom/skills/shotloom/scripts"))
import studio
def load(file):
    value=json.loads((root/"examples"/file).read_text(encoding="utf8"))
    studio.inspect(value)
    return value
if __name__=="__main__":
    demo=load("last-ferry.json")
    art=studio.load_media(demo, root/"examples")
    assert len(art)==len(studio.filelist(demo))
    plans=[load("series.json"),load("ugc.json")]
    token='<script type="application/json" id="examples">[]</script>'
    template=studio.build(demo,art)
    assert template.count(token)==1
    page=template.replace(token,token.replace("[]",studio.safejs(plans)))
    (root/"Shotloom.html").write_text(page,encoding="utf8")
    (root/"DIRECTOR.md").write_text(studio.director()+"\n",encoding="utf8")
    print("Built Shotloom.html and DIRECTOR.md")
