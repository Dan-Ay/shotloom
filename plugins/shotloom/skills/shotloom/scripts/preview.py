"""Export the selected storyboard's stills as an optional silent MP4 with dialogue captions."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True
import studio

def make_preview(source, destination, number, captions):
    ffmpeg = shutil.which('ffmpeg')
    studio.require(ffmpeg, 'Install FFmpeg with libx264 and libass or use the HTML player.')
    studio.require(destination.suffix.lower() == '.mp4' and not destination.exists(), 'Choose a new MP4 filename.')
    p = json.loads(source.read_text(encoding='utf-8-sig'))
    studio.inspect(p)
    parts = [e for e in p['episodes'] if number is None or e['number'] == number]
    studio.require(len(parts) == 1, 'Choose one available episode or ad with --episode NUMBER.')
    p['episodes'] = parts
    episode = parts[0]
    x, y = [int(k) for k in p['ratio'].split(':')]
    studio.require(1/4 <= x/y <= 4, 'Use a standard film or social aspect ratio.')
    w, h = (720, round(360*y/x)*2) if x <= y else (round(360*x/y)*2, 720)
    root = source.resolve().parent
    fps = 20
    with tempfile.TemporaryDirectory() as directory:
        tmp = Path(directory)
        cuts, lines, elapsed, total = [], [], 0, 0
        for clip in episode['clips']:
            for shot in clip['shots']:
                name = shot['frame']
                paths = (root/'media'/name, root/name)
                image = next((f for f in paths if f.is_file()), None)
                studio.require(image and image.resolve().parent in (root,root/'media'), 'Missing or external frame '+name)
                studio.require(shot.get('review') != 'fix', 'Resolve the correction on '+name)
                cuts.append((round((elapsed+shot['at'])*fps), image))
            for line in clip['lines']:
                msg = ' '.join(line['text'].split()).replace('<','&lt;').replace('>','&gt;')
                start, end = studio.stamp(elapsed+line['at']), studio.stamp(elapsed+line['end'])
                lines.append(f'{len(lines)+1}\n{start} --> {end}\n{msg}\n')
            elapsed += clip['seconds']
        total = round(elapsed*fps)
        # Encode each still for its exact number of frames, rounding absolute cut times only once.
        segments = []
        for i, (first, image) in enumerate(cuts):
            last = cuts[i+1][0] if i+1 < len(cuts) else total
            studio.require(last>first,'A shot is shorter than a preview frame.')
            segment = f'part{i:05d}.mkv'
            filters = f'scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p'
            subprocess.run([ffmpeg,'-v','error','-nostdin','-n','-loop','1','-framerate',str(fps),'-i',str(image.resolve()),
                            '-frames:v',str(last-first),'-vf',filters,'-an','-c:v','libx264','-preset','fast',
                            '-crf','12','-tune','stillimage','-bf','0',segment],cwd=tmp,check=True)
            segments.append('file '+segment)
        (tmp/'cuts.txt').write_text('\n'.join(segments)+'\n',encoding='utf8')
        args = [ffmpeg,'-v','error','-nostdin','-n','-f','concat','-safe','1','-i','cuts.txt','-an']
        if captions and lines:
            (tmp/'dialogue.srt').write_text('\n'.join(lines),encoding='utf8')
            size = 12 if x<y else 16
            filters = f"subtitles=dialogue.srt:force_style='FontName=DejaVu Sans,FontSize={size},Outline=0.9,Shadow=0.3,Alignment=2,MarginV=30,MarginL=8,MarginR=8'"
            args += ['-vf',filters,'-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p']
        else:
            args += ['-c:v','copy']
        subprocess.run(args+['-movflags','+faststart','preview.mp4'],cwd=tmp,check=True)
        with (tmp/'preview.mp4').open('rb') as src, destination.open('xb') as dest:
            shutil.copyfileobj(src,dest)
    print(f'{len(cuts)} shots, {total/fps:g} seconds, silent preview saved to {destination}')

if __name__=='__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('project',type=Path)
    cli.add_argument('output',type=Path)
    cli.add_argument('--episode',type=int)
    cli.add_argument('--no-captions',action='store_true')
    args = cli.parse_args()
    try:
        make_preview(args.project,args.output,args.episode,not args.no_captions)
    except (OSError,ValueError,TypeError,KeyError,AttributeError,IndexError,subprocess.CalledProcessError) as err:
        sys.exit('Preview failed — '+str(err))
