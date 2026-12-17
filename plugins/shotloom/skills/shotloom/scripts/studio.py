"""Shotloom 1.0 • local storyboard compiler. Python 3.9+, standard library only."""
import argparse
import base64
import csv
import html
import hashlib
import json
import math
import re
import sys
from pathlib import Path

HOME = Path(__file__).resolve().parents[1]
ASSETS = HOME / "assets"
VIEWS = "front back profile ots pov edge overhead wide insert other".split()
FACES = {"front": ["back", "hidden"], "pov": ["content", "hidden"],
         "ots": ["content", "hidden"], "edge": ["edge", "hidden"]}
MEDIA = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9_.-]{0,120}\.(?:jpeg|jpg|png|webp)", re.I)
def require(test, msg):
    if not test:
        raise ValueError(msg)

def fields(obj, names, at):
    for key in names.split():
        require(isinstance(obj.get(key), str) and obj[key].strip(), f"{at} needs {key}")

def positive(x, zero=False):
    return type(x) in (float, int) and math.isfinite(x) and (x >= 0 if zero else x > 0)

def inspect(p):
    fields(p, "title style ratio format", "Project")
    require(p.get("version")==1 and p["format"] in ("series","film","ugc"), "Expected v1 series, film or ugc")
    require(re.fullmatch("[1-9][0-9]{0,3}:[1-9][0-9]{0,3}",p["ratio"]), "Use a ratio like 9:16")
    refs, names, nums, warnings = {}, set(), set(), []
    def add(name):
        require(MEDIA.fullmatch(name) and name.lower() not in names, f"Unsafe or duplicate filename {name}")
        names.add(name.lower())
    for ref in p["refs"]:
        fields(ref,"id kind name details image","Reference")
        rid=ref["id"]
        require(re.fullmatch("[A-Za-z0-9_-]+",rid) and rid not in refs and ref["kind"] in
                ("cast","prop","product","place"),f"Check reference {rid}")
        refs[rid]=ref["kind"]
        add(ref["image"])
    total=p.get("episodeCount")
    if p["format"]=="series":
        require(type(total)==int and 0<total<=10000, "Set episodeCount")
        require([x["number"] for x in p["outline"]]==list(range(1,total+1)), "Outline every episode in order")
        for row in p["outline"]:
            fields(row, "title hook turn exit carry", f"Outline {row['number']}")
    require(isinstance(p["episodes"],list) and p["episodes"],"Add a timed episode, film or ad")
    for ep in p["episodes"]:
        n=ep["number"]
        require(type(n)==int and n>0 and n not in nums and (p["format"]!="series" or n<=total),"Check episode numbers")
        nums.add(n)
        fields(ep,"title",f"Part {n}")
        if p["format"]=="ugc":
            fields(ep,"segment hook evidence disclosure cta",f"Ad {n}")
        require(ep["clips"],f"Part {n} has no clips")
        state,axis,place={},None,None
        for ci,c in enumerate(ep["clips"],1):
            loc=f"E{n} C{ci}"
            fields(c,"title place sound", loc)
            if place!=c["place"]:
                axis=None
            place=c["place"]
            require(refs.get(place)=="place" and positive(c["seconds"]),loc+" needs a place and duration")
            require(isinstance(c["lines"],list),loc+" needs lines, even if []")
            for line in c["lines"]:
                fields(line,"who text mode",loc)
                require(refs.get(line["who"])=="cast" and positive(line["at"],True) and positive(line["end"])
                        and line["at"]<line["end"]<=c["seconds"],loc+" check speaker and line times")
                if len(line["text"].split())>3.4*(line["end"]-line["at"])+1:
                    warnings.append(loc+" rehearse the fast line")
            shots=c["shots"]
            require(shots and shots[0]["at"]==0,loc+" first shot must start at 0")
            prev=-1
            for si,s in enumerate(shots,1):
                tag=f"{loc} S{si}"
                fields(s,"frame camera view action why",tag)
                add(s["frame"])
                require(s["view"] in VIEWS and positive(s["at"],True) and prev<s["at"]<c["seconds"],tag+" check angle or cut time")
                prev=s["at"]
                require(isinstance(s["refs"],list) and all(x in refs for x in s["refs"]),tag+" unknown active reference")
                r=s.get("reading")
                if r:
                    require(refs.get(r["reader"])=="cast" and refs.get(r["object"]) in ("product","prop")
                            and {r["reader"],r["object"]}.issubset(s["refs"]),tag+" check reader and object")
                    require(r["visible"] in FACES.get(s["view"],["back","content","edge","hidden"]),
                            tag+" impossible reading angle. Show the reverse from the front, or cut to the reader's POV.")
                for k,v in s.get("state",{}).items():
                    require(k in refs and isinstance(v,str) and v.strip(), tag+" check state")
                    require(k not in state or state[k]==v or str(s.get("change",{}).get(k,"")).strip(),
                            tag+" explain the state change for "+k)
                    state[k]=v
                if "axis" in s:
                    new=s["axis"]
                    require(new in ["neutral","left","right"],tag+" bad axis")
                    require(not axis or axis==new or "neutral" in [axis,new] or str(s.get("bridge","")).strip(),tag+" unmotivated axis reversal")
                    axis=new
                if s.get("review")=="fix":
                    warnings.append(tag+" flagged for correction")
    if p["format"]=="series" and len(nums)<total:
        warnings.append(f"{len(nums)} of {total} episodes timed. Remaining numbers: "+", ".join(map(str, sorted(set(range(1,total+1))-nums))))
    return warnings

