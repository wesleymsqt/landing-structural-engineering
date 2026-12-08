/* =========================================================
   Tirante Engenharia Estrutural · orquestração da página
   Three.js (cena) + GSAP/ScrollTrigger (timelines) + Lenis (scroll)
   ========================================================= */
import { createStructureScene, STAGES } from './scene.js';

/* ---------- Configuração (troque aqui) ----------
   Escritório fictício: tudo abaixo é placeholder até haver um cliente real.
   Nunca coloque um contato que não foi confirmado. */
const CONFIG = {
  company: 'Tirante Engenharia Estrutural',
  engineer: 'Eng. Civil Nome Sobrenome',
  crea: 'CREA 000000000-0',
  // WhatsApp com DDI + DDD, só dígitos (ex.: '5585999999999').
  // Preenchido, o formulário e o botão flutuante abrem o WhatsApp com a mensagem pronta.
  whatsapp: '',
  // E-mail usado quando não houver WhatsApp
  email: '',
  instagram: '', // URL completa do perfil
  linkedin: '',  // URL completa da página
  // Fotos em assets/fotos/ (engenheiro.jpg, projeto-1.jpg … projeto-4.jpg).
  // Enquanto false, a página usa a marca e os desenhos em blueprint.
  photos: false,
  // true mostra os avisos "ilustrativos" em números, projetos e depoimentos
  demo: true,
};

const { gsap, ScrollTrigger, Lenis } = window;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = window.matchMedia('(max-width: 768px)').matches;
const lowPower = (navigator.hardwareConcurrency || 8) <= 4;

const cleanups = [];
const on = (target, type, fn, opts) => {
  target.addEventListener(type, fn, opts);
  cleanups.push(() => target.removeEventListener(type, fn, opts));
};

/* ---------- Conteúdo vindo do CONFIG ---------- */
document.documentElement.classList.toggle('is-demo', CONFIG.demo);
document.querySelectorAll('[data-cfg]').forEach((el) => {
  const v = CONFIG[el.dataset.cfg];
  if (v) el.textContent = v;
});

