(() => {
  const sky=document.querySelector('.sky-stage'), stage=sky.closest('.opening')
  // center, width, crop, rotation, luminance, depth, source
  const shots=[
   [8,40,8,1.62,-5,.80,3,'xr'], [12,54,5.6,.85,9,.6,2,8],
   [19,20,5.2,.81,-10,.66,2,1], [25.2,19,7,1.54,9,.52,1,'exploded'],
   [15,29,4,1.5,5,.24,1,2],[7.6,64,3.7,.78,-12,.4,2,'front'],
   [17,71,3,.7,10,.32,1,10],[28.9,78,8.3,1.82,-5,.65,2,4],
   [35,87,4.1,.88,12,.43,2,'back'],[29.6,28,3.2,.79,7,.3,1,13],
   [39.3,23.5,3.4,1.5,-5,.26,1,6],[19.9,36.5,4.6,1.45,-8,.28,2,7],
   [56.2,21,3.7,1.6,5,.35,1,11],[64.7,24,5.55,1.56,-12,.54,2,0],
   [76,19.5,4.9,.73,12,.62,2,'profile'],[86.5,30,6.1,1.12,12,.76,3,9],
   [81.3,40,4.1,.86,-10,.43,1,3],[93,46.4,4.7,.74,-8,.73,2,12],
   [84.9,59.9,7.7,.89,5,.67,3,'front'],[76.6,71,4.8,.83,14,.58,2,'xr'],
   [68,82,8.1,1.76,-8,.73,3,7],[59.1,86,3.4,1.12,4,.36,1,5],
   [94.5,69,3.4,1.5,-5,.25,1,6],[72,34,3.2,1.6,8,.25,1,2],
   [23,61,3.6,1.5,-6,.23,1,0],[65.9,61,3.6,1.5,6,.17,1,13]
  ]
  const mobile=[[12,32,17],[7,57,11],[25,17,12],[43,22,15],[13,23,10],[13,77,11],null,[23,65,15],[27,84,11],null,null,null,[55,14,9],[67,23,16],[89,19,12],[88,32,16],null,[96,52,10],[86,62,15],[83,78,11],[72,86,15],null,null,null,null,null]
  const layers=[1,2,3].map(d=>{const el=document.createElement('div');el.className='depth';sky.append(el);return el})
  const lens=name=>['front','back','profile','exploded'].includes(name)
  for(let i=0;i<shots.length;i++){
    let [x,y,w,r,angle,alpha,d,key]=shots[i], m=mobile[i]
    key=['f01','p11','p04','exploded','f11','p07','p10','p14','back','f28','p12','f24','p13','f03','profile','d01','f22','p15','f02','p03','p08','p09','f04','p02','f06','f12'][i]
    const film=films.find(f=>f.id===key),pn=photos.findIndex(f=>f.id===key)
    const tile=document.createElement('button'), image=new Image()
    tile.className='floating'+(m?'':' wide')+(lens(key)?' machine':'')
    tile.style.cssText='--x:'+x+'%;--y:'+y+'%;--w:'+w+'vw;--a:'+angle+'deg;--lit:'+alpha+';--time:'+(6+i%6*.9)+'s;--offset:-'+(i*3.78)+'s;aspect-ratio:'+r+';--dir:'+(i%2?1:-1)+';'+(m?'--mx:'+m[0]+'%;--my:'+m[1]+'%;--mw:'+m[2]+'vw;':'')
    image.src='assets/'+key+(lens(key)?'.webp':pn>=0?'-s.jpg':'.jpg')
    image.draggable=false; image.alt=''
    tile.tabIndex=-1
    tile.setAttribute('aria-label',lens(key)?'拆解相机':film?'播放'+film.title:'查看'+photos[pn].title)
    tile.onclick=()=>{if(lens(key))document.querySelector('[data-step="0.59"]').click()
      else if(film){sequence=films;openFilm(film)}else showPhoto(pn)}
    tile.append(image);layers[d-1].append(tile)
  }
  const body=document.documentElement, pause=document.querySelector('#pause')
  function mode(isLight){
    body.classList.toggle('light',isLight)
    for(const el of document.querySelectorAll('#dark,#light'))el.setAttribute('aria-pressed',String(isLight===(el.id==='light')))
    document.querySelector('meta[name="theme-color"]').content=isLight?'#f4f4f4':'#020202'
    try{localStorage.setItem('ly-appearance',isLight?'light':'dark')}catch{}
  }
  try{mode(localStorage.getItem('ly-appearance')==='light')}catch{}
  document.querySelector('#light').onclick=()=>mode(true)
  document.querySelector('#dark').onclick=()=>mode(false)
  let raf,x=0,y=0,tx=0,ty=0,paused=false
  function tick(){
    raf=0
    x+=(tx-x)*.064;y+=(ty-y)*.064
    layers.forEach((el,i)=>el.style.transform='translate3d('+(-x*(i+1)*11)+'px,'+(-y*(i+1)*7)+'px,0)')
    if(Math.abs(x-tx)+Math.abs(y-ty)>.002)raf=requestAnimationFrame(tick)
  }
  function point(a,b){tx=a;ty=b;if(!raf)raf=requestAnimationFrame(tick)}
  stage.addEventListener('pointermove',e=>{if(!paused&&e.pointerType==='mouse'&&!sky.inert)point(e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1)},{passive:true})
  stage.addEventListener('pointerleave',()=>point(0,0))
  function stop(value){
    paused=value;sky.classList.toggle('paused',value)
    pause.setAttribute('aria-pressed',String(value))
    pause.setAttribute('aria-label',value?'播放背景动效':'暂停背景动效')
    pause.innerHTML=value?'<svg><use href="#triangle"/></svg>':'<svg viewBox="0 0 16 16"><path fill="currentColor" d="M4 3h2.6v10H4zM9.4 3H12v10H9.4z"/></svg>'
    if(paused)point(0,0)
  }
  pause.onclick=()=>stop(!paused)
  reduced.addEventListener('change',()=>stop(reduced.matches))
  stop(reduced.matches)
  if(motion())gsap.from('.floating img',{opacity:0,scale:.72,duration:1.3,delay:.06,ease:'power2.out',stagger:{amount:.7,from:'center'},clearProps:'transform,opacity'})
})()
