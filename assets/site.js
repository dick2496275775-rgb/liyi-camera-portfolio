'use strict'
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s))
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const motion=()=>window.gsap&&!reduced.matches
const {films,photos}=window.portfolio
const modal=$('#modal'),player=$('#player'),viewer=$('#viewer'),message=$('#message')
const quality=$('#quality'),retry=$('#retry')
const levels=['tiny','sd','hd'],labels={tiny:'省流',sd:'流畅',hd:'高清'}
let tier='hd',waitTimer,slowCeiling=2,resumeAt=0
// Use transfer timings from this site. A fast Wi-Fi link can still have a slow route to Pages.
function initialQuality(){
  if(location.protocol==='file:')return 'hd'
  const net=navigator.connection
  if(net?.saveData||['slow-2g','2g','3g'].includes(net?.effectiveType))return 'tiny'
  const samples=performance.getEntriesByType('resource').filter(x=>x.name.startsWith(location.origin+'/')&&x.transferSize>20000&&x.duration>0)
  let cap=1
  if(samples.length){
    const bytes=samples.reduce((n,e)=>n+e.transferSize,0)
    const elapsed=Math.max(...samples.map(e=>e.responseEnd))-Math.min(...samples.map(e=>e.startTime))
    const rate=bytes/Math.max(elapsed,1)
    cap=rate<85?0:rate>670?2:1
  }
  return levels[Math.min(slowCeiling,cap)]
}
const num=x=>String(x).padStart(2,'0')
const stamp=t=>num(Math.floor(Math.round(t)/60))+':'+num(Math.round(t)%60)
let sequence=films,current=null,category='全部',preview=null,photoIndex=0,version=0
const library=()=>films.slice(2)
const ring=$('#filmRing')
let filmLayout='ring'
function updateFilmLayout(){
 const group=library().filter(f=>category==='全部'||f.group===category)
 const available=group.length>=3 && group.every(f=>f.id) && typeof window.paintRing==='function'
 const visible=available && filmLayout==='ring'
 $('#filmModes').hidden=!available
 $('#ringMode').setAttribute('aria-pressed',String(visible))
 $('#tilesMode').setAttribute('aria-pressed',String(!visible))
 $('#list').hidden=visible
 ring.hidden=!visible
 window.paintRing?.(visible?group:[],f=>{
   if(!group.includes(f))return
   sequence=group
   openFilm(f)
 })
 window.ScrollTrigger?.refresh()
 position()
}
for(const [id,mode] of [['ringMode','ring'],['tilesMode','tiles']]){
 $('#'+id).onclick=()=>{if(filmLayout!==mode){filmLayout=mode;updateFilmLayout()}}
}
window.addEventListener('film-ring-ready',updateFilmLayout)
function stopPreview(){
  if(!preview)return
  const v=preview
  preview=null
  v.parentNode?.classList.remove('previewing')
  v.pause()
  v.removeAttribute('src')
  v.load()
  v.remove()
}
function card(f,big=false){
  const button=document.createElement('button')
  button.className=big?'feature':'film-card'
  button.setAttribute('aria-label','播放'+f.title)
  const view=document.createElement('span')
  view.className='visual'
  const poster=new Image()
  poster.alt=''
  poster.decoding='async'
  poster.loading=big?'eager':'lazy'
  poster.src=f.cover
  view.innerHTML='<span class="play"><svg><use href="#triangle"/></svg></span><span class="timecode"></span>'
  view.querySelector('.timecode').textContent=Number.isFinite(f.duration)?stamp(f.duration):'本地'
  view.prepend(poster)
  const text=document.createElement('span')
  text.className='media-info'
  text.innerHTML='<b></b><small></small>'
  text.firstElementChild.textContent=f.title
  text.lastElementChild.textContent=big?f.group:f.tag
  button.append(view,text)
  let pending=0
  function leave(){
    clearTimeout(pending)
    if(preview?.parentNode===view)stopPreview()
  }
  button.addEventListener('pointerenter',e=>{
    if(e.pointerType!=='mouse'||reduced.matches||navigator.connection?.saveData||modal.open||initialQuality()==='tiny')return
    pending=setTimeout(()=>{
      if(!button.matches(':hover')||modal.open||viewer.open||!button.isConnected)return
      stopPreview()
      const v=document.createElement('video')
      preview=v
      v.muted=true;v.playsInline=true;v.loop=true
      v.setAttribute('aria-hidden','true')
      v.onloadedmetadata=()=>{if(preview===v&&v.duration>2)v.currentTime=Math.min(v.duration*.25,f.start||2)}
      v.onplaying=()=>{if(preview===v)view.classList.add('previewing')}
      v.onerror=leave
      view.prepend(v);v.src=f.tiny||f.url;v.play().catch(leave)
    },360)
  })
  button.addEventListener('pointerleave',leave)
  button.onclick=()=>{leave();sequence=big||category==='全部'?films:library().filter(x=>x.group===category);openFilm(f)}
  return button
}
function archive(animate=true){
  stopPreview()
  const group=library().filter(f=>category==='全部'||f.group===category)
  $('#count').textContent=num(group.length)+' 部'
  $$('#filters button').forEach(b=>{const active=b.textContent===category;b.classList.toggle('chosen',active);b.setAttribute('aria-pressed',String(active))})
  for(const tall of [false,true]){
    const box=tall?$('.tall-grid'):$('.wide-grid')
    const subset=group.filter(f=>!!f.tall===tall)
    box.hidden=!subset.length
    box.replaceChildren(...subset.map(f=>card(f)))
    box.dataset.total=subset.length
    const pairs=subset.length%3===1&&subset.length>1?4:subset.length%3===2?2:0
    if(!tall)[...box.children].slice(0,pairs).forEach(el=>el.classList.add('half'))
    if(animate&&motion()&&box.children.length)gsap.from([...box.children].slice(0,9),{y:15,opacity:0,duration:.45,stagger:.03,ease:'power2.out',clearProps:'transform,opacity'})
  }
  updateFilmLayout()
}
function filters(){
  const names=new Set(['全部',...library().map(f=>f.group)])
  $('#filters').replaceChildren(...[...names].map(title=>{
    const b=document.createElement('button');b.textContent=title
    b.onclick=()=>{if(category!==title){category=title;archive()}}
    return b
  }))
  archive(false)
}
function resetPlayer(){
  version++
  clearTimeout(waitTimer)
  player.onplaying=player.onwaiting=player.onpause=player.onloadedmetadata=player.oncanplay=player.onerror=null
  message.textContent='';retry.hidden=true
  player.pause();player.removeAttribute('src');player.removeAttribute('poster');player.load()
}
function setVideo(level,at=0,play=true){
  const f=current
  if(!f||!modal.open)return
  resetPlayer()
  const id=version
  tier=level
  resumeAt=at
  const multi=!!(f.sd&&f.tiny)
  quality.hidden=!multi
  quality.options[0].textContent='自动 · '+labels[tier]
  if(f.cover)player.poster=f.cover
  const lite=document.getElementById('lite-link')
  if(lite){
    lite.hidden=!multi
    if(multi)lite.href='watch.html#'+f.id
  }
  const status=(text='',canRetry=false)=>{
    if(version!==id)return
    message.textContent=text;retry.hidden=!canRetry
  }
  const clear=()=>{if(id===version){clearTimeout(waitTimer);status()}}
  const fail=hard=>{
    if(id!==version||!modal.open||(!hard&&(player.paused||player.ended||player.readyState>=3)))return
    clearTimeout(waitTimer)
    if(multi&&quality.value==='auto'&&tier!=='tiny'){
      slowCeiling=0
      setVideo('tiny',player.currentTime||resumeAt)
      return
    }
    status(hard?'加载失败，请检查网络后重试。':tier==='tiny'?'网络较慢，仍在缓冲…':'网络较慢，可切换到省流模式。',true)
  }
  const watch=()=>{
    if(id!==version||player.paused||player.ended)return
    clearTimeout(waitTimer)
    status('正在缓冲…')
    waitTimer=setTimeout(()=>fail(false),tier==='tiny'?12000:6500)
  }
  player.onwaiting=watch
  player.onerror=()=>fail(true)
  player.onloadedmetadata=()=>{
    if(version!==id)return
    if(at>0)player.currentTime=Math.min(at,Math.max(0,player.duration-.2))
    resumeAt=0
  }
  player.onplaying=player.oncanplay=clear
  player.onpause=()=>{if(!player.error)clear()}
  player.preload='auto'
  player.src=(multi&&tier!=='hd'?f[tier]:f.url)
  if(play){
    player.play().catch(err=>{
      if(id!==version||err.name==='AbortError')return
      if(err.name==='NotAllowedError'){clear();status('点按画面中的播放按钮继续。')}
      else fail(true)
    })
    watch()
  }
}
quality.onchange=()=>{
  const selected=quality.value==='auto'?initialQuality():quality.value
  if(current&&(selected!==tier||player.error))setVideo(selected,player.currentTime||resumeAt,!player.paused||!!player.error)
}
retry.onclick=()=>setVideo(tier,player.currentTime||resumeAt)
for(const link of document.querySelectorAll('.profile-story [data-film]')){
  link.onclick=()=>{
    const film=films.find(item=>item.id===link.dataset.film)
    if(film){sequence=films;openFilm(film)}
  }
}
function changeFilm(step){
  openFilm(sequence[(sequence.indexOf(current)+step+sequence.length)%sequence.length])
}
function reveal(d){
  if(d.open)return
  d.showModal()
  if(motion())gsap.fromTo(d,{y:13,opacity:0,scale:.977},{opacity:1,y:0,scale:1,duration:.38,ease:'power3.out',clearProps:'opacity,transform'})
}
function openFilm(f){
  stopPreview();current=f
  $('#dialog-title').textContent=f.title
  $('#film-index').textContent=num(sequence.indexOf(f)+1)+' / '+num(sequence.length)
  $('#next').hidden=$('#previous').hidden=sequence.length<2
  modal.classList.toggle('is-vertical',!!f.tall)
  reveal(modal)
  setVideo(f.tiny?(quality.value==='auto'?initialQuality():quality.value):'hd')
}
$('#previous').onclick=()=>changeFilm(-1)
$('#next').onclick=()=>changeFilm(1)
$('#close').onclick=()=>modal.close()
modal.onclose=()=>{current=null;resetPlayer()}
for(const el of [modal,viewer])el.addEventListener('click',e=>{
  if(e.target!==el)return
  const r=el.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)el.close()
})
reduced.addEventListener('change',stopPreview)
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPreview()})
const up=$('.return')
$('#featured').replaceChildren(...films.slice(0,2).map(f=>card(f,true)))
filters()
function showPhoto(n){
  photoIndex=(n+photos.length)%photos.length
  const item=photos[photoIndex]
  $('#full-photo').alt=item.title
  $('#full-photo').src='assets/'+item.id+'.jpg'
  $('#photo-name').textContent=item.title
  $('#photo-index').textContent=num(photoIndex+1)+' / '+num(photos.length)
  reveal(viewer)
}
$('#previous-photo').onclick=()=>showPhoto(photoIndex-1)
$('#next-photo').onclick=()=>showPhoto(photoIndex+1)
viewer.querySelector('.exit').onclick=()=>viewer.close()
viewer.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();showPhoto(photoIndex+(e.key==='ArrowLeft'?-1:1))}
}
let swipe
viewer.addEventListener('touchstart',e=>{swipe=e.touches.length===1?e.touches[0]:null},{passive:true})
viewer.addEventListener('touchend',e=>{
  if(!swipe||e.touches.length)return
  const dx=e.changedTouches[0].clientX-swipe.clientX,dy=e.changedTouches[0].clientY-swipe.clientY
  swipe=null
  if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.4)showPhoto(photoIndex+(dx>0?-1:1))
},{passive:true})
const gallery=$('.contact-print')
photos.forEach((item,i)=>{
  const b=document.createElement('button'),pic=new Image()
  pic.loading='lazy';pic.src='assets/'+item.id+'-s.jpg';pic.alt=item.title
  b.append(pic);b.onclick=()=>showPhoto(i);gallery.append(b)
})
function displayPhotos(grid){
  $('#carouselMode').setAttribute('aria-pressed',String(!grid))
  $('#gridMode').setAttribute('aria-pressed',String(grid))
  gallery.hidden=!grid;$('.filmroll').hidden=grid
  window.ScrollTrigger?.refresh()
}
$('#gridMode').onclick=()=>displayPhotos(true)
$('#carouselMode').onclick=()=>displayPhotos(false)
$('#photo-open').onclick=()=>showPhoto(Number($('#flexGallery').dataset.slide||0))
function position(){up.hidden=$('#top').getBoundingClientRect().top>100||scrollY+innerHeight>document.documentElement.scrollHeight-125}
window.addEventListener('scroll',position,{passive:true})
position()
if(window.gsap&&window.ScrollTrigger){
 gsap.registerPlugin(ScrollTrigger)
 gsap.matchMedia().add('(prefers-reduced-motion: no-preference)',()=>{
  gsap.from('.hero h1 span',{yPercent:36,opacity:0,duration:1.15,stagger:.1,ease:'power3.out',clearProps:'opacity,transform'})
  gsap.from('.subtitle',{opacity:0,y:15,duration:.86,delay:.33,ease:'power2.out',clearProps:'opacity,transform'})
  for(const section of $$('.archive .section-title,.photography .section-title,.bio,.mail')){
    gsap.from(section,{scrollTrigger:{trigger:section,start:'top 98%',once:true},opacity:0,y:19,duration:.72,clearProps:'opacity,transform',ease:'power2.out'})
  }
  document.fonts.ready.then(()=>ScrollTrigger.refresh())
 })
}

// Enable smooth navigation after the initial fragment jump.
window.addEventListener("load",()=>requestAnimationFrame(()=>document.documentElement.classList.add("site-loaded")),{once:true})
