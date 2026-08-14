/* ============================================================
   Elvantero — motion & interaction
   Principles applied: instant feedback, interruptible springs,
   small distances, reduced-motion respected, content never
   depends on JS to be readable.
   ============================================================ */
(() => {
  'use strict';

  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  /* ───────────────────────────────────────────────────────────────
     ЗАДАЙТЕ ТУК: адрес, на който да се изпраща формата (Formspree,
     Netlify Forms, собствен бекенд). Ако остане празно, формата
     отваря пощенския клиент на посетителя вместо да мълчи.
     ─────────────────────────────────────────────────────────────── */
  const FORM_ENDPOINT = 'https://formspree.io/f/mdenzgyk';
  const CONTACT_EMAIL = 'office@elvantero.com';

  const hasGSAP = () =>
    typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';

  /* Safety net: if GSAP never arrives, drop the hiding styles so the page
     is fully readable rather than a screen of invisible text. */
  const revealAll = () => root.classList.add('no-motion');
  let started = false;
  /* Unconditional deadline: if the intro has not begun by now — GSAP missing,
     ScrollTrigger missing, `load` never firing — show everything anyway. */
  setTimeout(() => { if (!started) revealAll(); }, 1200);

  document.getElementById('year').textContent = new Date().getFullYear();

  /* ---------------------------------------------------------- nav */
  const nav = document.getElementById('nav');
  const onScroll = () => nav.classList.toggle('is-stuck', window.scrollY > 8);
  onScroll();
  addEventListener('scroll', onScroll, { passive: true });

  const toggle = document.getElementById('navToggle');
  const menu = document.getElementById('mobileMenu');
  const setMenu = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    if (hasGSAP()) gsap.killTweensOf(menu);        // never fight a running tween
    if (open) {
      menu.hidden = false;
      if (hasGSAP() && !reduced.matches) {
        /* animate from wherever it currently is, so a reopen mid-close
           continues rather than snapping back to zero */
        gsap.to(menu, { height: 'auto', opacity: 1, duration: .32, ease: 'power2.out',
          onComplete: () => { gsap.set(menu, { clearProps: 'height' }); ScrollTrigger.refresh(); } });
      }
    } else if (hasGSAP() && !reduced.matches) {
      const finish = () => {
        if (toggle.getAttribute('aria-expanded') === 'true') return;   // reopened mid-flight
        menu.hidden = true;
        gsap.set(menu, { clearProps: 'height,opacity' });
        ScrollTrigger.refresh();
      };
      gsap.to(menu, { height: 0, opacity: 0, duration: .24, ease: 'power2.in', onComplete: finish });
      /* Guard: if the frame loop is throttled (background tab), the tween may never
         complete — reconcile the DOM anyway so the menu can't get stuck open. */
      setTimeout(finish, 400);
    } else {
      menu.hidden = true;
    }
  };
  toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', (e) => { if (e.target.tagName === 'A') setMenu(false); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setMenu(false); toggle.focus(); }
  });

  /* ---------------------------------------------------------- FAQ
     <details> can't transition height on its own; animate it, but keep the
     element open/closed correctly at every point so it stays interruptible. */
  document.querySelectorAll('.qa').forEach((qa) => {
    const body = qa.querySelector('.qa__body');
    const summary = qa.querySelector('summary');
    summary.addEventListener('click', (e) => {
      if (!hasGSAP() || reduced.matches) return;      // native behaviour is fine
      e.preventDefault();
      /* A panel that is mid-close still carries [open]; treat it as closed so a
         second click reopens it instead of closing it twice. */
      const closing = qa.dataset.closing === '1';
      const open = qa.hasAttribute('open') && !closing;
      gsap.killTweensOf(body);
      if (!open) {
        delete qa.dataset.closing;
        qa.setAttribute('open', '');
        gsap.to(body, { height: 'auto', opacity: 1, duration: .34, ease: 'power2.out',
          onComplete: () => { gsap.set(body, { clearProps: 'height' }); ScrollTrigger.refresh(); } });
      } else {
        qa.dataset.closing = '1';
        const finish = () => {
          if (qa.dataset.closing !== '1') return;                     // reopened mid-flight
          delete qa.dataset.closing;
          qa.removeAttribute('open');
          gsap.set(body, { clearProps: 'height,opacity' });
          ScrollTrigger.refresh();
        };
        gsap.to(body, { height: 0, opacity: 0, duration: .26, ease: 'power2.in', onComplete: finish });
        setTimeout(finish, 420);                                       // same throttled-frame guard
      }
    });
  });

  /* ---------------------------------------------------------- form */
  const form = document.getElementById('form');
  const ok = document.getElementById('formOk');
  /* Only the visible, user-facing controls take part in validation. The honeypot and
     Formspree's own _-prefixed fields have no .field wrapper and no error slot. */
  const isUserField = (el) => el.type !== 'hidden' && !el.name.startsWith('_') && !!el.closest('.field');

  const setErr = (input, msg) => {
    const field = input.closest('.field');
    if (!field) return;
    const slot = field.querySelector('.err');
    field.classList.toggle('is-bad', Boolean(msg));
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (slot) slot.textContent = msg || '';
  };
  const validate = (input) => {
    if (!isUserField(input)) return true;
    const v = input.value.trim();
    if (input.required && !v) { setErr(input, 'Моля, попълнете това поле.'); return false; }
    if (input.type === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
      setErr(input, 'Проверете имейл адреса.'); return false;
    }
    if (input.type === 'tel' && v && v.replace(/\D/g, '').length < 9) {
      setErr(input, 'Проверете телефонния номер.'); return false;
    }
    setErr(input, ''); return true;
  };
  form.querySelectorAll('input, textarea').forEach((el) => {
    if (!isUserField(el)) return;
    el.addEventListener('blur', () => validate(el));
    el.addEventListener('input', () => { if (el.closest('.field').classList.contains('is-bad')) validate(el); });
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fields = [...form.querySelectorAll('input, textarea')].filter(isUserField);
    const bad = fields.filter((el) => !validate(el));
    if (bad.length) {
      bad[0].focus();
      if (hasGSAP() && !reduced.matches) {
        gsap.fromTo(bad[0].closest('.field'), { x: -5 },
          { x: 0, duration: .45, ease: 'elastic.out(1, .35)' });
      }
      return;
    }
    send(new FormData(form));
  });

  const btn = document.getElementById('formBtn');
  const btnLabel = btn.querySelector('.btn__label');
  const errBox = document.getElementById('formErr');
  const LOADED_AT = Date.now();          // used to spot instant bot submissions

  const show = (el, msg) => {
    [ok, errBox].forEach((b) => { if (b !== el) b.hidden = true; });
    el.textContent = msg;
    el.hidden = false;
    if (hasGSAP() && !reduced.matches) gsap.from(el, { opacity: 0, y: 6, duration: .3, ease: 'power2.out' });
    el.focus();
    el.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'center' });
  };

  const setBusy = (busy) => {
    btn.setAttribute('aria-busy', String(busy));
    btn.disabled = busy;
    btnLabel.textContent = busy ? 'Изпращане…' : 'Изпратете запитване';
  };

  const FAIL_MSG = 'Съобщението не можа да бъде изпратено. Опитайте отново или ни се обадете на ' +
                   '+359 888 975 728.';

  async function send(fd) {
    /* Honeypot: a human never sees this field, so anything in it is a bot.
       Drop it silently — telling a bot why it failed just helps it retry. */
    if (String(fd.get('_gotcha') || '').trim()) {
      show(ok, 'Благодарим! Получихме запитването Ви и ще се свържем с Вас до един работен ден.');
      return;
    }
    /* Timing is only a hint, never a reason to discard a message: a fast human with
       autofill can beat any threshold. Pass it along and let Formspree's own filter judge. */
    fd.set('_seconds_on_page', String(Math.round((Date.now() - LOADED_AT) / 1000)));

    errBox.hidden = true;
    setBusy(true);
    try {
      const res = await fetch(FORM_ENDPOINT, {
        method: 'POST',
        body: fd,
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        let detail = '';
        try {
          const data = await res.json();
          detail = (data.errors || []).map((e) => e.message).join(' ');
        } catch (_) { /* non-JSON error body */ }
        throw new Error(detail || ('HTTP ' + res.status));
      }
      show(ok, 'Благодарим! Получихме запитването Ви и ще се свържем с Вас до един работен ден.');
      form.reset();
      form.querySelectorAll('.field').forEach((f) => f.classList.remove('is-bad'));
      form.querySelectorAll('.err').forEach((e) => { e.textContent = ''; });
      setBusy(false);
      btn.disabled = true;                        // stop accidental double sends...
      setTimeout(() => { btn.disabled = false; }, 5000);   // ...but never leave a dead control
    } catch (err) {
      setBusy(false);
      show(errBox, FAIL_MSG);
    }
  }

  /* ---------------------------------------------------------- motion */
  const start = () => {
    if (started) return;
    started = true;
    if (!hasGSAP() || reduced.matches) { revealAll(); return; }
    try {
    gsap.registerPlugin(ScrollTrigger);
    gsap.defaults({ ease: 'power2.out' });

    /* Hero: lines rise out of their own mask, then the supporting copy.
       Small distances, quick, no bounce — nothing was thrown, so nothing overshoots. */
    const intro = gsap.timeline({ delay: .12 });
    intro
      .to('.hero .eyebrow', { opacity: 1, y: 0, duration: .5 })
      .to('.hero__title .line__in', { y: '0%', duration: .78, stagger: .075, ease: 'expo.out' }, '-=0.3')
      .to('.hero__lead', { opacity: 1, y: 0, duration: .5 }, '-=0.42')
      .to('.hero__cta', { opacity: 1, y: 0, duration: .5 }, '-=0.36')
      .to('.stats > *', { opacity: 1, y: 0, duration: .45, stagger: .07 }, '-=0.3');

    gsap.set(['.hero .eyebrow', '.hero__lead', '.hero__cta', '.stats > *'], { y: 14 });

    /* rAF is paused in background tabs, so an intro that never gets a frame would
       leave the hero blank for anyone who opens the page in a background tab.
       If the timeline hasn't finished by the time it should have, snap it done. */
    setTimeout(() => { if (intro.progress() < 1) intro.progress(1); }, 3000);

    /* Section reveals: 12–16px, reads as a fade with direction, not a slide. */
    gsap.utils.toArray('.rv').forEach((el) => {
      if (el.closest('.hero')) return;
      gsap.fromTo(el, { opacity: 0, y: 14 }, {
        opacity: 1, y: 0, duration: .55,
        scrollTrigger: { trigger: el, start: 'top 88%', once: true }
      });
    });

    gsap.utils.toArray('.rv-group').forEach((group) => {
      if (group.closest('.hero')) return;
      gsap.fromTo(group.children, { opacity: 0, y: 18 }, {
        opacity: 1, y: 0, duration: .5, stagger: .07,
        scrollTrigger: { trigger: group, start: 'top 86%', once: true }
      });
    });

    /* Counters — tick up only when the row is actually seen. */
    gsap.utils.toArray('.num').forEach((el) => {
      const end = Number(el.dataset.count || 0);
      const obj = { v: 0 };
      ScrollTrigger.create({
        trigger: el, start: 'top 92%', once: true,
        onEnter: () => gsap.to(obj, {
          v: end, duration: 1.1, ease: 'power2.out',
          onUpdate: () => { el.textContent = Math.round(obj.v); }
        })
      });
    });

    /* A whisper of parallax on the hero wash — large, slow, and semi-transparent,
       so it adds depth without becoming a moving background that fights the text. */
    gsap.to('.hero__glow', {
      yPercent: 12, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: .6 }
    });

    ScrollTrigger.refresh();
    /* Web fonts change every measurement; recompute once they have settled. */
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
    } catch (err) {
      /* Anything unexpected in the motion layer must not cost the visitor the page. */
      revealAll();
    }
  };

  if (document.readyState !== 'loading') start();
  else addEventListener('DOMContentLoaded', start, { once: true });

  /* If the user flips reduced-motion on mid-session, stop the motion as well as reveal. */
  reduced.addEventListener('change', (e) => {
    if (!e.matches) return;
    revealAll();
    if (!hasGSAP()) return;
    ScrollTrigger.getAll().forEach((t) => t.kill(false));
    gsap.globalTimeline.clear();
    document.querySelectorAll('.num').forEach((el) => { el.textContent = el.dataset.count || el.textContent; });
  });
})();
