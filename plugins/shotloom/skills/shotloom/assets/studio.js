'use strict';
// Standalone and offline. Only text nodes and local raster data enter the viewer.
const $=id=>document.getElementById(id), on=(id,f)=>$(id).onclick=f;
const el=(tag,str,parent,cls='')=>{
  const x=document.createElement(tag);
  if(str!==undefined)x.textContent=str;
  if(cls)x.className=cls;
  if(parent)parent.append(x);
  return x;
};
const rules=JSON.parse($('rules').textContent);
const data=JSON.parse($('pack').textContent), guide=JSON.parse($('guide').textContent);
let p=data.project, images=data.images, episode, frames=[], duration=0, seq=0, pos=0,
    idx=-1, playing=false, last=0, handle=0, dirty=false, fileHandler, timer;
const pad=n=>String(n).padStart(2,'0');
const clock=t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t%60))+'.'+Math.floor(t*10+.000001)%10;
const get=id=>p.refs.find(r=>r.id===id);
const now=()=>frames[idx];
const refsFor=f=>[...new Set([...f.s.refs,f.c.place,...f.c.lines.map(l=>l.who)])].map(get);
const here=f=>'C'+pad(f.ci+1)+' · S'+pad(f.si+1);
const label=()=>p.format==='series'?'Episode':p.format==='ugc'?'Variant':'Film';
const status=msg=>{clearTimeout(timer);$('toast').textContent=msg;timer=setTimeout(()=>$('toast').textContent='',4000)};
const text=(id,s)=>$(id).textContent=s;
function check(project){
  const ok=(c,m)=>{if(!c)throw Error(m)};
  const valid=s=>typeof s==='string'&&s.trim().length;
  const fields=(o,keys,msg)=>keys.split(' ').forEach(k=>ok(valid(o[k]),msg+' needs '+k));
  const used=new Set(), ids=new Map(), nums=new Set();
  function name(n){
    ok(/^[a-z0-9][a-z0-9_.-]{0,120}\.(?:jpe?g|webp|png)$/i.test(n)&&!used.has(n.toLowerCase()),'Check filename '+n);
    used.add(n.toLowerCase());
  }
  fields(project,'title style ratio format','Project');
  ok(project.version===1&&['film','series','ugc'].includes(project.format)&&/^[1-9]\d{0,3}:[1-9]\d{0,3}$/.test(project.ratio),'Use version 1, a supported format and a ratio like 9:16.');
  for(const r of project.refs){
    fields(r,'id kind name image details','Reference');
    ok(/^[\w-]+$/.test(r.id)&&!ids.has(r.id)&&['cast','place','prop','product'].includes(r.kind),'Check reference '+r.id);
    ids.set(r.id,r.kind);name(r.image);
  }
  ok(project.episodes?.length,'Supply at least one timed part.');
  if(project.format==='series'){
    ok(project.episodeCount>0&&project.episodeCount<=10000&&project.outline?.length===project.episodeCount,'Supply the complete season outline.');
    project.outline.forEach((row,i)=>{ok(row.number===i+1,'Check outline order');fields(row,'title hook turn exit carry','Outline '+(i+1))});
  }
  for(const e of project.episodes){
    ok(Number.isInteger(e.number)&&e.number>0&&!nums.has(e.number)&&e.clips.length&&
       (project.format!=='series'||e.number<=project.episodeCount),'Check episode numbers and clips');
    nums.add(e.number);fields(e,'title','Episode');
    if(project.format==='ugc')fields(e,'segment hook cta evidence disclosure','Ad');
    let axis='',place='',state=new Map();
    for(const [ci,c] of e.clips.entries()){
      const loc='Part '+e.number+', clip '+(ci+1);
      fields(c,'place title sound',loc);
      if(place!==c.place)axis='';
      place=c.place;
      ok(ids.get(place)==='place'&&Number.isFinite(c.seconds)&&c.seconds>0&&c.shots[0]?.at===0,loc+' needs a place, a duration and a first shot at 0.');
      for(const l of c.lines){
        fields(l,'who mode text',loc);
        ok(ids.get(l.who)==='cast'&&Number.isFinite(l.at)&&Number.isFinite(l.end)&&l.at>=0&&l.at<l.end&&l.end<=c.seconds,loc+' check line times and speakers');
      }
      let prev=-1;
      for(const [si,s] of c.shots.entries()){
        const tag=loc+', shot '+(si+1);
        fields(s,'frame camera view action why',tag);name(s.frame);
        ok('front back profile ots pov edge overhead wide insert other'.split(' ').includes(s.view)&&
           Number.isFinite(s.at)&&s.at>prev&&s.at<c.seconds&&s.refs.every(k=>ids.has(k)),tag+' check angle, references and cut time');
        prev=s.at;
        const r=s.reading;
        if(r){
          ok(ids.get(r.reader)==='cast'&&['prop','product'].includes(ids.get(r.object))&&[r.reader,r.object].every(k=>s.refs.includes(k)),tag+' check reader and object');
          const sides={front:['back','hidden'],pov:['content','hidden'],ots:['content','hidden'],edge:['edge','hidden']};
          ok((sides[s.view]||['content','edge','back','hidden']).includes(r.visible),tag+' shows the wrong side. Use a blank reverse from the front or move behind the reader.');
        }
        for(const [k,v] of Object.entries(s.state||{})){
          ok(ids.has(k)&&valid(v)&&(!state.has(k)||state.get(k)===v||valid(s.change?.[k])),tag+' explain the change in '+k);
          state.set(k,v);
        }
        if(s.axis!==undefined){
          ok(['neutral','left','right'].includes(s.axis)&&(!axis||axis===s.axis||[axis,s.axis].includes('neutral')||valid(s.bridge)),tag+' needs a reason for crossing the line.');
          axis=s.axis;
        }
      }
    }
  }
}
function size(){
  let [a,b]=p.ratio.split(':').map(Number), limit=innerWidth<=800?Math.max(230,innerHeight*.34):Math.max(424,Math.min(615,innerHeight*.56));
  const w=Math.min($('monitor').clientWidth,limit*a/b);
  Object.assign($('screen').style,{width:w+'px',height:w*b/a+'px'});
}
function install(project,media={},part=0){
  check(project);stop();p=project;images=media;seq=part;episode=p.episodes[seq];pos=0;duration=0;idx=-1;frames=[];
  text('mode',({series:'Series',film:'Short film',ugc:'UGC ad'})[p.format]+'  /  '+p.ratio+'  /  '+episode.title);
  document.title=p.title+' · Shotloom';text('name',p.title);
  $('part').replaceChildren();$('part').hidden=p.episodes.length===1;
  p.episodes.forEach((e,i)=>{const o=el('option',label()+' '+e.number+' · '+e.title,$('part'));o.value=i});
  $('part').value=seq;
  $('strip').replaceChildren();$('clips').replaceChildren();
  episode.clips.forEach((c,ci)=>{
    let base=duration;
    const tab=el('button','Clip '+pad(ci+1)+' · '+c.title,$('clips'));
    tab.title=c.title+' / '+c.seconds+'s';tab.onclick=()=>jump(base);
    c.shots.forEach((s,si)=>{
      let start=base+s.at,end=base+(c.shots[si+1]?.at??c.seconds);
      const btn=el('button',undefined,$('strip'));
      btn.title=s.why+' · '+clock(start);btn.setAttribute('aria-label',btn.title);
      if(images[s.frame])el('img',undefined,btn).src=images[s.frame];
      el('span',pad(frames.length+1)+(s.review==='fix'?' !':s.review==='checked'?' ✓':''),btn);
      btn.onclick=()=>jump(start);
      frames.push({s,c,ci,si,start,end,base,btn,tab});
    });
    duration+=c.seconds;
  });
  $('seek').max=duration;
  text('totals',frames.length+' shots · '+episode.clips.length+' clips · '+Number(duration.toFixed(3))+' s');
  size();render();
}
function center(parent,child){
  const box=child.getBoundingClientRect(),rail=parent.getBoundingClientRect();
  if(box.left<rail.left||box.right>rail.right)parent.scrollLeft+=box.left-rail.left+box.width/2-rail.width/2;
}
function render(){
  let j=frames.findIndex(f=>f.end>pos+1e-8);
  if(j<0)j=frames.length-1;
  const f=frames[j],{s,c}=f;
  if(j!==idx){
    idx=j;
    for(const q of frames){q.btn.classList.toggle('active',q===f);q.tab.classList.toggle('active',q.ci===f.ci)}
    center($('strip'),f.btn);center($('clips'),f.tab);
    $('still').hidden=!images[s.frame];$('still').alt=s.action;
    if(images[s.frame])$('still').src=images[s.frame];else $('still').removeAttribute('src');
    text('absent',images[s.frame]?'':'Awaiting still · '+s.frame);
    text('tag',p.ratio+'  /  '+pad(j+1));
    text('shot','Clip '+pad(f.ci+1)+'  /  Shot '+pad(f.si+1));
    text('length',+(f.end-f.start).toFixed(3)+' s');
    text('why',s.why);text('action',s.action);text('camera',s.view.toUpperCase()+'  ·  '+s.camera);
    text('continuity',s.reading?get(s.reading.object).name+' · '+get(s.reading.reader).name+' reads · '+({back:'Blank reverse to lens',edge:'Edge to lens',content:'Content visible',hidden:'Outside frame'})[s.reading.visible]:s.overlay?'Overlay · '+s.overlay:get(c.place).name+' · '+(s.bridge||s.note||c.title));
    text('review',s.review==='checked'?'✓ Reviewed':s.review==='fix'?'! Needs work':'Review frame');
    const n=frames.filter(x=>images[x.s.frame]).length;
    text('progress',n+' / '+frames.length+' frames · Details');
  }
  const local=pos-f.base;
  const lines=c.lines.filter(l=>l.at<=local&&l.end>local);
  text('speaker',lines.length?lines.map(l=>get(l.who).name+' · '+l.mode).join(' / '):'Sound design');
  text('words',lines.length?lines.map(l=>'“'+l.text+'”').join(' '):c.sound);
  $('seek').value=pos;text('clock',clock(pos)+' / '+clock(duration));
  text('play',playing?'Ⅱ Pause':pos>=duration?'↻ Replay':'▶︎ Play');
  $('prev').disabled=j===0&&pos===0;$('next').disabled=pos>=duration;
}
function stop(){playing=false;cancelAnimationFrame(handle)}
function jump(x){stop();pos=Math.max(0,Math.min(x,duration));render()}
function tick(time){
  if(!playing)return;
  pos=Math.min(duration,pos+Math.max(0,time-last)/1000*Number($('speed').value));last=time;
  if(pos>=duration)stop();
  render();if(playing)handle=requestAnimationFrame(tick);
}
function toggle(){
  if(playing){jump(pos);return}
  if(pos>=duration)pos=0;
  playing=true;last=performance.now();render();handle=requestAnimationFrame(tick);
}
on('prev',()=>jump(frames[Math.max(0,idx-(pos>=duration?0:1))].start));
on('next',()=>jump(frames[idx+1]?.start??duration));
on('play',toggle);$('seek').oninput=e=>jump(+e.target.value);
$('part').onchange=e=>install(p,images,+e.target.value);
window.addEventListener('resize',size);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)jump(pos)});
document.addEventListener('keydown',e=>{
  if($('dialog').open||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('select,input,textarea'))return;
  if(e.code==='Space'){e.preventDefault();toggle()}
  if(e.key==='ArrowLeft')$('prev').click();
  if(e.key==='ArrowRight')$('next').click();
});
const body=$('body'), dlg=$('dialog');
const close=()=>dlg.close();
on('close',close);
function modal(title){
  jump(pos);text('modalTitle',title);body.replaceChildren();
  if(!dlg.open)dlg.showModal();
  dlg.scrollTop=0;
}
const para=s=>el('p',s,body), heading=s=>el('h3',s,body);
function button(label,fn,parent=body,cls=''){
  const b=el('button',label,parent,cls);b.onclick=fn;return b;
}
const actions=()=>el('div',undefined,body,'actions');
function field(label,val='',rows=0,opts){
  const l=el('label',label,body);
  const x=el(opts?'select':rows?'textarea':'input',undefined,l);
  if(opts)opts.forEach(([id,name])=>{el('option',name,x).value=id});
  if(rows)x.rows=rows;
  x.value=val;return x;
}
const stem=()=>p.title.replace(/[^a-z0-9_-]+/ig,'-').slice(0,55)+'-'+episode.number;
function download(name,str,type='text/plain;charset=utf-8'){
  const url=URL.createObjectURL(new Blob([str],{type})), a=el('a');
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function source(label,value,filename){
  const a=field(label,value,11);a.readOnly=true;
  let row=actions();
  button('Copy text',async e=>{
    a.focus();a.select();
    try{await navigator.clipboard.writeText(a.value);e.target.textContent='Copied ✓'}
    catch{e.target.textContent=document.execCommand('copy')?'Copied ✓':'Selected · Copy manually'}
  },row,'accent');
  button('Download text',()=>download(filename,value),row);
}
function listFiles(){return [...p.refs.map(r=>r.image),...p.episodes.flatMap(e=>e.clips.flatMap(c=>c.shots.map(s=>s.frame)))]}
function loadImages(one,after){
  fileHandler=async files=>{
    const fresh={};let count=0;
    const names=new Set(listFiles());
    for(const file of files){
      const name=one||file.name;
      if(!names.has(name))continue;
      if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>25*1024*1024)throw Error('Choose PNG, JPEG or WebP files under 25 MB.');
      const url=await new Promise((resolve,reject)=>{
        const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);
      });
      const test=new Image();test.src=url;await test.decode();
      fresh[name]=url;count++;
    }
    if(!count)throw Error('No filenames matched. Use the names in your JSON, or change one frame at a time.');
    const merged={...images,...fresh};
    const distinct=new Set();
    for(const r of p.refs){
      const url=merged[r.image];
      if(!url)continue;
      if(distinct.has(url))throw Error('Two references contain the same image. Choose one separate image per person, location or item.');
      distinct.add(url);
    }
    const t=pos;
    images=merged;
    for(const e of p.episodes)for(const c of e.clips)for(const s of c.shots){
      if([s.frame,...s.refs.map(id=>get(id).image),get(c.place).image].some(k=>fresh[k]))s.review='draft';
    }
    dirty=true;close();install(p,images,seq);jump(t);status('Loaded '+count+' image(s). Export a copy to keep changes.');if(after)after();
  };
  $('media').multiple=!one;$('media').value='';$('media').click();
}
$('media').onchange=async e=>{try{await fileHandler([...e.target.files])}catch(err){alert(err.message||'Could not decode the image.')}};
on('replace',()=>loadImages(now().s.frame));
const refLabels={cast:'Characters',place:'Locations',prop:'Props & tools',product:'Products'};
function referencePrompt(r){
  return [rules[r.kind],r.name+' — '+r.details,'Deliver one independent image file named '+r.image+'.'].join('\n\n');
}
function saveImage(name){
  if(!images[name])return;
  const anchor=el('a');
  const ext=images[name].match(/^data:image\/(jpeg|png|webp);/i)?.[1];
  if(!ext)return;
  const end=name.split('.').pop().toLowerCase().replace(/^jpg$/,'jpeg');
  anchor.download=end===ext?name:name.replace(/\.[^.]+$/,'.'+ext.replace('jpeg','jpg'));
  anchor.href=images[name];document.body.append(anchor);anchor.click();anchor.remove();
}
function references(selected){
  if(!p.refs.some(r=>r.id===selected))selected=p.refs[0].id;
  const chosen=get(selected);
  modal('References');
  const tabs=el('div',undefined,body,'reference-tabs');
  for(const [type,label] of Object.entries(refLabels)){
    const first=p.refs.find(r=>r.kind===type);
    if(!first)continue;
    const b=button(label,()=>references(first.id),tabs,chosen.kind===type?'accent':'');
    b.setAttribute('aria-pressed',String(chosen.kind===type));
  }
  const group=p.refs.filter(r=>r.kind===chosen.kind);
  if(group.length>1){
    const select=field('Choose one',chosen.id,0,group.map(r=>[r.id,r.name]));
    select.onchange=()=>references(select.value);
  }
  const r=chosen;
  const again=()=>references(r.id);
  const info=el('div',undefined,body,'reference-heading');
  el('h3',r.name,info);el('span',r.image,info,'pill');
  if(images[r.image]){
    const im=el('img',undefined,body,'sheet');im.src=images[r.image];im.alt=r.name;
  }else{
    para('Waiting for the individual image. Use the prompt below or attach your own reference.');
  }
  const controls=actions();
  if(images[r.image])button('Download image',()=>saveImage(r.image),controls,'accent');
  button(images[r.image]?'Replace image':'Attach image',()=>loadImages(r.image,again),controls);
  button('Match files by name',()=>loadImages(null,again),controls);
  para(r.details);
  if(r.voice)para('Voice · '+r.voice);
  if(r.kind==='cast')para('Check for a single visible face, natural hands in both standing views, the full rear hairstyle and both pairs of shoes.');
  const box=el('details',undefined,body);el('summary','Reference prompt',box);
  el('p',referencePrompt(r),box);
  button('Download prompt',()=>download(r.id+'-reference.txt',referencePrompt(r)),box);
}
on('ref',()=>references());
on('review',()=>{
  const {s}=now();modal('Check '+here(now()));
  if(images[s.frame]){const im=el('img',undefined,body,'sheet');im.src=images[s.frame];im.alt=s.action}
  para(s.action);
  para('Check the face, eyeline, fingers, object orientation, background, screen direction and match to the adjacent cut. Read the dialogue aloud at playback speed.');
  const note=field('Revision note',s.note||'',3);const a=actions();
  function set(v){s.review=v;s.note=note.value;dirty=true;const t=pos;close();install(p,images,seq);jump(t)}
  button('Mark reviewed',()=>set('checked'),a,'accent').disabled=!images[s.frame];
  button('Request correction',()=>set('fix'),a);
  button('Save as draft',()=>set('draft'),a);
});
function details(){
  modal('Production notes');
  para(p.style);
  if(p.format==='ugc')for(const k of ['segment','hook','evidence','disclosure','cta'])para(k.toUpperCase()+' · '+episode[k]);
  if(p.premise)para(p.premise);
  if(typeof p.checkpoint==='string')para(p.checkpoint);
  if(Array.isArray(p.concepts)){
    heading('Creative options');
    for (const c of p.concepts)for(const [k,v] of Object.entries(c))para(k+' · '+(Array.isArray(v)?v.join('  /  '):typeof v==='object'?Object.entries(v||{}).map(([a,b])=>a+' · '+b).join(' / '):v));
  }
  if(p.format==='series'){
    heading(p.episodes.length+' of '+p.episodeCount+' episodes timed');
    for(const e of p.outline){
      const i=p.episodes.findIndex(k=>k.number===e.number);
      heading(pad(e.number)+' · '+e.title);
      para([e.hook,e.turn,e.exit,e.carry].join(' '));
      if(i!==-1)button('Open episode '+e.number,()=>{close();install(p,images,i)});
    }
  }
  if(episode.checkpoint)para(episode.checkpoint);
  const missing=listFiles().filter(n=>!images[n]);
  heading('Images across this project · '+missing.length+' missing');
  if(missing.length)para(missing.join(', '));
  button('Add local images',()=>loadImages());
  const urgent=episode.clips.flatMap(c=>c.lines.filter(l=>l.text.trim().split(/\s+/).length>3.4*(l.end-l.at)+1).map(l=>l.text));
  if(urgent.length){heading('Read these aloud for pace');urgent.forEach(para)}
  heading('Shot review · '+frames.filter(f=>f.s.review==='checked').length+' / '+frames.length);
  for(const f of frames){
    button(here(f)+' · '+f.s.why+' · '+(f.s.review||'draft'),()=>{close();jump(f.start)});
    para(f.s.frame+' · '+(f.s.note||f.s.action));
  }
}
on('progress',details);
function openProject(){
  modal('Open a storyboard');
  para('Paste a Shotloom v1 project from your chat or choose a JSON file. After opening, match the named stills using References. Save a standalone copy before closing.');
  const box=field('Project JSON','',10);
  const examples=JSON.parse($('examples').textContent);
  if(examples.length){
    heading('Try a planning example');
    para('These examples demonstrate timing. Image slots are open for your own art.');
    const row=actions();
    for(const sample of examples)button(sample.format==='series'?'30-part series':'UGC ads',()=>{box.value=JSON.stringify(sample,null,2);box.scrollTop=0;box.focus()},row);
  }
  const msg=el('p','',body,'error');
  const row=actions();
  button('Choose JSON',()=>{$('file').value='';$('file').click()},row);
  $('file').onchange=async e=>{if(e.target.files.length)box.value=await e.target.files[0].text()};
  button('Edit current plan',()=>{box.value=JSON.stringify(p,null,2);box.focus()},row);
  button('Open plan',()=>{
    try{
      const next=JSON.parse(box.value.trim().replace(/^```(?:json)?\s*/i,'').replace(/```$/,''));
      check(next);
      if(dirty&&!confirm('Replace unsaved work? Cancel to export a standalone copy first.'))return;
      const current=images;
      const keep=next.title===p.title&&confirm('Keep the existing images with matching filenames?');
      install(next,{});if(keep)install(next,Object.fromEntries(listFiles().filter(n=>current[n]).map(n=>[n,current[n]])));
      close();dirty=true;status('Plan loaded · Attach images in References');
    }catch(err){msg.textContent=err.message}
  },row,'accent');
}
on('load',openProject);
function start(){
  modal('What would you like to make?');
  para('Start with one sentence. The director brief goes to your preferred AI chat. Your project stays on this device until you share it.');
  const format=field('Format','series',0,[['series','Series'],['film','Short film'],['ugc','UGC ad']]);
  format.hidden=true;
  const cards=el('div',undefined,body,'choices');
  function highlight(){
    [...cards.children].forEach((b,i)=>{b.classList.toggle('accent',i===format.selectedIndex);b.setAttribute('aria-pressed',i===format.selectedIndex)});
  }
  [...format.options].forEach(o=>button(o.textContent,()=>{format.value=o.value;format.onchange();highlight()},cards));highlight();
  const idea=field('Story idea, script or product','',4);
  const count=field('Episodes','30');
  const length=field('Runtime per episode in seconds','75');
  const ratio=field('Frame','9:16',0,[['9:16','Vertical · 9:16'],['16:9','Wide · 16:9'],['1:1','Square · 1:1'],['4:5','Portrait · 4:5']]);
  const extra=field('Language, audience, style and constraints','',2);
  for(const x of [count,length]){x.type='number';x.min=1}
  format.onchange=()=>{
    count.parentElement.hidden=format.value!=='series';
    length.parentElement.firstChild.textContent=format.value==='series'?'Runtime per episode in seconds':'Runtime in seconds';
    length.value={series:75,film:120,ugc:30}[format.value];ratio.value=format.value==='film'?'16:9':'9:16';
    extra.parentElement.firstChild.textContent=format.value==='ugc'?'Target segment, evidence, channel, CTA and language':'Language, audience, style and constraints';
  };
  button('Create director brief →',()=>{
    if(!idea.value.trim()){idea.focus();return}
    if(!length.value||!length.reportValidity()||(format.value==='series'&&(!count.value||!count.reportValidity())))return;
    const plan=['Follow the Shotloom workflow below in this chat.',format.selectedOptions[0].textContent,
      format.value==='series'?count.value+' episodes':'',length.value+' seconds each',ratio.value,
      'My idea',idea.value,extra.value,'Use known answers. Start at the first missing decision. Supply v1 JSON after story approval and images when available.'].filter(Boolean).join('\n');
    modal('Continue in your AI chat');
    para('Copy the brief into a new chat or attach the text file. Ask for the story plan first. Once the shots are ready, open the JSON here and attach the matching art.');
    source('Director brief',plan+'\n\n'+guide,'Shotloom-brief.txt');
    button('Open project JSON',openProject,actions());
  },body,'accent');
}
on('start',start);
function shotPrompt(f){
  const {s}=f, r=s.reading;
  const lock=refsFor(f).map(x=>x.id+' / '+x.image+' — '+x.details+(x.voice?' Voice • '+x.voice:'')).join('\n');
  return [here(f)+' · '+s.frame+' · '+p.ratio+' · '+(+(f.end-f.start).toFixed(3))+'s',
    'REFERENCE FILES',lock,'STILL',p.style,'Show the real scene with natural anatomy. Never reproduce the reference sheet layout or its head crop. One full-frame composition. '+s.view+' / '+s.camera+'. '+s.action,
    r?'Reading · '+get(r.reader).name+' holds '+get(r.object).name+'. Visible to camera — '+r.visible+'.':'',
    ...Object.entries(s.state||{}).map(([id,v])=>id+' — '+v),
    'MOTION','Begin on '+s.frame+'. '+s.action+' '+s.camera+'. Preserve wardrobe, contact and screen direction.',
    ...Object.values(s.change||{}),s.bridge,
    'Edit for '+s.why+'. '+f.c.sound,...f.c.lines.filter(l=>l.at<f.end-f.base&&l.end>s.at).map(l=>
      'Clip cue '+l.at+'–'+l.end+'s · '+get(l.who).name+' ('+l.mode+') “'+l.text+'” · Keep continuous across cuts.'),
    s.overlay?'Overlay in edit — '+s.overlay:'',s.note?'Review — '+s.note:''].filter(Boolean).join('\n');
}
function clipPrompt(f){
  const c=f.c, shots=frames.filter(x=>x.c===c);
  return [p.title+' / '+c.title+' / '+p.ratio+' / '+c.seconds+'s',p.style,
    ...[...new Set(shots.flatMap(refsFor))].map(r=>r.image+' · '+r.name+' — '+r.details+(r.voice?' Voice · '+r.voice:'')),
    'CUTS · Only the shot frames guide composition. Keep reference layouts and front-body crops out of scenes. Use one view at a time. Match each attached panel at its in point.',
    ...shots.map(q=>[q.s.at+'–'+(+(q.end-q.base).toFixed(3))+'s / '+q.s.frame+' / '+q.s.view+' / '+q.s.camera+' / '+q.s.action,
      q.s.reading?'Lens sees '+q.s.reading.visible+' of '+q.s.reading.object+'.':'',...Object.values(q.s.change||{}),q.s.bridge].filter(Boolean).join(' ')),
    'SOUND · '+c.sound,...c.lines.map(l=>l.at+'–'+l.end+'s / '+get(l.who).name+' / '+l.mode+' / “'+l.text+'”'),
    'Keep the approved cast and contact points. No extra speech. Add overlays separately in editing.'].join('\n');
}
on('prompt',()=>{
  const f=now();modal(here(f)+' · Direction');
  if(images[f.s.frame])button('Download this frame',()=>saveImage(f.s.frame),actions(),'accent');
  source('Single shot',shotPrompt(f),stem()+'-shot-'+pad(idx+1)+'.txt');
  source('Whole clip for a multi-shot generator',clipPrompt(f),stem()+'-clip-'+pad(f.ci+1)+'.txt');
});
function printBoard(){
  const root=$('print');root.replaceChildren();el('h1',p.title,root);el('h3',episode.title+' · '+p.ratio,root);
  for(const f of frames){
    const a=el('article',undefined,root);
    if(images[f.s.frame])el('img',undefined,a).src=images[f.s.frame];else el('span',f.s.frame,a);
    const b=el('div',undefined,a);
    el('b',here(f)+' / '+clock(f.start)+'–'+clock(f.end)+' / '+f.s.why,b);
    el('p',f.s.camera+' · '+f.s.action,b);
    for(const l of f.c.lines.filter(l=>l.at<f.end-f.base&&l.end>f.s.at))el('p',get(l.who).name+' — '+l.text,b);
    el('p',f.c.sound+' · '+(f.s.note||f.s.review||'Draft'),b);
  }
}
window.addEventListener('beforeprint',printBoard);
function stamp(seconds){
  const ms=Math.round(seconds*1000);
  return pad(Math.floor(ms/3600000))+':'+pad(Math.floor(ms/60000)%60)+':'+pad(Math.floor(ms/1000)%60)+','+String(ms%1000).padStart(3,'0');
}
function exportSrt(){
  const cues=frames.filter(f=>!f.si).flatMap(f=>f.c.lines.map(l=>({
    start:f.base+l.at,end:f.base+l.end,text:get(l.who).name+' — '+l.text
  }))).sort((a,b)=>a.start-b.start);
  const srt=cues.map((l,i)=>[i+1,stamp(l.start)+' --> '+stamp(l.end),l.text.replace(/[<>]/g,'').replace(/\s+/g,' ')].join('\n')).join('\n\n');
  download(stem()+'.srt',srt+'\n');
}
function exportCsv(){
  const cell=val=>{
    const value=String(val??'').replace(/"/g,'""');
    return '"'+(/^\s*[=+@-]/.test(value)?"'":'')+value+'"';
  };
  const rows=[['clip','shot','in','out','frame','camera','view','action','motivation','place','references','state','visible','overlay','review','note']];
  for(const f of frames){
    const s=f.s;
    rows.push([f.ci+1,f.si+1,stamp(f.start),stamp(f.end),s.frame,s.camera,s.view,s.action,s.why,
      get(f.c.place).name,refsFor(f).map(r=>r.image).join(' | '),JSON.stringify(s.state||{}),
      s.reading?.visible,s.overlay,s.review||'draft',s.note]);
  }
  download(stem()+'.csv','\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n'),'text/csv;charset=utf-8');
}