def filelist(p):
    return [r["image"] for r in p["refs"]]+[s["frame"] for e in p["episodes"] for c in e["clips"] for s in c["shots"]]

def load_media(p,root):
    items={}
    ref_names={r["image"] for r in p["refs"]}
    subjects={}
    size=0
    for name in filelist(p):
        for path in (root/"media"/name, root/name):
            if not path.is_file():
                continue
            require(path.resolve().parent in (root,root/"media"),"Do not link outside the project")
            size+=path.stat().st_size
            require(size<=120*1024*1024,"Over 120 MiB. Compress images or pack a single episode")
            data=path.read_bytes()
            fmt=("png" if data.startswith(b"\x89PNG\r\n\x1a\n") else "jpeg" if data.startswith(b"\xff\xd8\xff")
                 else "webp" if data[:4]==b"RIFF" and data[8:12]==b"WEBP" else None)
            require(fmt, "Invalid image "+name)
            if name in ref_names:
                digest=hashlib.sha256(data).digest()
                require(digest not in subjects, f"Duplicate reference files {name} and {subjects.get(digest)}. Use a separate picture for each subject.")
                subjects[digest]=name
            items[name]="data:image/"+fmt+";base64,"+base64.b64encode(data).decode()
            break
    return items

def safejs(obj):
    return json.dumps(obj,ensure_ascii=True,separators=(",",":"),allow_nan=False).replace("<",r"\u003c").replace(">",r"\u003e").replace("&",r"\u0026")

def director():
    files=[HOME/"SKILL.md"]+[HOME/"references"/(n+".md") for n in ("directing","continuity","format")]
    return "\n\n".join(x.read_text(encoding="utf8").strip() for x in files)

def rules():
    return json.loads((ASSETS/"references.json").read_text(encoding="utf8"))

def build(p,images):
    page=(ASSETS/"player.html").read_text(encoding="utf8")
    for marker,file in [("__CSS__","studio.css"),("__JS__","studio.js")]:
        page=page.replace(marker,(ASSETS/file).read_text(encoding="utf8"))
    page=page.replace("__RULES__",safejs(rules()))
    page=page.replace("__GUIDE__",safejs(director()))
    return page.replace("__DATA__",safejs(dict(project=p,images=images)))

def stamp(seconds):
    ms=round(seconds*1000)
    return f"{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}"

def clean(val):
    text=str(val)
    return "'"+text if text.lstrip().startswith(("=","+","-","@")) else text

