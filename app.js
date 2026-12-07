'use strict';

(() => {
  const $ = (selector, parent = document) => parent.querySelector(selector);
  const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
  const escapeHTML = (value) => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const fromBase64 = value => Uint8Array.from(atob(value), char => char.charCodeAt(0));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const lockedTitle = document.title;
  let memory = null;
  let chapter = 0;
  let photos = [];
  let visiblePhotos = [];
  let photoIndex = 0;
  let objectURLs = [];
  let countdownTimer;
  let observer;
  let photoOpener;
  let song = null;
  let film = null;
  const experience = $('#experience');
  const lightbox = $('#lightbox');

  $('#show-password').addEventListener('click', event => {
    const input = $('#password');
    const showing = input.type === 'password';
    input.type = showing ? 'text' : 'password';
    event.currentTarget.textContent = showing ? 'Chhupao' : 'Dikhao';
    event.currentTarget.setAttribute('aria-pressed', String(showing));
    event.currentTarget.setAttribute('aria-label', showing ? 'Password chhupao' : 'Password dikhao');
    input.focus();
  });

  $('#unlock-form').addEventListener('submit', async event => {
    event.preventDefault();
    const status = $('#unlock-status');
    const button = $('#unlock-button');
    if (button.disabled || !experience.hidden) return;
    if (!crypto.subtle) {
      status.textContent = 'Chrome ya Edge mein kholo, ya VS Code Live Server se chalao.';
      return;
    }
    if (!window.MEMORY_VAULT) {
      status.textContent = 'vault.js file nahi mili. Saari website files ek hi folder mein rakho.';
      return;
    }
    button.disabled = true;
    button.textContent = 'Tumhari kahani khul rahi hai…';
    status.textContent = '';
    let authenticated = false;
    try {
      const vault = window.MEMORY_VAULT;
      const material = await crypto.subtle.importKey('raw', new TextEncoder().encode($('#password').value), 'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey({name:'PBKDF2',salt:fromBase64(vault.salt),iterations:vault.iterations,hash:'SHA-256'}, material, {name:'AES-GCM',length:256}, false, ['decrypt']);
      const decrypted = await crypto.subtle.decrypt({name:'AES-GCM',iv:fromBase64(vault.iv)}, key, fromBase64(vault.ciphertext));
      const data = JSON.parse(new TextDecoder().decode(decrypted));
      if (!data.chapters?.length || !data.photos?.length) throw new Error('Invalid memory bundle');
      authenticated = true;
      memory = data;
      $('#password').value = '';
      photos = memory.photos.map(photo => {
        const url = URL.createObjectURL(new Blob([fromBase64(photo.data)], {type:photo.mime}));
        objectURLs.push(url);
        return {...photo, url};
      });
      prepareSong();
      renderExperience();
      const lockScreen = $('#lock-screen');
      lockScreen.classList.add('unlocking');
      if (!reducedMotion.matches) await new Promise(resolve => setTimeout(resolve, 500));
      lockScreen.hidden = true;
      lockScreen.classList.remove('unlocking');
      experience.hidden = false;
      document.body.classList.remove('is-locked');
      document.title = `${memory.names.from} & ${memory.names.to} — Hamari kahani`;
      window.scrollTo(0, 0);
      $('#hero-title').focus({preventScroll:true});
      revealSections();
      scatterPetals();
    } catch (error) {
      if (authenticated) console.error('Memory startup failed:', error);
      status.textContent = 'Chaabi thodi alag hai. Password dobara check karo ♡';
      if (authenticated) status.textContent = 'Website load nahi ho paayi. Page refresh karke dobara try karo.';
      $('#password').focus();
    } finally {
      button.disabled = false;
      button.innerHTML = 'Kahani kholo <span aria-hidden="true">♡</span>';
    }
  });

  function renderExperience() {
    const e = escapeHTML;
    const m = memory;
    const dedicationHTML = e(m.ui.dedication).replaceAll('&lt;br&gt;', '<br>').replaceAll('&lt;em&gt;', '<em>').replaceAll('&lt;/em&gt;', '</em>');
    const cover = photos.find(p => p.category === 'hum') || photos[0];
    experience.innerHTML = `
      <a class="skip-link" href="#kahani">Seedhe kahani par jaao</a>
      <header class="site-header">
        <div class="container header-inner">
          <a class="wordmark" href="#home">${e(m.names.from)} <span>&</span> ${e(m.names.to)}</a>
          <nav class="main-nav" aria-label="Website navigation"><a href="#kahani">Hamari kahani</a><a href="#tasveerein">Tasveerein</a><a href="#khat">Tumhare naam</a></nav>
          <div class="header-controls"><button id="sound-button" class="sound-button" type="button" aria-pressed="false"><span class="sound-icon" aria-hidden="true">♫</span><span id="sound-label">Song chalao</span></button><button id="lock-button" class="lock-button" type="button" aria-label="Website dobara lock karo">Lock</button></div>
        </div><div class="reading-progress" id="reading-progress" aria-hidden="true"></div>
      </header>
      <main id="home">
        <section class="container hero" aria-labelledby="hero-title">
          <div class="hero-copy"><p class="eyebrow">${e(m.hero.eyebrow)}</p><h1 id="hero-title" tabindex="-1">${e(m.hero.lines[0])}<br>${e(m.hero.lines[1])}<em>${e(m.hero.lines[2])}</em></h1><p class="hero-description">${e(m.hero.description)}</p><div class="hero-actions"><button class="button button-wine" id="hero-film" type="button"><span class="tiny-play" aria-hidden="true"></span>Hamari film chalao</button><a class="text-link" href="#kahani">Kahani padho</a></div><p class="hero-note">${e(m.hero.note)}</p></div>
          <div class="hero-art"><div class="hero-photo"><img src="${cover.url}" alt="${e(cover.alt)}" fetchpriority="high"></div><div class="hero-stamp" aria-hidden="true"><span>A LITTLE</span><b>F & S</b><span>LOVE STORY</span></div><p class="hero-caption">${e(m.hero.caption)}</p></div>
        </section>
        <div class="memory-ribbon"><div class="container ribbon-inner"><span>${e(m.ui.ribbon[0])}</span><span class="ribbon-star" aria-hidden="true">✧</span><span>${e(m.ui.ribbon[1])}</span><span class="ribbon-star" aria-hidden="true">✧</span><span>${e(m.ui.ribbon[2])}</span></div></div>
        <section class="container dedication reveal"><span class="flourish" aria-hidden="true">❦</span><h2>${dedicationHTML}</h2><p>${e(m.dedication.note)}<br><span>— ${e(m.names.from)}</span></p></section>
        <section class="story-section" id="kahani" aria-labelledby="story-heading"><div class="container"><div class="section-top reveal"><div><p class="eyebrow section-kicker">DIL KI KITAAB SE</p><h2 id="story-heading" class="section-heading">Hamari kahani.</h2></div><p class="section-intro">Kuch chhote pal, kuch badi feelings.<br>Har panne par thoda main, thoda tum.</p></div><div class="story-layout"><div class="chapter-tabs" role="tablist" aria-label="Kahani ke panne" aria-orientation="vertical">${m.chapters.map((c,i)=>`<button class="chapter-tab" type="button" role="tab" id="chapter-tab-${i}" aria-controls="story-panel" aria-selected="${i===0}" tabindex="${i===0?0:-1}" data-chapter="${i}"><span aria-hidden="true">${i+1}.</span>${e(c.tab)}</button>`).join('')}</div><div id="story-panel" class="story-page" role="tabpanel" tabindex="0" aria-labelledby="chapter-tab-0"><div id="chapter-content"></div><div class="page-controls"><button id="chapter-prev" type="button">Pichhla panna</button><span id="page-counter" class="page-counter" aria-live="polite"></span><button id="chapter-next" type="button">Agla panna</button></div></div></div></div></section>
        <section class="call-memory"><div class="container call-layout"><div class="reveal"><p class="eyebrow">WOH PEHLI CALL</p><h2>Lafz chup the.<br><em>Dil bol rahe the.</em></h2><p>${e(m.ui.call)}</p></div><div class="voice-art reveal"><span class="voice-heart" aria-hidden="true">♡</span><div class="waveform" aria-hidden="true">${Array.from({length:35},(_,i)=>`<i style="--height:${12+Math.round(Math.abs(Math.sin(i*1.7))*43)}px;--delay:${-i*.17}s"></i>`).join('')}</div><p class="voice-quote">Kuch khamoshiyaan,<br>saari baaton se pyaari hoti hain.</p><p class="voice-label">EK YAAD, JO HAMESHA SAATH RAHEGI</p></div></div></section>
        <section class="gallery-section container" id="tasveerein" aria-labelledby="gallery-heading"><div class="gallery-top reveal"><div><p class="eyebrow section-kicker">DIL MEIN SAMBHAAL KAR</p><h2 id="gallery-heading" class="section-heading">Tasveerein bhi.<br><em>Dhadkanein bhi.</em></h2></div><p class="gallery-note">Ek-ek tasveer, hamari dhun ke saath.<br>Ek chhoti si film, sirf tumhare naam.</p></div><div class="cinema-invitation reveal"><div class="cinema-poster"><img src="${cover.url}" alt="${e(cover.alt)}" loading="lazy"><div class="cinema-poster-shade"></div><span class="cinema-emblem" aria-hidden="true">F &amp; S</span></div><div class="cinema-invitation-copy"><p class="eyebrow">A LITTLE FILM, JUST FOR YOU</p><h3>Ek dhun.<br>Kuch tasveerein.<br><em>Bahut saara pyaar.</em></h3><p>Bas play karo. Aage ke kuch pal, sirf hamare.</p><button class="button button-gold" id="gallery-film" type="button"><span class="tiny-play" aria-hidden="true"></span>Film shuru karein</button><span class="cinema-details">19 photographs &middot; hamari dhun &middot; hamari duniya</span></div></div><details class="album-drawer"><summary>Saari tasveerein ek saath dekho <span aria-hidden="true">+</span></summary><div class="gallery-toolbar"><div class="gallery-filters" aria-label="Photo filter">${[['all','Saari'],['sufiya',m.names.to],['faizan',m.names.from],['hum','Hum']].map(([filter,label],i)=>`<button class="filter-button" data-filter="${filter}" type="button" aria-pressed="${i===0}">${e(label)}</button>`).join('')}</div><span id="album-count" class="album-count" aria-live="polite"></span></div><div id="photo-grid" class="photo-grid"></div></details><p class="gallery-end">Har tasveer mein ek wajah, tumse phir pyaar karne ki.</p></section>
        <section class="future-section" id="agla-panna"><div class="container future-layout"><div class="reveal"><p class="eyebrow section-kicker">ABHI AUR PANNE BAAKI HAIN</p><h2>Ek khwaab.<br>Do parivaar.<br><em>Bahut si duaaein.</em></h2><p class="future-description">${e(m.ui.future)}</p></div><div class="date-card reveal"><p class="month-label">${e(m.ui.month)}</p><p class="day-number">${e(m.ui.day)}</p><p class="day-year">${e(m.ui.year)}</p><p class="date-note" id="date-note">Us umeed bhare din tak…</p><div class="countdown" id="countdown" aria-label="${e(m.milestone.label)} tak baaki waqt"><div><b id="days">00</b><span>din</span></div><div><b id="hours">00</b><span>ghante</span></div><div><b id="minutes">00</b><span>minute</span></div><div><b id="seconds">00</b><span>second</span></div></div></div></div></section>
        <section class="container letter-section" id="khat" aria-labelledby="letter-heading"><div class="reveal"><p class="eyebrow section-kicker">SIRF TUMHARE NAAM</p><h2 class="section-heading" id="letter-heading">Ek khat, dil se.</h2><p class="section-intro">Kuch baatein jo dil mein rehti hain.<br>Aaj unhe tumhare naam kar raha hoon.</p></div><div class="letter-closed" id="letter-closed"><div class="letter-seal" aria-hidden="true">♥</div><p>For ${e(m.names.to)}, with all my heart.</p><button id="open-letter" class="button button-wine" type="button" aria-expanded="false" aria-controls="letter-paper">Apna khat kholo <span aria-hidden="true">♡</span></button></div><article id="letter-paper" class="letter-paper" hidden tabindex="-1" aria-label="${e(m.names.from)} ka khat"><h3>${e(m.letter.greeting)}</h3>${m.letter.paragraphs.map(p=>`<p>${e(p)}</p>`).join('')}<p class="signature">${e(m.letter.signature)}</p><p class="letter-ps">${e(m.letter.ps)}</p></article><div class="letter-actions" id="letter-actions" hidden><button id="close-letter" class="button button-outline" type="button">Khat sambhaal do</button></div></section>
      </main>
      <footer class="site-footer"><p class="footer-monogram">${e(m.names.from[0])} & ${e(m.names.to[0])}</p><p class="footer-line">Tum meri sabse pyaari kahani ho.</p><p class="footer-small">EK MESSAGE SE… BAHUT SAARE KAL TAK.</p><a class="back-top" href="#home">Phir se shuru karein?</a></footer>`;

    chapter = 0;
    showChapter(0);
    filterPhotos('all');
    $$('.chapter-tab').forEach(tab => tab.addEventListener('click', () => showChapter(Number(tab.dataset.chapter))));
    $('.chapter-tabs').addEventListener('keydown', event => {
      const tab = event.target.closest('[role=tab]');
      if (!tab) return;
      const keys = ['ArrowDown','ArrowUp','ArrowRight','ArrowLeft','Home','End'];
      if (!keys.includes(event.key)) return;
      event.preventDefault();
      let next = Number(tab.dataset.chapter);
      if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = m.chapters.length - 1;
      else next = (next + (['ArrowDown','ArrowRight'].includes(event.key)?1:-1) + m.chapters.length) % m.chapters.length;
      showChapter(next);
      $(`#chapter-tab-${next}`).focus();
    });
    const moveChapter = offset => {
      showChapter(chapter + offset);
      if (window.innerWidth < 800) $('#story-panel').scrollIntoView({behavior:reducedMotion.matches?'instant':'smooth',block:'start'});
    };
    $('#chapter-prev').addEventListener('click', () => moveChapter(-1));
    $('#chapter-next').addEventListener('click', () => moveChapter(1));
    $$('.filter-button').forEach(button => button.addEventListener('click', () => filterPhotos(button.dataset.filter)));
    $('#open-letter').addEventListener('click', openLetter);
    $('#close-letter').addEventListener('click', () => {
      $('#letter-paper').hidden = true;
      $('#letter-actions').hidden = true;
      $('#letter-closed').hidden = false;
      $('#open-letter').setAttribute('aria-expanded','false');
      $('#open-letter').focus();
    });
    $('#lock-button').addEventListener('click', lock);
    $('#sound-button').addEventListener('click', toggleAudio);
    film = new MemoryFilm({dialog:$('#memory-film'),photos,audio:song,names:m.names,duration:m.song.duration,onLetter:openLetter,onClose:syncSongButton});
    $('#hero-film').addEventListener('click', event => film.open(event.currentTarget));
    $('#gallery-film').addEventListener('click', event => film.open(event.currentTarget));
    syncSongButton();
    updateCountdown();
    countdownTimer = setInterval(updateCountdown,1000);
  }

  function showChapter(index) {
    if (!memory || index < 0 || index >= memory.chapters.length) return;
    chapter = index;
    const c = memory.chapters[index];
    const e = escapeHTML;
    $('#chapter-content').innerHTML = `<div class="chapter-animate"><p class="chapter-label">${e(c.label)}</p><h3>${e(c.title)}</h3><div class="story-paragraphs">${c.paragraphs.map(p=>`<p>${e(p)}</p>`).join('')}</div><blockquote>${e(c.quote)}</blockquote></div>`;
    $('#story-panel').setAttribute('aria-labelledby', `chapter-tab-${index}`);
    $$('.chapter-tab').forEach((tab,i) => {tab.setAttribute('aria-selected',String(i===index));tab.tabIndex=i===index?0:-1;});
    $('#page-counter').textContent = `${index+1} / ${memory.chapters.length}`;
    $('#chapter-prev').disabled = index===0;
    $('#chapter-next').disabled = index===memory.chapters.length-1;
  }

  function filterPhotos(filter) {
    visiblePhotos = photos.filter(photo=>filter==='all' || photo.category===filter);
    $$('.filter-button').forEach(button=>button.setAttribute('aria-pressed', String(button.dataset.filter===filter)));
    $('#album-count').textContent = `${visiblePhotos.length} tasveerein`;
    $('#photo-grid').innerHTML = visiblePhotos.map((photo,i)=> {
      const rotated = photo.rotation ? ' sideways-frame' : '';
      const ratio = photo.rotation ? '16/9' : (photo.source===19?'5/7':photo.category==='faizan'?'3/4':'9/13');
      return `<button class="photo-card" type="button" data-photo="${i}" aria-label="Photo kholo: ${escapeHTML(photo.alt)}"><span class="photo-frame${rotated}" style="display:block;--ratio:${ratio};--position:${escapeHTML(photo.position||'center')}"><img src="${photo.url}" alt="${escapeHTML(photo.alt)}" loading="lazy" decoding="async"></span><span class="photo-caption"><span>${escapeHTML(photo.caption)}</span><span aria-hidden="true">♡</span></span></button>`;
    }).join('');
    $$('.photo-card').forEach(button=>button.addEventListener('click',()=>{
      photoOpener=button;
      photoIndex=Number(button.dataset.photo);
      showPhoto();
      lightbox.showModal();
      document.body.classList.add('modal-open');
    }));
  }

  function showPhoto() {
    const photo=visiblePhotos[photoIndex];
    const img=$('#lightbox-image');
    img.src=photo.url;
    img.alt=photo.alt;
    img.style.transform=photo.rotation?`rotate(${photo.rotation}deg)`:'';
    if (photo.rotation) {
      const maxWidth=Math.max(140,window.innerWidth-110), maxHeight=window.innerHeight-160;
      const width=Math.min(maxHeight,maxWidth*9/16);
      img.style.width=`${width}px`;img.style.height=`${width*16/9}px`;
      img.style.maxWidth='none';img.style.maxHeight='none';img.style.flexShrink='0';
    } else {img.removeAttribute('style');}
    $('#lightbox-caption').textContent=photo.caption;
    $('#photo-count').textContent=`${photoIndex+1} / ${visiblePhotos.length}`;
    $('#photo-prev').disabled=visiblePhotos.length<2;
    $('#photo-next').disabled=visiblePhotos.length<2;
  }
  function movePhoto(offset) {if(!visiblePhotos.length)return;photoIndex=(photoIndex+offset+visiblePhotos.length)%visiblePhotos.length;showPhoto();}
  $('#photo-prev').addEventListener('click',()=>movePhoto(-1));
  $('#photo-next').addEventListener('click',()=>movePhoto(1));
  $('.lightbox-close').addEventListener('click',()=>lightbox.close());
  lightbox.addEventListener('close',()=>{document.body.classList.remove('modal-open');$('#lightbox-image').removeAttribute('src');photoOpener?.focus();});
  lightbox.addEventListener('click',event=>{if(event.target===lightbox)lightbox.close();});
  lightbox.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'){event.preventDefault();movePhoto(-1);}if(event.key==='ArrowRight'){event.preventDefault();movePhoto(1);}});
  let touchStart;
  lightbox.addEventListener('touchstart',event=>{touchStart=event.touches[0].clientX;},{passive:true});
  lightbox.addEventListener('touchend',event=>{if(touchStart===undefined)return;const delta=event.changedTouches[0].clientX-touchStart;if(Math.abs(delta)>65)movePhoto(delta<0?1:-1);touchStart=undefined;},{passive:true});

  function updateCountdown() {
    if(!memory)return;
    const difference=new Date(memory.milestone.date).getTime()-Date.now();
    if(difference<=0){$('#countdown').hidden=true;$('#date-note').textContent='Ek umeed bhare din ka panna. Agla panna hum saath likhenge.';return;}
    const seconds=Math.floor(difference/1000);
    $('#days').textContent=String(Math.floor(seconds/86400)).padStart(2,'0');
    $('#hours').textContent=String(Math.floor(seconds/3600)%24).padStart(2,'0');
    $('#minutes').textContent=String(Math.floor(seconds/60)%60).padStart(2,'0');
    $('#seconds').textContent=String(seconds%60).padStart(2,'0');
  }

  function revealSections() {
    if(!('IntersectionObserver' in window)){$$('.reveal').forEach(el=>el.classList.add('visible'));return;}
    observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('visible');observer.unobserve(entry.target);}}),{threshold:.08});
    $$('.reveal').forEach(el=>observer.observe(el));
  }
  window.addEventListener('scroll',()=>{
    const progress=$('#reading-progress');
    if(!progress)return;
    const height=document.documentElement.scrollHeight-window.innerHeight;
    progress.style.width=`${height>0?Math.min(100,window.scrollY/height*100):0}%`;
  },{passive:true});
  window.addEventListener('resize',()=>{if(lightbox.open)showPhoto();},{passive:true});

  function scatterPetals() {
    if(reducedMotion.matches)return;
    const holder=$('#petals');
    holder.replaceChildren();
    for(let i=0;i<22;i++){
      const petal=document.createElement('span');petal.className='petal';
      petal.style.cssText=`--left:${Math.random()*100}vw;--color:${['#c68e98','#d9b487','#a66074'][i%3]};--duration:${4+Math.random()*3}s;--delay:${Math.random()*1.6}s;--drift:${Math.random()*150-75}px`;
      holder.append(petal);petal.addEventListener('animationend',()=>petal.remove(),{once:true});
    }
  }

  function openLetter() {
    $('#letter-paper').hidden = false;
    $('#letter-actions').hidden = false;
    $('#open-letter').setAttribute('aria-expanded','true');
    $('#letter-closed').hidden = true;
    requestAnimationFrame(() => {
      $('#letter-paper').focus({preventScroll:true});
      $('#letter-paper').scrollIntoView({behavior:reducedMotion.matches?'instant':'smooth',block:'start'});
    });
    scatterPetals();
  }

  function prepareSong() {
    if(!memory.song?.data)throw new Error('The selected song is missing.');
    const url=URL.createObjectURL(new Blob([fromBase64(memory.song.data)],{type:memory.song.mime||'audio/mpeg'}));
    objectURLs.push(url);
    song=new Audio(url);song.preload='auto';song.volume=.7;
    song.addEventListener('play',syncSongButton);
    song.addEventListener('pause',syncSongButton);
    song.addEventListener('ended',syncSongButton);
    song.addEventListener('error',()=>{if($('#sound-label'))$('#sound-label').textContent='Song dobara try karo';});
  }
  function syncSongButton() {
    if(!$('#sound-label'))return;
    const playing=!!song&&!song.paused&&!song.ended;
    $('#sound-label').textContent=playing?'Song roko':'Song chalao';
    $('#sound-button').setAttribute('aria-pressed',String(playing));
  }
  async function toggleAudio() {
    if(!song)return;
    if(!song.paused){song.pause();return;}
    try{await song.play();syncSongButton();}
    catch{if($('#sound-label'))$('#sound-label').textContent='Song dobara try karo';}
  }
  function stopAudio() {song?.pause();syncSongButton();}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAudio();});

  function lock() {
    if(lightbox.open)lightbox.close();
    film?.destroy();film=null;
    stopAudio();if(song){song.removeAttribute('src');song.load();song=null;}
    clearInterval(countdownTimer);observer?.disconnect();
    objectURLs.forEach(url=>URL.revokeObjectURL(url));objectURLs=[];
    memory=null;photos=[];visiblePhotos=[];photoOpener=null;
    experience.hidden=true;experience.replaceChildren();$('#petals').replaceChildren();
    $('#lock-screen').hidden=false;document.body.classList.add('is-locked');document.body.classList.remove('modal-open');
    document.title=lockedTitle;$('#password').value='';$('#password').type='password';
    $('#show-password').textContent='Dikhao';$('#show-password').setAttribute('aria-pressed','false');$('#show-password').setAttribute('aria-label','Password dikhao');
    $('#unlock-status').textContent='';history.replaceState(null,'',location.pathname+location.search);window.scrollTo(0,0);$('#password').focus({preventScroll:true});
  }
  window.addEventListener('pagehide',()=>{if(memory)lock();});
})();