function savePlayer(){
  const copy=document.documentElement.cloneNode(true);
  for(const id of ['strip','clips','part','body','print','toast'])copy.querySelector('#'+id).replaceChildren();
  copy.querySelector('#dialog').removeAttribute('open');
  copy.querySelector('#still').removeAttribute('src');
  copy.querySelector('#examples').textContent='[]';
  copy.querySelector('#pack').textContent=JSON.stringify({project:p,images}).replace(/</g,'\\u003c');
  download(stem()+'.html','<!doctype html>\n'+copy.outerHTML,'text/html;charset=utf-8');
  dirty=false;
}
on('save',()=>{
  modal('Export your project');
  para('Save the player to keep all attached images, references and reviews. The editable JSON contains filenames only. Keep your originals.');
  const a=actions();
  button('Standalone HTML',savePlayer,a,'accent');
  button('Editable JSON',()=>download(stem()+'.json',JSON.stringify(p,null,2),'application/json'),a);
  button('Print / PDF',()=>{close();printBoard();window.print()},a);
  heading('Video handoff · '+episode.title);
  const n=frames.filter(f=>!images[f.s.frame]||f.s.review!=='checked').length;
  para(n?n+' frames await art or visual review. Prompts are drafts.':'Review the timed cuts and approve the board before rendering.');
  para('After approval, connect a video generator in your chat or take these directions to an outside tool. Check duration limits, reference and audio support, price and trial balance before rendering.');
  const row=actions();
  button('Per shot',()=>download(stem()+'-shots.txt',frames.map(shotPrompt).join('\n\n')),row);
  button('Per clip',()=>download(stem()+'-clips.txt',frames.filter(f=>!f.si).map(clipPrompt).join('\n\n')),row);
  button('Shot list CSV',exportCsv,row);
  button('Captions SRT',exportSrt,row).disabled=!episode.clips.some(c=>c.lines.length);
  heading('Estimate this part');
  para('Assumes one take per clip, no minimums, extra fees or discounts. Confirm the actual quote with your provider.');
  const rate=field('Provider credits per second','');
  rate.type='number';rate.min=0;rate.step='any';
  const cost=para('Enter a rate to calculate.');
  rate.oninput=()=>cost.textContent=rate.value&&rate.checkValidity()?Number((duration*+rate.value).toFixed(4))+' credits for '+Number(duration.toFixed(3))+' seconds.':'Enter a rate to calculate.';
});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
install(p,images);
