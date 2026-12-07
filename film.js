'use strict';

// The song clock drives every photograph, including after seeking or pausing.
globalThis.MemoryFilmTimeline = (() => {
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  function layout(duration, count) {
    const total = Number.isFinite(duration) && duration > 0 ? duration : 180;
    const intro = Math.min(4, total * .08);
    const outro = Math.min(10, total * .12);
    return {total, intro, outro, step:(total-intro-outro)/Math.max(1,count)};
  }
  function at(time, duration, count) {
    const l = layout(duration,count), t = clamp(Number(time)||0,0,l.total);
    let scene=-1, fraction=t/l.intro;
    if(t>=l.total-l.outro){scene=count;fraction=(t-(l.total-l.outro))/l.outro;}
    else if(t>=l.intro){scene=Math.min(count-1,Math.floor((t-l.intro)/l.step+1e-8));fraction=((t-l.intro)-scene*l.step)/l.step;}
    return {...l,time:t,scene,fraction:clamp(fraction,0,1),progress:t/l.total,ended:t>=l.total};
  }
  function start(scene,duration,count) {
    const l=layout(duration,count);
    if(scene<0)return 0;
    if(scene>=count)return l.total-l.outro;
    return l.intro+scene*l.step;
  }
  return {at,start,layout};
})();

