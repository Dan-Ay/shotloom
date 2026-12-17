import tempfile
import sys
from pathlib import Path
import json
import unittest
import copy
import subprocess

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"plugins/shotloom/skills/shotloom/scripts"))
import studio
def example(name='last-ferry'):
    return json.loads((ROOT/"examples"/(name+'.json')).read_text(encoding='utf8'))

class Tests(unittest.TestCase):
    def setUp(self):
        self.p=example()
        self.c=self.p['episodes'][0]['clips'][0]
        self.s=self.c['shots']
    def test_examples(self):
        for k in ['last-ferry','series','ugc']:
            studio.inspect(example(k))
        self.assertEqual(len(example('series')['outline']),30)
        self.assertEqual(len(example('ugc')['concepts']),3)
        self.assertEqual(len(studio.load_media(self.p,ROOT/'examples')),9)
    def test_letter(self):
        self.s[0]['reading']['visible']='content'
        with self.assertRaisesRegex(ValueError,'reading angle'):
            studio.inspect(self.p)
    def test_phone(self):
        self.p['refs'][2]['name']='Phone'
        self.s[2]['reading']['visible']='back'
        with self.assertRaisesRegex(ValueError,'reading angle'):
            studio.inspect(self.p)
    def test_jump(self):
        self.s[1]['state']['card']='In right pocket'
        with self.assertRaisesRegex(ValueError,'state change'):
            studio.inspect(self.p)
    def test_axis(self):
        self.s[1]['axis']='right'
        with self.assertRaisesRegex(ValueError,'axis'):
            studio.inspect(self.p)
        self.s[1]['bridge']='Tracking shot crosses the line in view.'
        studio.inspect(self.p)
    def test_order(self):
        for n in (1.65,0,5,8,-1,float('nan')):
            self.s[2]['at']=n
            with self.assertRaises(ValueError):
                studio.inspect(self.p)
    def test_schedule(self):
        self.c['lines'][0]['end']=5.1
        with self.assertRaises(ValueError):
            studio.inspect(self.p)
    def test_frame_names(self):
        for n in ('../secret.jpg','01.jpg','MARA.PNG','https://x.org/a.png','file.svg'):
            self.s[1]['frame']=n
            with self.assertRaises(ValueError):
                studio.inspect(self.p)
    def test_missing_reference(self):
        self.s[0]['refs']=['wrong']
        with self.assertRaises(ValueError):
            studio.inspect(self.p)
    def test_outline(self):
        s=example('series')
        s['outline'].pop()
        with self.assertRaises(ValueError):
            studio.inspect(s)
    def test_standalone_reference_files(self):
        with tempfile.TemporaryDirectory() as temp:
            folder=Path(temp)
            payload=(ROOT/'examples/media/card.jpg').read_bytes()
            for name in ['card.jpg','pier.jpg']:
                (folder/name).write_bytes(payload)
            with self.assertRaisesRegex(ValueError,'Duplicate reference'):
                studio.load_media(self.p,folder)
    def test_reference_prompts(self):
        with tempfile.TemporaryDirectory() as temp:
            folder=Path(temp)/'export'
            studio.export(self.p,folder)
            refs=sorted((folder/'reference-prompts').glob('*.txt'))
            self.assertEqual(len(refs),3)
            cast,place,prop=[f.read_text(encoding='utf8') for f in refs]
            self.assertIn('both natural hands',cast)
            self.assertIn('crown of the head',cast)
            self.assertNotIn('Atlantic pier',cast)
            self.assertIn('pier.jpg',place)
            self.assertIn('card.jpg',prop)
            self.assertNotIn('Mara',prop+place)
    def test_30_parts(self):
        s=example('series')
        s['episodes']=[dict(copy.deepcopy(s['episodes'][0]),number=i) for i in range(1,31)]
        for e in s['episodes']:
            for c in e['clips']:
                for f in c['shots']:
                    f['frame']=str(e['number'])+'-'+f['frame']
        studio.inspect(s)
        self.assertIn('Shotloom',studio.build(s,{}))
    def test_data_escaping(self):
        self.p['title']='</script><script>alert(1)</script>'
        self.assertNotIn(self.p['title'],studio.build(self.p,{}))
        self.assertEqual(studio.clean(' =SUM()'),"' =SUM()")
    def test_export(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)/'out'
            studio.export(self.p,root)
            self.assertIn('00:00:07,350',(root/'E01.srt').read_text(encoding='utf8'))
            self.assertEqual(json.loads((root/'progress.json').read_text())['timed'][0]['shots'],6)
            self.assertIn('Stay.',(root/'E01-direction.txt').read_text(encoding='utf8'))
            with self.assertRaises(FileExistsError):
                studio.export(self.p,root)
    def test_strict(self):
        with tempfile.TemporaryDirectory() as tmp:
            source=Path(tmp)/'draft.json'
            source.write_text(json.dumps(self.p))
            output=Path(tmp)/'out.html'
            run=subprocess.run([sys.executable,studio.__file__,'pack',str(source),str(output),'--strict'],capture_output=True)
            self.assertNotEqual(run.returncode,0)
            self.assertFalse(output.exists())

if __name__=='__main__':
    unittest.main()