def export(p,folder):
    folder.mkdir(parents=True,exist_ok=False)
    records=[]
    prompts=folder/"reference-prompts"
    prompts.mkdir()
    styles=rules()
    for i,ref in enumerate(p["refs"],1):
        msg=f"{styles[ref['kind']]}\n\n{ref['name']} — {ref['details']}\n\nDeliver one independent image file named {ref['image']}.\n"
        (prompts/f"{i:02}-{ref['kind']}-{ref['id'][:60]}.txt").write_text(msg,encoding="utf8")
    refs={r["id"]:r for r in p["refs"]}
    for ep in p["episodes"]:
        tag="E%02d"%ep["number"]
        lines,notes,shots=[],[],[]
        cursor=0
        for ci,c in enumerate(ep["clips"],1):
            notes.extend([f"\n{tag} / Clip {ci} / {c['title']} / {c['seconds']}s / {p['ratio']}",p["style"],
                          "Place — "+refs[c["place"]]["details"], "Sound — "+c["sound"]])
            for line in c["lines"]:
                speaker=refs[line["who"]]
                text=speaker["name"]+" — "+line["text"]
                lines.append((cursor+line["at"],cursor+line["end"],text))
                notes.append(f"{line['at']}–{line['end']}s {line['mode']} / {speaker.get('voice','')} / {text}")
            for i,s in enumerate(c["shots"]):
                end=c["shots"][i+1]["at"] if i+1<len(c["shots"]) else c["seconds"]
                detail=" | ".join(f"{refs[k]['name']} ({refs[k]['image']}) — {refs[k]['details']}" for k in s["refs"]+[c["place"]])
                face=s.get("reading",{}).get("visible","")
                state=json.dumps(s.get("state",{}),ensure_ascii=False)
                act=f"{s['view']} / {s['camera']} / {s['action']}"
                if face:
                    act+=" / Reader-facing surface. Audience sees "+face+"."
                change=" ".join(s.get("change",{}).values())
                notes.extend([f"\n{s['at']}–{end}s / {s['frame']} / {s['why']}",detail,
                              f"Still — {p['ratio']}, {p['style']} One real scene. Keep character sheet layouts and body crops out of the shot. {act} State {state}",
                              f"Motion — start from {s['frame']}, {end-s['at']:.3f}s. {act} {change} {s.get('bridge','')} Keep contact, scale and screen direction. Carry audio across cuts.",
                              "Overlay in edit — "+s.get("overlay","none")])
                shots.append([ci,i+1,stamp(cursor+s["at"]),stamp(cursor+end),s["frame"],act,s["why"],detail,state,change,s.get("overlay",""),s.get("review","draft"),s.get("note","")])
            cursor+=c["seconds"]
        with (folder/(tag+"-shots.csv")).open("x",encoding="utf-8-sig",newline="") as f:
            w=csv.writer(f)
            w.writerow("clip shot in out frame action motivation references state change overlay review note".split())
            w.writerows([clean(v) for v in row] for row in shots)
        captions="\n\n".join(f"{i}\n{stamp(a)} --> {stamp(b)}\n{html.escape(t)}" for i,(a,b,t) in enumerate(sorted(lines),1))
        (folder/(tag+".srt")).write_text(captions+"\n",encoding="utf8")
        (folder/(tag+"-direction.txt")).write_text("\n".join(notes),encoding="utf8")
        records.append({"number":ep["number"],"seconds":round(cursor,3),"shots":len(shots)})
    (folder/"progress.json").write_text(json.dumps({"timed":records,"outline":p.get("outline",[]),"checkpoint":p.get("checkpoint","")},indent=2,ensure_ascii=False),encoding="utf8")

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("mode",choices=("check","pack","export"))
    ap.add_argument("source",type=Path)
    ap.add_argument("dest",type=Path,nargs="?")
    ap.add_argument("--episode",type=int)
    ap.add_argument("--strict",action="store_true",help="Require images and no frames marked fix")
    a=ap.parse_args()
    p=json.loads(a.source.read_text(encoding="utf-8-sig"))
    inspect(p)
    if a.episode is not None:
        p["episodes"]=[ep for ep in p["episodes"] if ep["number"]==a.episode]
    warnings=inspect(p)
    images=load_media(p,a.source.resolve().parent)
    missing=[n for n in filelist(p) if n not in images]
    print(len(p["episodes"]),"timed part(s) |",len(images),"images |",len(missing),"missing")
    if missing:
        print("Missing:",", ".join(missing[:12]))
    for w in warnings:
        print("Review:",w)
    if a.strict:
        require(not missing and not any("flagged for correction" in w for w in warnings),"Finish illustration and resolve flagged frames first")
    if a.mode=="check":
        return
    require(a.dest is not None and not a.dest.exists(),"Choose a new output path")
    if a.mode=="pack":
        with a.dest.open("x",encoding="utf8") as f:
            f.write(build(p,images))
    else:
        export(p,a.dest)
    print(a.dest)

if __name__=="__main__":
    try:
        main()
    except (KeyError,TypeError,ValueError,IndexError,AttributeError,OSError) as err:
        sys.exit("Check project — "+str(err))