const hasWhats = /^\d{12,13}$/.test(CONFIG.whatsapp);
const hasEmail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(CONFIG.email);
const waLink = (text) => `https://wa.me/${CONFIG.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

// Contatos no rodapé: só aparecem os que estiverem preenchidos
const contacts = document.querySelector('[data-contacts]');
const addContact = (label, href) => {
  const p = document.createElement('p');
  const a = document.createElement('a');
  a.textContent = label;
  a.href = href;
  if (href.startsWith('http')) { a.target = '_blank'; a.rel = 'noopener'; }
  p.append(a);
  contacts.prepend(p);
};
if (CONFIG.linkedin) addContact('LinkedIn', CONFIG.linkedin);
if (CONFIG.instagram) addContact('Instagram', CONFIG.instagram);
if (hasEmail) addContact(CONFIG.email, `mailto:${CONFIG.email}`);
if (hasWhats) addContact('WhatsApp', waLink());

const waFloat = document.querySelector('.wa-float');
if (hasWhats) {
  waFloat.href = waLink('Olá! Vim pelo site e gostaria de um orçamento de projeto estrutural.');
  waFloat.target = '_blank';
  waFloat.rel = 'noopener';
} else {
  waFloat.setAttribute('aria-label', 'Pedir orçamento');
}

/* ---------- Fotos (opcionais) por cima dos desenhos ---------- */
if (CONFIG.photos) {
  document.querySelectorAll('[data-photo]').forEach((box) => {
    const img = new Image();
    img.decoding = 'async';
    img.loading = 'lazy';
    img.alt = box.dataset.alt || '';
    img.onload = () => box.querySelector('.portrait__art')?.remove();
    img.onerror = () => img.remove();
    img.src = box.dataset.photo;
    (box.querySelector('.pj__art') || box).prepend(img);
  });
}

/* ---------- Cena 3D ---------- */
let scene3d = null;
const canvas = document.getElementById('scene');
try {
  scene3d = createStructureScene(canvas, { isMobile, lowPower, reducedMotion });
} catch (err) {
  console.warn('WebGL indisponível, usando o desenho estático.', err);
  document.body.classList.add('no-webgl');
  canvas.remove();
}

/* ---------- Lenis + ScrollTrigger (um único loop: ticker do GSAP) ---------- */
gsap.registerPlugin(ScrollTrigger);
let lenis = null;
if (!reducedMotion) {
  lenis = new Lenis({ duration: 1.15, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
}

const hero = document.getElementById('hero');
let heroVisible = true;
let pageVisible = !document.hidden;
let needsRender = true;

// Carimbo: mostra a etapa da montagem que está na tela
const stamp = document.querySelector('.stamp');
const stN = stamp.querySelector('[data-stage-n]');
const stTitle = stamp.querySelector('[data-stage-title]');
const stSpec = stamp.querySelector('[data-stage-spec]');
const stBars = [...stamp.querySelectorAll('.stamp__bar i')];
let shownStage = 0;
const showStage = (i) => {
  shownStage = i;
  stN.textContent = `E-0${i + 1}`;
  stTitle.textContent = STAGES[i].title;
  stSpec.textContent = STAGES[i].spec;
  stBars.forEach((b, k) => b.classList.toggle('is-on', k <= i));
  stamp.classList.remove('is-swap');
  void stamp.offsetWidth; // reinicia a animação
  stamp.classList.add('is-swap');
};
const updateStamp = () => {
  if (!scene3d) return;
  const i = scene3d.currentStage();
  if (i !== shownStage) showStage(i);
};
if (reducedMotion) showStage(1);

const tick = (time, deltaTime) => {
  lenis?.raf(time * 1000);
  if (!scene3d || !heroVisible || !pageVisible) return;
  if (reducedMotion && !needsRender) return; // render sob demanda
  scene3d.render(Math.min(deltaTime / 1000, 0.05));
  if (!reducedMotion) updateStamp();
  needsRender = false;
};
gsap.ticker.add(tick);
gsap.ticker.lagSmoothing(0);
cleanups.push(() => gsap.ticker.remove(tick));

on(document, 'visibilitychange', () => { pageVisible = !document.hidden; });

const heroObserver = new IntersectionObserver(([entry]) => { heroVisible = entry.isIntersecting; }, { threshold: 0 });
heroObserver.observe(hero);
cleanups.push(() => heroObserver.disconnect());

let resizeRaf;
on(window, 'resize', () => {
  cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => {
    scene3d?.resize();
    needsRender = true;
  });
});

// O prédio acompanha o cursor; clique ou toque no hero sopra uma rajada de vento
if (!reducedMotion) {
  const onPointer = (e) => {
    if (!heroVisible) return;
    scene3d?.setPointer((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
  };
  on(window, 'pointermove', onPointer, { passive: true });
  on(hero, 'pointerdown', (e) => {
    onPointer(e);
    if (!e.target.closest('a, button, .stamp')) scene3d?.gust();
  }, { passive: true });
  on(document.documentElement, 'pointerleave', () => scene3d?.setPointer(0, 0));
}

/* ---------- Header e botão flutuante ---------- */
const header = document.querySelector('.site-header');
const contato = document.getElementById('contato');
const onScrollHeader = () => {
  header.classList.toggle('is-scrolled', window.scrollY > 40);
  const r = contato.getBoundingClientRect();
  waFloat.classList.toggle('is-hidden', window.scrollY < hero.offsetHeight - window.innerHeight || (r.top < window.innerHeight && r.bottom > 0));
};
on(window, 'scroll', onScrollHeader, { passive: true });
onScrollHeader();

/* ---------- Âncoras com Lenis (e serviço pré-selecionado no formulário) ---------- */
const form = document.getElementById('contact-form');
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  on(a, 'click', (e) => {
    if (a.target === '_blank') return; // já virou link externo
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const el = document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    if (a.dataset.topic) {
      const radio = form.querySelector(`input[name="assunto"][value="${a.dataset.topic}"]`);
      if (radio) radio.checked = true;
    }
    if (lenis) lenis.scrollTo(el, { offset: id === '#topo' ? 0 : -20 });
    else el.scrollIntoView();
    if (id !== '#topo') history.replaceState(null, '', id);
  });
});

/* ---------- FAQ: só uma resposta aberta por vez ---------- */
const qas = [...document.querySelectorAll('.qa')];
qas.forEach((d) => on(d, 'toggle', () => {
  if (d.open) qas.forEach((o) => { if (o !== d) o.open = false; });
  ScrollTrigger.refresh();
}));

/* ---------- Animações ---------- */
const fill = document.querySelector('.steps__fill');
const steps = [...document.querySelectorAll('.step')];

if (reducedMotion) {
  steps.forEach((s) => s.classList.add('is-on'));
} else {
  // Abertura: as fundações e os primeiros pavimentos se montam
  if (scene3d) {
    scene3d.rig.intro = 1;
    gsap.to(scene3d.rig, { intro: 0, duration: 2.6, ease: 'power2.out', delay: 0.1 });
  }
  gsap.from('.hero__content > *', { y: 40, opacity: 0, duration: 1.1, ease: 'power3.out', stagger: 0.09, delay: 0.2 });
  gsap.from('.stamp', { y: 24, opacity: 0, duration: 0.9, ease: 'power3.out', delay: 1 });

  // Scroll do hero: o prédio termina de subir, mostra as cargas e o vento
  ScrollTrigger.create({
    trigger: hero,
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate: (self) => scene3d?.setScroll(self.progress),
  });
  gsap.to('.hero__inner', {
    yPercent: -14, opacity: 0, ease: 'none',
    scrollTrigger: { trigger: hero, start: '3% top', end: '24% top', scrub: true },
  });

  // Títulos e textos de seção
  gsap.set('[data-reveal]', { opacity: 0, y: 30 });
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 88%',
    once: true,
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08, overwrite: true }),
  });

  // Cards entram como peças sendo montadas: de baixo, em sequência
  const assemble = (sel, trigger) => gsap.from(sel, {
    y: 60, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08, clearProps: 'transform,opacity',
    scrollTrigger: { trigger, start: 'top 85%', once: true },
  });
  assemble('.sv', '.sv-grid');
  assemble('.pj', '.pj-grid');
  assemble('.tm', '.tm-grid');

  // Desenho das pranchas dos projetos: traço sendo riscado
  document.querySelectorAll('.pj .bp').forEach((svg) => {
    const paths = svg.querySelectorAll('.bp__main path, .bp__accent path, .bp__ground');
    paths.forEach((p) => {
      const len = p.getTotalLength();
      p.style.strokeDasharray = `${len}`;
      p.style.strokeDashoffset = `${len}`;
    });
    gsap.to(paths, {
      strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut', stagger: 0.03,
      scrollTrigger: { trigger: svg, start: 'top 85%', once: true },
    });
  });

  // Linha laranja correndo pelas etapas do processo
  gsap.to(fill, {
    scaleX: 1, ease: 'none',
    scrollTrigger: {
      trigger: '.steps', start: 'top 75%', end: 'bottom 55%', scrub: true,
      onUpdate: (self) => {
        steps.forEach((s, i) => s.classList.toggle('is-on', self.progress >= i / steps.length + 0.02 || (i === 0 && self.progress > 0.01)));
      },
    },
  });

  // Contadores da faixa laranja
  document.querySelectorAll('[data-count]').forEach((el) => {
    const end = Number(el.dataset.count);
    const o = { v: 0 };
    el.textContent = '0';
    gsap.to(o, {
      v: end, duration: 1.6, ease: 'power2.out',
      onUpdate: () => { el.textContent = Math.round(o.v).toLocaleString('pt-BR'); },
      scrollTrigger: { trigger: el, start: 'top 92%', once: true },
    });
  });

  // Parallax leve na marca do retrato
  gsap.fromTo('.portrait__art svg', { yPercent: 10 }, {
    yPercent: -10, ease: 'none',
    scrollTrigger: { trigger: '.about', start: 'top bottom', end: 'bottom top', scrub: true },
  });
}

/* ---------- Formulário → WhatsApp (ou e-mail, se configurado) ---------- */
on(form, 'submit', (e) => {
  e.preventDefault();
  const fd = new FormData(form);
  const nome = String(fd.get('nome') || '').trim();
  const input = form.elements.nome;
  const note = form.querySelector('.form-note');
  const valid = nome.length > 1;
  input.setAttribute('aria-invalid', String(!valid));
  if (!valid) {
    input.focus();
    note.textContent = 'Informe seu nome para continuar.';
    return;
  }
  const lines = [`Olá! Meu nome é ${nome}.`, `Serviço: ${fd.get('assunto')}`];
  const cidade = String(fd.get('cidade') || '').trim();
  const area = String(fd.get('area') || '').trim();
  if (cidade) lines.push(`Cidade da obra: ${cidade}`);
  if (area) lines.push(`Área aproximada: ${area} m²`);
  const msg = String(fd.get('mensagem') || '').trim();
  if (msg) lines.push(msg);
  const text = lines.join('\n');

  if (hasWhats) {
    window.open(waLink(text), '_blank', 'noopener');
    note.textContent = 'Abrimos o WhatsApp em uma nova aba. É só enviar.';
    return;
  }
  if (hasEmail) {
    window.location.href = `mailto:${CONFIG.email}?subject=${encodeURIComponent(`Orçamento: ${fd.get('assunto')}`)}&body=${encodeURIComponent(text)}`;
    note.textContent = 'Abrimos o seu e-mail com a mensagem pronta.';
    return;
  }
  note.textContent = 'Este é um modelo de demonstração: o canal de contato ainda não foi configurado.';
});

document.getElementById('year').textContent = new Date().getFullYear();

/* ---------- Limpeza ao sair da página ---------- */
function destroy() {
  ScrollTrigger.getAll().forEach((t) => t.kill());
  gsap.killTweensOf('*');
  lenis?.destroy();
  cleanups.forEach((fn) => fn());
  scene3d?.dispose();
  scene3d = null;
}
on(window, 'pagehide', (e) => { if (!e.persisted) destroy(); });

// Exposto para depuração no console
window.__tirante = { destroy };
