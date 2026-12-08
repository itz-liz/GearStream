/* =========================================================================
   DEJONGM.COM MOTION & INTERACTION ENGINE (DARK EDITION • PALETA AZUL)
   ========================================================================= */

document.addEventListener('DOMContentLoaded', () => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* -----------------------------------------------------------------------
     0. OCULTAR MENÚ PRINCIPAL AL HACER SCROLL ABAJO / MOSTRAR ARRIBA
     ----------------------------------------------------------------------- */
  const floatingHeader = document.querySelector('.floating-header');
  if (floatingHeader) {
    let lastY = window.scrollY;
    function updateHeaderVisibility() {
      const currentY = window.scrollY;
      if (currentY <= 40) {
        floatingHeader.classList.remove('is-hidden');
      } else if (currentY > lastY) {
        floatingHeader.classList.add('is-hidden');
      }
      lastY = currentY;
    }
    window.addEventListener('scroll', updateHeaderVisibility, { passive: true });
    updateHeaderVisibility();
  }

  /* -----------------------------------------------------------------------
     0.1 BOTÓN SUBIR ARRIBA (visible al bajar al segundo hero)
     ----------------------------------------------------------------------- */
  const scrollTopBtn = document.getElementById('scrollTopBtn');
  const secondHero = document.getElementById('second-hero');
  if (scrollTopBtn && secondHero) {
    function updateScrollTopBtn() {
      const triggerY = secondHero.offsetTop - window.innerHeight * 0.65;
      scrollTopBtn.classList.toggle('is-visible', window.scrollY >= triggerY);
    }
    window.addEventListener('scroll', updateScrollTopBtn, { passive: true });
    updateScrollTopBtn();

    scrollTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* -----------------------------------------------------------------------
     1. CORTINA DE ENTRADA + REVELACIÓN ESCALONADA DEL HERO ([data-animate])
     ----------------------------------------------------------------------- */
  const curtain = document.querySelector('[data-transition-dark]');
  if (curtain) {
    requestAnimationFrame(() => {
      curtain.classList.add('is-lifted');
    });
  }

  // Dividir título principal en líneas/palabras con máscara (estilo dejongm.com)
  const heroTitle = document.querySelector('[data-animate="heading"]');
  if (heroTitle && !reduceMotion) {
    const htmlParts = heroTitle.innerHTML.split('<br>');
    heroTitle.innerHTML = htmlParts
      .map(
        (line, idx) =>
          `<span class="line-mask"><span class="line-inner" style="transition-delay:${(
            0.18 +
            idx * 0.11
          ).toFixed(2)}s">${line}</span></span>`
      )
      .join('');
  }

  setTimeout(() => {
    document.body.classList.add('is-loaded');
  }, 60);

  /* -----------------------------------------------------------------------
     2. CANVAS DE HAZ DE LUZ FLUIDO EN LA PALETA AZUL (Estilo .unicorn-bg)
     ----------------------------------------------------------------------- */
  function initBlueBeamCanvas(canvas, flip = false, lightMode = false) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let w = 0;
    let h = 0;
    let mouseX = 0.5;
    let mouseY = 0.5;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let t = flip ? 3.14 : 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      w = canvas.clientWidth || window.innerWidth;
      h = canvas.clientHeight || 520;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    window.addEventListener(
      'pointermove',
      (e) => {
        mouseX = e.clientX / Math.max(1, window.innerWidth);
        mouseY = e.clientY / Math.max(1, window.innerHeight);
      },
      { passive: true }
    );

    // Los 7 tonos exactos de la paleta adjunta (izquierda cyan -> derecha azul principal)
    const ribbons = lightMode
      ? [
          { color: 'rgba(77, 82, 244, 0.24)', amp: 56, freq: 0.0024, speed: 0.011, yOff: 0.54, width: 76 },
          { color: 'rgba(56, 114, 240, 0.20)', amp: 46, freq: 0.0031, speed: -0.009, yOff: 0.44, width: 58 },
          { color: 'rgba(35, 146, 236, 0.18)', amp: 40, freq: 0.0038, speed: 0.014, yOff: 0.62, width: 46 },
          { color: 'rgba(14, 179, 232, 0.18)', amp: 34, freq: 0.0044, speed: -0.012, yOff: 0.38, width: 34 },
        ]
      : [
          { color: 'rgba(77, 82, 244, 0.34)', amp: 68, freq: 0.0024, speed: 0.011, yOff: 0.54, width: 150 },
          { color: 'rgba(56, 114, 240, 0.26)', amp: 52, freq: 0.0031, speed: -0.009, yOff: 0.48, width: 120 },
          { color: 'rgba(35, 146, 236, 0.22)', amp: 44, freq: 0.0038, speed: 0.014, yOff: 0.60, width: 95 },
          { color: 'rgba(14, 179, 232, 0.20)', amp: 36, freq: 0.0044, speed: -0.012, yOff: 0.44, width: 70 },
        ];

    let isVisible = false;
    let rafId = null;
    function draw() {
      if (!isVisible || document.hidden) {
        rafId = null;
        return;
      }
      ctx.clearRect(0, 0, w, h);
      smoothX += (mouseX - smoothX) * 0.05;
      smoothY += (mouseY - smoothY) * 0.05;
      if (!reduceMotion) t += 1;

      ctx.globalCompositeOperation = lightMode ? 'source-over' : 'screen';

      ribbons.forEach((r, idx) => {
        ctx.beginPath();
        const baseY = h * r.yOff + (smoothY - 0.5) * 45 * (idx % 2 === 0 ? 1 : -1);
        const step = 20;
        for (let x = 0; x <= w; x += step) {
          const nx = x / w;
          const wave =
            Math.sin(x * r.freq + t * r.speed + smoothX * 2.2) * r.amp +
            Math.cos(nx * 4.5 - t * r.speed * 0.7) * (r.amp * 0.45);
          const y = baseY + (flip ? -wave : wave);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.width;
        ctx.lineCap = 'round';
        ctx.filter = lightMode ? 'blur(18px)' : 'blur(34px)';
        ctx.stroke();
      });

      ctx.filter = 'none';
      ctx.globalCompositeOperation = 'source-over';
      rafId = requestAnimationFrame(draw);
    }

    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        isVisible = entry.isIntersecting;
        if (isVisible && !document.hidden) {
          if (!rafId) rafId = requestAnimationFrame(draw);
        } else if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      });
    });
    io.observe(canvas);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!document.hidden && isVisible && !rafId) {
        rafId = requestAnimationFrame(draw);
      }
    });
  }

  initBlueBeamCanvas(document.getElementById('heroBeamCanvas'), false, true);

  /* -----------------------------------------------------------------------
     3. TEXTO ILUMINADO AL HACER SCROLL ([data-highlight-text] de dejongm.com)
     ----------------------------------------------------------------------- */
  const highlightBlocks = document.querySelectorAll('[data-highlight-text]');
  const highlightData = [];

  highlightBlocks.forEach((block) => {
    const words = block.textContent.trim().split(/\s+/);
    block.innerHTML = words
      .map((w, idx) => {
        const isFirst = idx === 0;
        return `<span class="hl-word${isFirst ? ' text-indent' : ''}">${w}</span>`;
      })
      .join(' ');
    highlightData.push({
      el: block,
      spans: Array.from(block.querySelectorAll('.hl-word')),
    });
  });

  /* -----------------------------------------------------------------------
     4. REVELACIÓN DE ELEMENTOS AL SCROLL (.reveal-line, [data-work-item], hr)
     ----------------------------------------------------------------------- */
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-inview');
        }
      });
    },
    { threshold: 0.14 }
  );

  document
    .querySelectorAll('[data-work-item], .u-border, .services_item, .reveal-up, [data-gradient-trigger]')
    .forEach((el) => revealObserver.observe(el));

  /* -----------------------------------------------------------------------
     5. MARQUEE ARRASTRABLE CON VELOCIDAD DE SCROLL ([data-draggable-marquee-init])
     ----------------------------------------------------------------------- */
  const marqueeWrap = document.querySelector('[data-draggable-marquee-init]');
  if (marqueeWrap) {
    const track = marqueeWrap.querySelector('[data-draggable-marquee-list]');
    if (track) {
      // Clonar ítems para loop infinito sin cortes
      const itemsHtml = track.innerHTML;
      track.innerHTML = itemsHtml + itemsHtml;

      let posX = 0;
      let baseSpeed = reduceMotion ? 0 : -0.65;
      let boostSpeed = 0;
      let isDragging = false;
      let startX = 0;
      let lastDragX = 0;
      let dragVelocity = 0;

      marqueeWrap.addEventListener('pointerdown', (e) => {
        isDragging = true;
        startX = e.clientX;
        lastDragX = e.clientX;
        dragVelocity = 0;
        marqueeWrap.classList.add('is-dragging');
      });

      window.addEventListener('pointermove', (e) => {
        if (!isDragging) return;
        const dx = e.clientX - lastDragX;
        lastDragX = e.clientX;
        dragVelocity = dx;
        posX += dx;
      });

      window.addEventListener('pointerup', () => {
        if (!isDragging) return;
        isDragging = false;
        boostSpeed = dragVelocity * 0.65;
        marqueeWrap.classList.remove('is-dragging');
      });

      let prevScrollY = window.scrollY;
      window.addEventListener(
        'scroll',
        () => {
          const dy = window.scrollY - prevScrollY;
          prevScrollY = window.scrollY;
          if (!reduceMotion) {
            boostSpeed -= dy * 0.06;
          }
        },
        { passive: true }
      );

      function tickMarquee() {
        const halfWidth = track.scrollWidth / 2;
        if (!isDragging) {
          posX += baseSpeed + boostSpeed;
          boostSpeed *= 0.93;
        }
        if (halfWidth > 0) {
          if (posX <= -halfWidth) posX += halfWidth;
          if (posX > 0) posX -= halfWidth;
        }
        track.style.transform = `translate3d(${posX.toFixed(2)}px, 0, 0)`;
        requestAnimationFrame(tickMarquee);
      }
      requestAnimationFrame(tickMarquee);
    }
  }

  /* -----------------------------------------------------------------------
     6. MOSAICO ORBITAL EN "SOBRE NOSOTROS" ([data-orbit-tiles-init])
     ----------------------------------------------------------------------- */
  const orbitContainer = document.querySelector('[data-orbit-tiles-init]');
  if (orbitContainer) {
    const tiles = Array.from(orbitContainer.querySelectorAll('[data-orbit-tiles-item]'));
    let angle = 0;
    let orbitVisible = false;
    let orbitRafId = null;

    function animateOrbitTiles() {
      if (!orbitVisible || document.hidden) {
        orbitRafId = null;
        return;
      }
      if (!reduceMotion) angle += 0.0042;
      const count = tiles.length;
      const rx = Math.min(138, orbitContainer.clientWidth * 0.25);
      const ry = 88;

      tiles.forEach((tile, i) => {
        const a = angle + (i / count) * Math.PI * 2;
        const x = Math.cos(a) * rx;
        const y = Math.sin(a) * ry;
        const depth = (Math.sin(a) + 1) / 2; // 0 atrás, 1 al frente
        const scale = 0.72 + depth * 0.34;
        const opacity = 0.35 + depth * 0.65;
        const z = Math.round(depth * 20);

        tile.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(
          1
        )}px, 0) scale(${scale.toFixed(3)})`;
        tile.style.opacity = opacity.toFixed(2);
        tile.style.zIndex = String(z);
      });

      orbitRafId = requestAnimationFrame(animateOrbitTiles);
    }

    const orbitIo = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        orbitVisible = entry.isIntersecting;
        if (orbitVisible && !document.hidden) {
          if (!orbitRafId) orbitRafId = requestAnimationFrame(animateOrbitTiles);
        } else if (orbitRafId) {
          cancelAnimationFrame(orbitRafId);
          orbitRafId = null;
        }
      });
    });
    orbitIo.observe(orbitContainer);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && orbitRafId) {
        cancelAnimationFrame(orbitRafId);
        orbitRafId = null;
      } else if (!document.hidden && orbitVisible && !orbitRafId) {
        orbitRafId = requestAnimationFrame(animateOrbitTiles);
      }
    });
  }

  /* -----------------------------------------------------------------------
     6.1 PAUSAR ANIMACIÓN DE SUSCRIPCIONES CUANDO NO ESTÁ EN PANTALLA
     ----------------------------------------------------------------------- */
  const pricingSection = document.getElementById('suscripciones');
  if (pricingSection) {
    const pricingIo = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        pricingSection.classList.toggle('is-inview', entry.isIntersecting);
      });
    });
    pricingIo.observe(pricingSection);
  }

  /* -----------------------------------------------------------------------
     7. CARRUSEL DE CASOS OPERATIVOS / TESTIMONIOS ([data-testimonial-wrap])
     ----------------------------------------------------------------------- */
  const testWrap = document.querySelector('[data-testimonial-wrap]');
  if (testWrap) {
    const items = Array.from(testWrap.querySelectorAll('[data-testimonial-item]'));
    const curEl = testWrap.querySelector('[data-current]');
    const totEl = testWrap.querySelector('[data-total]');
    const prevBtn = testWrap.querySelector('[data-prev]');
    const nextBtn = testWrap.querySelector('[data-next]');
    const bgGrad = testWrap.querySelector('.testimonials_bg-gradient');
    const gradColors = ['#4D52F4', '#2D82EE', '#0EB3E8', '#3872F0'];
    let idx = 0;
    let timer = null;

    if (totEl) totEl.textContent = String(items.length);

    function showTestimonial(newIdx) {
      idx = (newIdx + items.length) % items.length;
      items.forEach((el, i) => el.classList.toggle('cc-active', i === idx));
      if (curEl) curEl.textContent = String(idx + 1);
      if (bgGrad) bgGrad.style.setProperty('--gradient-color', gradColors[idx % gradColors.length]);
    }

    function restartAuto() {
      clearInterval(timer);
      if (!reduceMotion) {
        timer = setInterval(() => showTestimonial(idx + 1), 5500);
      }
    }

    prevBtn?.addEventListener('click', () => {
      showTestimonial(idx - 1);
      restartAuto();
    });
    nextBtn?.addEventListener('click', () => {
      showTestimonial(idx + 1);
      restartAuto();
    });

    showTestimonial(0);
    restartAuto();
  }

  /* -----------------------------------------------------------------------
     8. ACORDEÓN FAQ CON DIAMANTE ROTATORIO ([data-faq-init] de dejongm.com)
     ----------------------------------------------------------------------- */
  const faqRoot = document.querySelector('[data-faq-init]');
  if (faqRoot) {
    const faqItems = Array.from(faqRoot.querySelectorAll('.faq_item'));
    faqItems.forEach((item) => {
      const toggle = item.querySelector('[data-faq-toggle]');
      toggle?.addEventListener('click', () => {
        const isActive = item.getAttribute('data-faq-status') === 'active';
        faqItems.forEach((other) => other.setAttribute('data-faq-status', 'not-active'));
        if (!isActive) {
          item.setAttribute('data-faq-status', 'active');
        }
      });
    });
  }

  /* -----------------------------------------------------------------------
     9. SCROLL LOOP PARA SCRUB DE TEXTO Y GRADIENTES DEL FOOTER
     ----------------------------------------------------------------------- */
  function onScrollFrame() {
    const vh = window.innerHeight;

    highlightData.forEach(({ el, spans }) => {
      const rect = el.getBoundingClientRect();
      const start = vh * 0.85;
      const end = vh * 0.25;
      const progress = Math.min(1, Math.max(0, (start - rect.top) / (start - end)));
      const activeCount = Math.floor(progress * spans.length);

      spans.forEach((sp, i) => {
        sp.classList.toggle('is-lit', i <= activeCount);
      });
    });
  }

  window.addEventListener('scroll', onScrollFrame, { passive: true });
  onScrollFrame();

  /* -----------------------------------------------------------------------
     10. RELOJ EN VIVO DEL FOOTER ([data-current-time])
     ----------------------------------------------------------------------- */
  const hEl = document.querySelector('[data-current-time-hours]');
  const mEl = document.querySelector('[data-current-time-minutes]');
  const sEl = document.querySelector('[data-current-time-seconds]');
  const yEl = document.querySelector('[data-footer-year]');

  if (yEl) yEl.textContent = String(new Date().getFullYear());

  function updateClock() {
    if (!hEl || !mEl || !sEl) return;
    const now = new Date();
    hEl.textContent = String(now.getHours()).padStart(2, '0');
    mEl.textContent = String(now.getMinutes()).padStart(2, '0');
    sEl.textContent = String(now.getSeconds()).padStart(2, '0');
  }
  updateClock();
  setInterval(updateClock, 1000);
});
