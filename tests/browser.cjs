// Run with Playwright and Chromium. No network needed.
const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
const path=require('node:path');
const os=require('node:os');
const {pathToFileURL}=require('node:url');
const root=path.join(__dirname,'..');
(async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'shotloom-'));
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const p=await b.newPage({viewport:{width:1300,height:880},offline:true});
  const errors=[];p.setDefaultTimeout(3500);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('dialog',d=>d.accept());
  const click=q=>p.locator(q).click();
  const content=q=>p.locator(q).textContent();
  const button=t=>p.getByRole('button',{name:t,exact:true}).click();
  const load=()=>p.goto(pathToFileURL(path.join(root,'Shotloom.html')).href);
  await load();
  assert.equal(await p.locator('#strip img').count(),6);
  assert.equal(await p.locator('#clips button').count(),2);
  assert.match(await content('#continuity'),/Blank reverse/);
  await click('#next');await click('#next');
  assert.match(await content('#continuity'),/Content visible/);
  await click('#prev');assert.match(await content('#words'),/whole year/);
  await click('#play');await p.waitForTimeout(3600);await click('#play');
  assert.match(await content('#shot'),/Clip 02/);
  await click('#clips button:first-child');assert.match(await content('#clock'),/^00:00/);
  await click('#ref');
  for(const [label,name] of [['Characters','mara.png'],['Locations','pier.jpg'],['Props & tools','card.jpg']]){
    await button(label);
    assert.equal(await p.locator('#body img').count(),1);
    assert.equal(await content('.reference-heading .pill'),name);
    const pending=p.waitForEvent('download');await button('Download image');
    const dl=await pending;
    assert.equal(dl.suggestedFilename(),name);
    assert.deepEqual(await fs.readFile(await dl.path()),await fs.readFile(path.join(root,'examples/media',name)));
  }
  await button('Locations');
  const replaceReference=p.waitForEvent('filechooser');
  await button('Replace image');
  await (await replaceReference).setFiles(path.join(root,'examples/media/06.jpg'));
  await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Loaded 1 image'));
  for(const [label,name] of [['Characters','mara.png'],['Locations','06.jpg'],['Props & tools','card.jpg']]){
    await button(label);
    const pending=p.waitForEvent('download');await button('Download image');
    const dl=await pending;
    assert.deepEqual(await fs.readFile(await dl.path()),await fs.readFile(path.join(root,'examples/media',name)));
  }
  await click('#close');
  await load();
  await click('#review');await p.locator('#body textarea').fill('Check thumb against paper.');await button('Request correction');
  await click('#prompt');
  const frameDownload=p.waitForEvent('download');await button('Download this frame');
  assert.equal((await frameDownload).suggestedFilename(),'01.jpg');
  assert.match(await p.locator('#body textarea').first().inputValue(),/Check thumb against paper/);
  await click('#close');
  await click('#save');
  await p.locator('#body input').fill('0.15');assert.match(await content('#body'),/1.65 credits/);
  for(const [name,expected] of [['Shot list CSV','01.jpg'],['Captions SRT','00:00:07,350'],['Per shot','MOTION'],['Per clip','CUTS']]){
    const pending=p.waitForEvent('download');await button(name);
    const doc=await pending;
    assert.ok((await fs.readFile(await doc.path(),'utf8')).includes(expected));
  }
  const download=p.waitForEvent('download');await button('Standalone HTML');
  const file=path.join(tmp,'board.html');await (await download).saveAs(file);
  await p.goto(pathToFileURL(file).href);assert.match(await content('#review'),/Needs work/);
  assert.equal(await p.locator('#strip img').count(),6);
  await load();
  await click('#start');await button('UGC ad');
  await p.locator('#body textarea').first().fill('Three pitches for a camera strap');
  await button('Create director brief →');
  const brief=await p.locator('#body textarea').inputValue();
  assert.ok(brief.includes('30 seconds')&&brief.includes('camera strap')&&brief.includes('reading'));
  await click('#close');
  for(const label of ['30-part series','UGC ads']){
    await click('#load');await button(label);await button('Open plan');
    assert.equal(await p.locator('#part option').count(),2);
    await p.selectOption('#part','1');assert.equal(await p.locator('#part').inputValue(),'1');
    await click('#progress');assert.ok((await content('#body')).length>300);await click('#close');
  }
  await load();
  await click('#load');await button('Edit current plan');
  const t=p.locator('#body textarea');
  const project=JSON.parse(await t.inputValue());
  project.episodes[0].clips[0].shots[0].reading.visible='content';
  await t.fill(JSON.stringify(project));await button('Open plan');assert.match(await content('.error'),/wrong side/);
  await click('#close');
  await click('#replace');await p.locator('#media').setInputFiles(path.join(root,'examples/media/03.jpg'));
  await p.waitForFunction(()=>document.getElementById('review').textContent==='Review frame');
  await p.setViewportSize({width:375,height:820});
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.keyboard.press('ArrowRight');assert.match(await content('#shot'),/Shot 02/);
  await p.locator('#strip button').last().click();await click('#next');
  assert.match(await content('#play'),/Replay/);
  await click('#play');await p.waitForTimeout(200);await click('#play');
  assert.match(await content('#shot'),/Shot 01/);
  const pdf=await p.pdf({format:'A4'});assert.ok(pdf.length>20000);
  assert.deepEqual(errors,[]);
  console.log('Passed browser checks for playback, two-part examples, editing, media, mobile, print, validation, brief and standalone re-open.');
 }finally{await b.close();await fs.rm(tmp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