globalThis.MemoryFilm = class MemoryFilm {
  constructor({dialog,photos,audio,names,duration,onLetter,onClose}) {
    this.dialog=dialog;this.audio=audio;this.names=names;this.durationHint=duration;
    this.cover=photos.find(p=>p.category==='hum')||photos[0];
    this.photos=photos.filter(p=>p!==this.cover);
    this.onLetter=onLetter;this.onClose=onClose;this.scene=null;this.layerIndex=0;
    this.frame=0;this.playRequest=0;this.generation=0;this.opener=null;
    this.abort=new AbortController();
    const e=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const icon={play:'<path d="m9 5 11 7-11 7Z"/>',pause:'<path d="M8 5v14M16 5v14"/>',prev:'<path d="m15 5-8 7 8 7"/>',next:'<path d="m9 5 8 7-8 7"/>',sound:'<path d="m11 5-6 4H2v6h3l6 4Z"/><path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',full:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',replay:'<path d="M3 10a9 9 0 1 1 1 7M3 4v6h6"/>'};
    this.icons=icon;
    const svg=key=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon[key]}</svg>`;
    dialog.innerHTML=`
      <div class="film-header"><div><p class="film-eyebrow">A LITTLE FILM, A LOT OF LOVE</p><p class="film-names">${e(names.from)} <i>&amp;</i> ${e(names.to)}</p></div><button type="button" class="film-icon film-close" aria-label="Film band karo">${svg('close')}</button></div>
      <div class="film-stage" aria-label="Tasveeron ka slideshow">
        ${[0,1].map(()=>'<div class="film-layer" aria-hidden="true"><div class="film-backdrop"></div><div class="film-image-pan"><img class="film-image" alt=""></div></div>').join('')}
        <div class="film-vignette" aria-hidden="true"></div>
        <div class="film-intro"><span class="film-ornament" aria-hidden="true">&#10022;</span><p class="film-eyebrow">SIRF TUMHARE LIYE</p><h2>${e(names.to)},<br><em>meri pyaari kahani.</em></h2><p>Ek dhun. Kuch tasveerein. Aur hum.</p></div>
        <div class="film-ending" hidden><p class="film-eyebrow">YEH KAHANI YAHIN KHATAM NAHI HOTI</p><h2>Abhi toh bahut se kal<br><em>saath likhne hain.</em></h2><p>Hamesha pyaar ke saath, ${e(names.from)}.</p><div class="film-ending-actions"><button type="button" class="film-letter">Ek khat tumhare naam <span aria-hidden="true">&#9825;</span></button><button type="button" class="film-replay">${svg('replay')}Phir se dekhein</button></div></div>
      </div>
      <div class="film-caption"><p class="film-eyebrow film-scene-label">HAMARI CHHOTI SI DUNIYA</p><p class="film-caption-text"></p></div>
      <div class="film-controls"><div class="film-timeline"><span class="film-elapsed">0:00</span><label class="sr-only" for="film-seek">Song mein aage ya peechhe jaao</label><input id="film-seek" class="film-seek" type="range" min="0" max="100" value="0" step=".1"><span class="film-duration">0:00</span></div><div class="film-controls-row"><div class="film-audio-controls"><button type="button" class="film-icon film-mute" aria-label="Song mute karo" aria-pressed="false">${svg('sound')}</button><label class="sr-only" for="film-volume">Song volume</label><input id="film-volume" class="film-volume" type="range" min="0" max="1" step=".05" value=".7" aria-label="Song volume"><span class="film-track-label">Hamari dhun</span></div><div class="film-transport"><button type="button" class="film-icon film-prev" aria-label="Pichhli tasveer">${svg('prev')}</button><button type="button" class="film-play film-icon" aria-label="Film pause karo" aria-pressed="true">${svg('pause')}</button><button type="button" class="film-icon film-next" aria-label="Agli tasveer">${svg('next')}</button></div><div class="film-right-controls"><span class="film-counter"></span><button type="button" class="film-icon film-fullscreen" aria-label="Full screen kholo">${svg('full')}</button></div></div><p class="film-status" role="status" aria-live="polite"></p></div>`;
    this.$=selector=>dialog.querySelector(selector);
    this.layers=[...dialog.querySelectorAll('.film-layer')];
    const listen=(target,event,fn)=>target.addEventListener(event,fn,{signal:this.abort.signal});
    listen(this.$('.film-close'),'click',()=>this.close());
    listen(this.$('.film-play'),'click',()=>this.toggle());
    listen(this.$('.film-prev'),'click',()=>this.skip(-1));
    listen(this.$('.film-next'),'click',()=>this.skip(1));
    listen(this.$('.film-replay'),'click',()=>this.replay());
    listen(this.$('.film-letter'),'click',()=>{this.close();this.onLetter?.();});
    listen(this.$('.film-mute'),'click',()=>{audio.muted=!audio.muted;this.syncVolume();});
    listen(this.$('.film-volume'),'input',event=>{audio.volume=Number(event.target.value);audio.muted=audio.volume===0;this.syncVolume();});
    listen(this.$('.film-seek'),'input',event=>this.seek(Number(event.target.value)));
    listen(this.$('.film-fullscreen'),'click',async()=>{try{if(document.fullscreenElement===dialog)await document.exitFullscreen();else await dialog.requestFullscreen();}catch{this.status('Film isi view mein chala sakte ho.');}});
    if(!dialog.requestFullscreen)this.$('.film-fullscreen').hidden=true;
    listen(dialog,'cancel',event=>{event.preventDefault();this.close();});
    listen(dialog,'close',()=>this.cleanupClose());
    listen(dialog,'keydown',event=>{
      if(event.target.tagName==='INPUT')return;
      if(event.key==='ArrowLeft'){event.preventDefault();this.skip(-1);}
      if(event.key==='ArrowRight'){event.preventDefault();this.skip(1);}
      if(event.code==='Space'&&event.target.tagName!=='BUTTON'){event.preventDefault();this.toggle();}
    });
    listen(audio,'timeupdate',()=>{if(dialog.open)this.update();});
    listen(audio,'seeked',()=>{if(dialog.open)this.update();});
    listen(audio,'loadedmetadata',()=>{if(dialog.open)this.update();});
    listen(audio,'durationchange',()=>{if(dialog.open)this.update();});
    listen(audio,'play',()=>{if(dialog.open){this.syncPlaying();this.tick();}});
    listen(audio,'pause',()=>{cancelAnimationFrame(this.frame);this.syncPlaying();if(dialog.open)this.update();});
    listen(audio,'ended',()=>{if(dialog.open){this.update();this.syncPlaying();}});
    listen(audio,'waiting',()=>{if(dialog.open){dialog.classList.remove('is-playing');this.status('Song load ho raha hai...');}});
    listen(audio,'playing',()=>{if(dialog.open){this.status('');this.syncPlaying();}});
    listen(audio,'error',()=>{if(dialog.open){this.status('Song play nahi ho saka. Page refresh karke dobara try karo.');this.syncPlaying();}});
    listen(audio,'volumechange',()=>this.syncVolume());
    listen(window,'resize',()=>this.fitAll());
    listen(document,'visibilitychange',()=>{if(document.hidden&&dialog.open)audio.pause();});
  }
  get duration(){return Number.isFinite(this.audio.duration)&&this.audio.duration>0?this.audio.duration:this.durationHint||180;}
  format(time){const t=Math.max(0,Math.floor(Number(time)||0));return `${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;}
  status(message){this.$('.film-status').textContent=message;}
  open(opener){
    this.opener=opener||document.activeElement;this.scene=null;
    this.audio.pause();try{this.audio.currentTime=0;}catch{}
    if(!this.dialog.open)this.dialog.showModal();
    document.body.classList.add('modal-open');this.dialog.classList.add('film-open');
    this.status('');this.update();this.syncVolume();this.play();
  }
  async play(){
    const request=++this.playRequest;
    try{
      await this.audio.play();
      if(request!==this.playRequest||!this.dialog.open){this.audio.pause();return;}
      this.status('');this.syncPlaying();this.tick();
    }catch(error){if(request===this.playRequest&&this.dialog.open&&error.name!=='AbortError'){this.status('Play dabao, phir song ke saath dekhte hain.');this.syncPlaying();}}
  }
  toggle(){if(this.audio.paused){if(this.audio.ended)this.seek(0);this.play();}else{++this.playRequest;this.audio.pause();}}
  syncPlaying(){
    const playing=!this.audio.paused&&!this.audio.ended&&this.dialog.open;
    this.dialog.classList.toggle('is-playing',playing);
    const button=this.$('.film-play');
    button.setAttribute('aria-pressed',String(playing));button.setAttribute('aria-label',playing?'Film pause karo':'Film play karo');
    button.querySelector('svg').innerHTML=this.icons[playing?'pause':'play'];
  }
  syncVolume(){
    const muted=this.audio.muted||this.audio.volume===0;
    this.$('.film-mute').setAttribute('aria-pressed',String(muted));
    this.$('.film-mute').setAttribute('aria-label',muted?'Song unmute karo':'Song mute karo');
    this.$('.film-volume').value=String(this.audio.volume);
    this.$('.film-track-label').textContent=muted?'Muted':'Hamari dhun';
  }
  tick(){cancelAnimationFrame(this.frame);if(!this.dialog.open)return;this.update();if(!this.audio.paused&&!this.audio.ended)this.frame=requestAnimationFrame(()=>this.tick());}
  seek(time){try{this.audio.currentTime=Math.max(0,Math.min(this.duration,Number(time)||0));}catch{}this.update();}
  skip(offset){
    const state=MemoryFilmTimeline.at(this.audio.currentTime,this.duration,this.photos.length);
    const scene=Math.max(-1,Math.min(this.photos.length,state.scene+offset));
    // Decoders can round a seek down by a fraction of a second. Land inside the scene.
    this.seek(MemoryFilmTimeline.start(scene,this.duration,this.photos.length)+(scene>=0?.12:0));
  }
  replay(){this.scene=null;this.seek(0);this.play();}
  update(){
    const state=MemoryFilmTimeline.at(this.audio.currentTime,this.duration,this.photos.length);
    if(state.scene!==this.scene)this.showScene(state.scene,state);
    this.$('.film-seek').max=String(state.total);this.$('.film-seek').value=String(state.time);
    this.$('.film-seek').style.setProperty('--played',`${state.progress*100}%`);
    this.$('.film-seek').setAttribute('aria-valuetext',`${this.format(state.time)} / ${this.format(state.total)}`);
    this.$('.film-elapsed').textContent=this.format(state.time);this.$('.film-duration').textContent=this.format(state.total);
    this.$('.film-prev').disabled=state.scene<0;this.$('.film-next').disabled=state.scene>=this.photos.length;
    this.$('.film-counter').textContent=state.scene<0?'Hamari film':state.scene>=this.photos.length?'Hamesha hum':`${state.scene+1} / ${this.photos.length}`;
  }
  showScene(scene,state){
    this.scene=scene;const photo=scene<0||scene>=this.photos.length?this.cover:this.photos[scene];
    const nextIndex=1-this.layerIndex,layer=this.layers[nextIndex],outgoing=this.layers[this.layerIndex];
    const generation=++this.generation;const image=layer.querySelector('img');
    layer.classList.remove('active');image.alt=photo.alt;image.dataset.rotation=String(photo.rotation||0);
    layer.querySelector('.film-backdrop').style.backgroundImage=`url("${photo.url}")`;
    layer.style.setProperty('--pan-duration',`${scene<0?state.intro:scene>=this.photos.length?state.outro:state.step}s`);
    layer.classList.toggle('pan-reverse',scene%2===0);
    image.onload=()=>{if(generation===this.generation)this.fit(image);};image.src=photo.url;
    if(image.complete)this.fit(image);
    void layer.offsetWidth;
    layer.classList.add('active');layer.setAttribute('aria-hidden','false');outgoing.classList.remove('active');outgoing.setAttribute('aria-hidden','true');this.layerIndex=nextIndex;
    this.dialog.classList.toggle('is-intro',scene<0);this.dialog.classList.toggle('is-ending',scene>=this.photos.length);
    this.$('.film-intro').hidden=scene>=0;this.$('.film-ending').hidden=scene<this.photos.length;
    this.$('.film-caption-text').textContent=scene<0?'Ek raasta. Ek message. Aur hum.':scene>=this.photos.length?'Tum meri sabse pyaari kahani ho.':photo.caption;
    this.$('.film-scene-label').textContent=scene<0?'A STORY WORTH KEEPING':scene>=this.photos.length?'ABHI AUR PANNE BAAKI HAIN':photo.category==='sufiya'?this.names.to.toUpperCase():photo.category==='faizan'?this.names.from.toUpperCase():'HUM';
    const next=this.photos[scene+1];if(next){const preload=new Image();preload.src=next.url;}
  }
  fit(image){
    const stage=this.$('.film-stage');if(!image.naturalWidth||!stage.clientHeight)return;
    const rotated=Number(image.dataset.rotation)!==0;
    const availableW=Math.max(120,stage.clientWidth-30),availableH=Math.max(120,stage.clientHeight-20);
    const scale=Math.min(availableW/(rotated?image.naturalHeight:image.naturalWidth),availableH/(rotated?image.naturalWidth:image.naturalHeight));
    image.style.width=`${image.naturalWidth*scale}px`;image.style.height=`${image.naturalHeight*scale}px`;image.style.transform=`rotate(${Number(image.dataset.rotation)}deg)`;
  }
  fitAll(){this.layers.forEach(layer=>this.fit(layer.querySelector('img')));}
  close(){++this.playRequest;this.audio.pause();cancelAnimationFrame(this.frame);if(document.fullscreenElement===this.dialog)document.exitFullscreen().catch(()=>{});if(this.dialog.open)this.dialog.close();}
  cleanupClose(){++this.playRequest;this.audio.pause();cancelAnimationFrame(this.frame);this.dialog.classList.remove('is-playing','film-open');document.body.classList.remove('modal-open');this.opener?.focus({preventScroll:true});this.onClose?.();}
  destroy(){this.close();this.abort.abort();this.layers.forEach(layer=>{const img=layer.querySelector('img');img.onload=null;img.removeAttribute('src');layer.querySelector('.film-backdrop').style.backgroundImage='';});this.dialog.replaceChildren();}
};
