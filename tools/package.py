"""Build an uploadable, self-contained director archive from reviewed source."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo
root=Path(__file__).resolve().parents[1]
src=root/'plugins/shotloom/skills'
with ZipFile(root/'shotloom-skill.zip','w') as out:
    for f in sorted((src/'shotloom').rglob('*')):
        if f.is_file() and not f.is_symlink() and f.suffix in {'.md','.yaml','.js','.css','.html','.py','.json'}:
            name=f.relative_to(src).as_posix()
            out.writestr(ZipInfo(name,(2026,12,17,0,0,0)),f.read_bytes(),compress_type=ZIP_DEFLATED)
with ZipFile(root/'shotloom-skill.zip') as archive:
    assert archive.testzip() is None and 'shotloom/SKILL.md' in archive.namelist()
    print(len(archive.namelist()),'files packaged')
