const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const hasGSAP = window.gsap && window.ScrollTrigger;

// ===== Jahr =====
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

// ===== Lenis + GSAP-Sync =====
let lenis;
if (!reduce && window.Lenis) {
  lenis = new Lenis({ duration: 1.15, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
  window._lenis = lenis;
  if (hasGSAP) {
    lenis.on('scroll', () => ScrollTrigger.update());
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  } else {
    const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      const id = a.getAttribute('href');
      if (id.length > 1) { const el = document.querySelector(id); if (el) { e.preventDefault(); lenis.scrollTo(el, { offset: -60 }); closeMenu(); } }
    });
  });
}

// ===== Mobile-Menü =====
const nav = document.getElementById('siteNav');
const burger = document.querySelector('.burger');
function setMenu(open) {
  if (!nav) return;
  nav.classList.toggle('open', open);
  document.body.classList.toggle('menu-open', open);
  if (window._lenis) { open ? window._lenis.stop() : window._lenis.start(); }
}
function closeMenu() { setMenu(false); }
burger?.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
// Schließen bei Tippen auf einen Menülink (auch ohne Lenis)
nav?.querySelectorAll('.links a').forEach(a => a.addEventListener('click', closeMenu));

// ===== Statement: Wörter in Spans aufteilen =====
const statement = document.querySelector('.reveal-words');
if (statement) {
  const words = statement.textContent.trim().split(/\s+/);
  statement.innerHTML = words.map(w => `<span class="w">${w}</span>`).join(' ');
}

// ===== Booking-Form (echtes Backend) =====
const booking = document.querySelector('.booking');
booking?.addEventListener('submit', async e => {
  e.preventDefault();
  const btn = booking.querySelector('button[type="submit"]');
  const status = booking.querySelector('.booking-status');
  const data = Object.fromEntries(new FormData(booking).entries());

  // Mini-Validierung im Browser
  if (!data.name?.trim()) return showStatus('Bitte gib deinen Namen an.', false);
  if (!data.email?.trim() && !data.phone?.trim()) return showStatus('Bitte E-Mail oder Telefon angeben.', false);

  const label = btn.textContent;
  btn.disabled = true; btn.textContent = 'Senden …';
  try {
    const res = await fetch('/api/booking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const out = await res.json().catch(() => ({}));
    if (res.ok && out.ok) {
      booking.reset();
      showStatus('Danke! Deine Terminanfrage ist eingegangen — wir melden uns zur Bestätigung.', true);
    } else if (res.status === 404 || res.status === 405) {
      // Online-Buchung (Backend) hier nicht verfügbar → freundlicher Hinweis
      showStatus('Online-Terminbuchung folgt in Kürze. Bitte ruf uns kurz an: +49 7802 986939.', true);
    } else {
      showStatus(out.error || 'Es ist ein Fehler aufgetreten. Bitte später erneut versuchen.', false);
    }
  } catch {
    showStatus('Online-Terminbuchung folgt in Kürze. Bitte ruf uns kurz an: +49 7802 986939.', true);
  } finally {
    btn.disabled = false; btn.textContent = label;
  }

  function showStatus(msg, ok) {
    status.hidden = false;
    status.textContent = msg;
    status.classList.toggle('ok', ok);
    status.classList.toggle('err', !ok);
  }
});

// =====================================================================
//  SCROLL-CHOREOGRAFIE
// =====================================================================
if (hasGSAP && !reduce) {
  gsap.registerPlugin(ScrollTrigger);
  // Verhindert Sprünge durch die ein-/ausblendende Adressleiste auf dem Handy
  ScrollTrigger.config({ ignoreMobileResize: true });

  // Nav: wird kompakt/solid nach dem Hero
  ScrollTrigger.create({
    trigger: '.hero', start: 'bottom top+=80',
    onEnter: () => nav.classList.add('solid'),
    onLeaveBack: () => nav.classList.remove('solid')
  });

  // 1 · HERO — Parallax & Fade (innerhalb des Puffers, keine Lücke)
  gsap.to('.hero-media img', { yPercent: 12, ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.hero-content', { yPercent: -40, opacity: 0, ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.from('.hero-title', { yPercent: 12, opacity: 0, duration: 1.4, ease: 'power3.out', delay: .15 });
  gsap.from('.hero .kicker, .hero-sub', { y: 20, opacity: 0, duration: 1.2, ease: 'power3.out', delay: .4, stagger: .12 });

  // 2 · STATEMENT — Wörter leuchten beim Scrollen auf
  gsap.to('.reveal-words .w', {
    color: '#ece3d3', ease: 'none', stagger: 1,
    scrollTrigger: { trigger: '.statement', start: 'top 78%', end: 'bottom 65%', scrub: true }
  });

  // 3 · LEISTUNGEN — horizontales Scrollen (gepinnt) — NUR Desktop
  ScrollTrigger.matchMedia({
    '(min-width: 881px)': function () {
      const track = document.querySelector('.services-track');
      if (!track) return;
      const dist = () => Math.max(0, track.scrollWidth - window.innerWidth + 80);
      gsap.to(track, {
        x: () => -dist(), ease: 'none',
        scrollTrigger: {
          trigger: '.services', start: 'top top', end: () => '+=' + dist(),
          scrub: 1, pin: true, anticipatePin: 1, invalidateOnRefresh: true
        }
      });
    }
  });

  // 4 · GALERIE — Parallax je Bild
  gsap.utils.toArray('.g').forEach(fig => {
    const img = fig.querySelector('img');
    gsap.fromTo(img, { yPercent: -9 }, {
      yPercent: 9, ease: 'none',
      scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: true }
    });
  });
  gsap.from('.gallery-head > *', { y: 30, opacity: 0, duration: 1, ease: 'power3.out', stagger: .1,
    scrollTrigger: { trigger: '.gallery-head', start: 'top 80%' } });

  // 5 · TEAM — gestaffeltes Aufdecken
  gsap.from('.team-head > *', { y: 30, opacity: 0, duration: 1, ease: 'power3.out', stagger: .1,
    scrollTrigger: { trigger: '.team-head', start: 'top 80%' } });
  gsap.from('.member', { y: 50, opacity: 0, duration: 1.1, ease: 'power3.out', stagger: .12,
    scrollTrigger: { trigger: '.team-grid', start: 'top 80%' } });

  // 6 · BESUCH
  gsap.from('.visit-left > *', { y: 30, opacity: 0, duration: 1, ease: 'power3.out', stagger: .08,
    scrollTrigger: { trigger: '.visit', start: 'top 75%' } });
  gsap.from('.booking', { y: 40, opacity: 0, duration: 1.1, ease: 'power3.out',
    scrollTrigger: { trigger: '.visit', start: 'top 70%' } });

  // Kontinuierliche Parallax-Bewegung je Abschnitt → fließende Übergänge
  gsap.utils.toArray(['.statement .reveal-words', '.gallery-grid', '.team-grid']).forEach(el => {
    gsap.fromTo(el, { yPercent: 5 }, { yPercent: -5, ease: 'none',
      scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  // Bilder beim Laden korrekt vermessen
  window.addEventListener('load', () => ScrollTrigger.refresh());
}

// Fallback: ohne GSAP einfaches Reveal, Statement direkt sichtbar
if (!hasGSAP) {
  document.querySelectorAll('.reveal-words .w').forEach(w => w.classList.add('lit'));
}
