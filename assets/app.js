'use strict';
const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('.nav');
menuButton?.addEventListener('click', () => {
  const open = menuButton.getAttribute('aria-expanded') !== 'true';
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
  navigation.classList.toggle('open', open);
});
navigation?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  navigation.classList.remove('open');
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', 'Abrir menu');
}));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation?.classList.contains('open')) {
    navigation.classList.remove('open'); menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Abrir menu'); menuButton.focus();
  }
});
// Escrita e entrada com o mesmo princípio usado no site da ASC.
// Os elementos ficam legíveis mesmo se uma API de animação não estiver disponível.
function initEffects() {
  const preference = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : {matches:false};
  const reduced = () => Boolean(preference.matches);
  const onPreference = callback => {
    if (preference.addEventListener) preference.addEventListener('change', callback);
    else if (preference.addListener) preference.addListener(callback);
  };
  function watch(elements, enter, threshold) {
    const running = new Map();
    const check = entries => entries.forEach(entry => {
      if (entry.isIntersecting && entry.intersectionRatio >= threshold && !running.has(entry.target)) {
        running.set(entry.target, enter(entry.target));
      } else if (!entry.isIntersecting && running.has(entry.target)) {
        const cancel = running.get(entry.target); if (cancel) cancel(); running.delete(entry.target);
      }
    });
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(check, {threshold:[0, threshold]});
      elements.forEach(element => observer.observe(element));
    } else {
      let scheduled = false;
      const inspect = () => {
        scheduled = false;
        check(elements.map(target => {
          const rect = target.getBoundingClientRect();
          const visible = Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0));
          return {target, isIntersecting:visible > 0, intersectionRatio:visible / Math.max(1, rect.height)};
        }));
      };
      const request = () => { if (!scheduled) { scheduled = true; requestAnimationFrame(inspect); } };
      addEventListener('scroll', request, {passive:true}); addEventListener('resize', request); inspect();
    }
  }
  // O fade começa quando cada foto está carregada e aparece na tela.
  const photos = [...document.querySelectorAll('.hero-visual img,.style-photo img')];
  watch(photos, photo => {
    let animation;
    const show = () => {
      if (!photo.animate || !photo.naturalWidth) return;
      animation = photo.animate([{opacity:0},{opacity:1}], {
        duration:reduced() ? 400 : 1200, easing:'ease-out'
      });
    };
    if (photo.complete) show();
    else photo.addEventListener('load', show, {once:true});
    return () => {
      photo.removeEventListener('load', show);
      if (animation) animation.cancel();
    };
  }, .12);

  const blocks = [...document.querySelectorAll('.section-heading,.style-list,.experience-grid article,.booking-copy,.booking-card,.location>div,.faq>div,.closing')];
  watch(blocks, element => {
    element.classList.add('visible');
    if (!element.animate || element.contains(document.activeElement)) return () => {};
    const animation = element.animate([
      {opacity:0, transform:reduced() ? 'none' : 'translateY(38px)'},
      {opacity:1, transform:'none'}
    ], {duration:reduced() ? 400 : 1000, easing:'cubic-bezier(.16,1,.3,1)'});
    return () => animation.cancel();
  }, .12);

  // Títulos com três frases: não dependem da preferência de movimento do Windows.
  const titles = [...document.querySelectorAll('.typewriter-title')];
  const titleControls = new Map();
  titles.forEach(title => {
    let phrases;
    try { phrases = JSON.parse(title.dataset.phrases); } catch { return; }
    const first = title.querySelector('.typewriter-first');
    const second = title.querySelector('.typewriter-second');
    if (!Array.isArray(phrases) || phrases.length !== 3 || !first || !second) return;
    let index = 0, count = 0, phase = 'write', timer = null, active = false;
    const paint = () => {
      const [a,b] = phrases[index].map(text => Array.from(text));
      first.textContent = a.slice(0,count).join('');
      second.textContent = b.slice(0,Math.max(0,count-a.length)).join('');
      first.classList.toggle('typing-line-active', count <= a.length);
      second.classList.toggle('typing-line-active', count > a.length);
    };
    const schedule = delay => {
      clearTimeout(timer); timer = null;
      if (active && !document.hidden) timer = setTimeout(step,delay);
    };
    const step = () => {
      const length = phrases[index].reduce((total,line) => total + Array.from(line).length,0);
      if (phase === 'write') {
        count++; paint();
        if (count >= length) {phase='erase';schedule(2600);} else schedule(75);
      } else {
        count--; paint();
        if (count <= 0) {index=(index+1)%phrases.length;phase='write';schedule(350);} else schedule(32);
      }
    };
    const stop = () => {
      active=false; clearTimeout(timer); title.classList.remove('is-typing');
      first.textContent=phrases[index][0];second.textContent=phrases[index][1];
      first.classList.remove('typing-line-active');second.classList.remove('typing-line-active');
    };
    const start = () => {
      active=true;index=0;count=0;phase='write';title.classList.add('is-typing');paint();schedule(180);
      return stop;
    };
    document.addEventListener('visibilitychange', () => {clearTimeout(timer);if (active && !document.hidden) schedule(180);});
    titleControls.set(title,start);
  });
  watch([...titleControls.keys()], title => titleControls.get(title)(), .12);

  // Os outros títulos também se revelam letra por letra, preservando cores e quebras.
  const headings = [...document.querySelectorAll('main h1,main h2')].filter(heading => !heading.classList.contains('typewriter-title'));
  headings.forEach(heading => {
    const accessible = document.createElement('span');accessible.className='sr-only';accessible.innerHTML=heading.innerHTML;
    const visual = document.createElement('span');visual.setAttribute('aria-hidden','true');
    while (heading.firstChild) visual.append(heading.firstChild);
    heading.append(accessible,visual);
    const walker=document.createTreeWalker(visual,NodeFilter.SHOW_TEXT),nodes=[];
    while(walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const fragment=document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(word => {
        if (!word) return;
        if (/^\s+$/.test(word)) {fragment.append(document.createTextNode(word));return;}
        const wrapper=document.createElement('span');wrapper.className='clara-word';
        Array.from(word).forEach(char => {const span=document.createElement('span');span.className='clara-char';span.textContent=char;wrapper.append(span);});
        fragment.append(wrapper);
      });
      node.replaceWith(fragment);
    });
    heading.classList.add('clara-writing','clara-complete');
  });
  watch(headings, heading => {
    const chars=[...heading.querySelectorAll('.clara-char')];heading.classList.remove('clara-complete');
    chars.forEach(char => char.classList.remove('clara-written'));
    let elapsed=0,last,frame,shown=0;const duration=Math.min(3200,Math.max(1800,chars.length*75));
    const tick = time => {
      if (last!==undefined && !document.hidden) elapsed+=Math.min(time-last,64);last=time;
      const progress=Math.min(1,Math.max(0,(elapsed-180)/duration));const amount=Math.floor(progress*chars.length);
      while(shown<amount) chars[shown++].classList.add('clara-written');
      if(progress<1) frame=requestAnimationFrame(tick);else heading.classList.add('clara-complete');
    };
    frame=requestAnimationFrame(tick);
    return () => {cancelAnimationFrame(frame);heading.classList.add('clara-complete');};
  },.25);
  const whatsapp=document.querySelector('.floating-wa');let waAnimation;
  const stopWA = () => {if(waAnimation)waAnimation.cancel();};
  const startWA = () => {
    stopWA();if(!whatsapp || !whatsapp.animate || document.hidden || reduced() || whatsapp.matches(':hover,:focus'))return;
    waAnimation=whatsapp.animate([{transform:'translateX(0)'},{transform:'translateX(-12px)'},{transform:'translateX(0)'}],{duration:5000,iterations:Infinity,easing:'ease-in-out'});
  };
  if(whatsapp){whatsapp.addEventListener('mouseenter',stopWA);whatsapp.addEventListener('mouseleave',startWA);whatsapp.addEventListener('focus',stopWA);whatsapp.addEventListener('blur',startWA);document.addEventListener('visibilitychange',startWA);onPreference(startWA);startWA();}
  document.documentElement.dataset.claraEffects='ready';
}
try {initEffects();} catch(error) {
  document.documentElement.dataset.claraEffects='error';
  document.querySelectorAll('.clara-writing').forEach(heading => heading.classList.add('clara-complete'));
  document.querySelectorAll('.reveal-pending').forEach(element => {element.classList.remove('reveal-pending');element.classList.add('visible');});
  console.warn('Não foi possível iniciar um dos efeitos da Clara.',error);
}
const styleRows = [...document.querySelectorAll('.style-row')];
styleRows.forEach(row => row.addEventListener('toggle', () => {
  if (row.open) styleRows.forEach(other => { if (other !== row) other.open = false; });
}));
document.querySelectorAll('.choose-style').forEach(link => link.addEventListener('click', () => {
  document.getElementById('service').value = link.dataset.service;
}));
const form = document.getElementById('booking-form');
let busy = false;
form?.addEventListener('submit', async event => {
  if (!window.fetch) return;
  event.preventDefault();
  if (busy) return;
  const button = document.getElementById('booking-submit');
  const caption = button.querySelector('span');
  const error = document.getElementById('booking-error');
  const fallback = document.getElementById('booking-fallback');
  const fallbackLink = document.getElementById('booking-fallback-link');
  busy = true; button.disabled = true; caption.textContent = 'Registrando seu pedido…'; error.hidden = true;
  if (fallback) fallback.hidden = true;
  try {
    const response = await fetch(form.action, {
      method: 'POST', body: new FormData(form), headers: { 'Accept': 'application/json' }, credentials: 'same-origin'
    });
    let result;
    try { result = await response.json(); } catch { throw new Error('Não foi possível acessar a agenda. Tente novamente ou use o botão WhatsApp.'); }
    if (!response.ok) {
      if (fallback && fallbackLink && typeof result.whatsapp_link === 'string' && result.whatsapp_link.startsWith('https://wa.me/')) {
        fallbackLink.href = result.whatsapp_link; fallback.hidden = false;
      }
      throw new Error(result.error || 'Não foi possível salvar o pedido.');
    }
    if (!result.id || !result.link?.startsWith('https://wa.me/')) throw new Error('A resposta da agenda não pôde ser verificada. Tente novamente.');
    document.getElementById('booking-reference').textContent = result.id;
    document.getElementById('booking-whatsapp').href = result.link;
    form.hidden = true;
    const success = document.getElementById('booking-success'); success.hidden = false; success.focus();
  } catch (err) {
    error.textContent = err.message || 'Não foi possível salvar. Tente novamente.';
    error.hidden = false;
  } finally {
    busy = false; button.disabled = false; caption.textContent = 'Salvar pedido e continuar no WhatsApp';
  }
});
