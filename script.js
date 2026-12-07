(function () {
  'use strict';

  var BASE_RATE_PER_METER = 45000;
  var TELEGRAM_BASE_URL = 'https://t.me/+79182866264?text=';

  var prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var supportsFinePointer =
    window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function formatNumber(value, separator) {
    var sep = separator || ' ';
    return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  }

  /* =========================================================
     1. Липкая стеклянная шапка, мобильное меню и прогресс-бар
     ========================================================= */
  function initHeaderAndScrollProgress() {
    var header = document.getElementById('site-header');
    var progressBar = document.getElementById('scroll-progress-bar');
    var burgerBtn = document.getElementById('burger-btn');
    var mobileMenu = document.getElementById('mobile-menu');
    var ticking = false;

    function updateOnScroll() {
      ticking = false;
      var scrollY = window.scrollY || window.pageYOffset || 0;

      if (header) {
        header.classList.toggle('is-scrolled', scrollY > 40);
      }

      if (progressBar) {
        var docHeight = document.documentElement.scrollHeight - window.innerHeight;
        var ratio = docHeight > 0 ? Math.min(1, Math.max(0, scrollY / docHeight)) : 0;
        progressBar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
      }
    }

    function requestScrollTick() {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateOnScroll);
      }
    }

    updateOnScroll();
    window.addEventListener('scroll', requestScrollTick, { passive: true });
    window.addEventListener('resize', requestScrollTick, { passive: true });

    if (!burgerBtn || !mobileMenu) return;

    // Снимаем нативный атрибут hidden один раз, чтобы работали плавные CSS-анимации раскрытия/закрытия
    mobileMenu.hidden = false;
    mobileMenu.setAttribute('aria-hidden', 'true');

    function setMenuOpen(isOpen) {
      burgerBtn.setAttribute('aria-expanded', String(isOpen));
      burgerBtn.setAttribute('aria-label', isOpen ? 'Закрыть меню' : 'Открыть меню');
      mobileMenu.classList.toggle('is-open', isOpen);
      mobileMenu.setAttribute('aria-hidden', String(!isOpen));
      if (header) {
        header.classList.toggle('is-menu-open', isOpen);
      }
    }

    burgerBtn.addEventListener('click', function () {
      var isOpen = burgerBtn.getAttribute('aria-expanded') === 'true';
      setMenuOpen(!isOpen);
    });

    mobileMenu.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        setMenuOpen(false);
      });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && burgerBtn.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false);
        burgerBtn.focus();
      }
    });

    window.addEventListener(
      'resize',
      function () {
        if (window.innerWidth > 1080 && mobileMenu.classList.contains('is-open')) {
          setMenuOpen(false);
        }
      },
      { passive: true }
    );
  }

  /* =========================================================
     1b. Переключатель освещения Hero (Дневной свет / Вечерняя LED)
     ========================================================= */
  function initHeroLightingToggle() {
    var hero = document.getElementById('top');
    var buttons = Array.prototype.slice.call(document.querySelectorAll('[data-lighting]'));
    if (!hero || !buttons.length) return;

    function setMode(mode) {
      var isEvening = mode === 'evening';
      hero.classList.toggle('is-evening', isEvening);
      buttons.forEach(function (btn) {
        var active = btn.getAttribute('data-lighting') === mode;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    }

    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setMode(btn.getAttribute('data-lighting'));
      });
    });
  }

  /* =========================================================
     2. Staggered Reveal (IntersectionObserver + надёжный fallback)
     ========================================================= */
  function initScrollReveal() {
    var nodes = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
    if (!nodes.length) return;

    function revealNode(el) {
      if (el.classList.contains('is-revealed')) return;
      var delay = parseInt(el.getAttribute('data-reveal-delay') || '0', 10);
      if (delay > 0 && !prefersReducedMotion) {
        el.style.transitionDelay = delay + 'ms';
      }
      el.classList.add('is-revealed');
    }

    if (prefersReducedMotion || typeof window.IntersectionObserver !== 'function') {
      nodes.forEach(revealNode);
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            revealNode(entry.target);
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.08,
        rootMargin: '0px 0px -32px 0px'
      }
    );

    function revealVisibleNow() {
      var vh = window.innerHeight || 900;
      nodes.forEach(function (el) {
        if (el.classList.contains('is-revealed')) return;
        var rect = el.getBoundingClientRect();
        if (rect.top < vh * 0.96) {
          revealNode(el);
          observer.unobserve(el);
        }
      });
    }

    nodes.forEach(function (el) {
      observer.observe(el);
    });

    // Сразу раскрываем видимые при загрузке и после быстрой прокрутки/якорей
    revealVisibleNow();
    window.addEventListener('scroll', revealVisibleNow, { passive: true });

    // Гарантированный fallback: ни один блок выше/рядом с областью просмотра не останется скрытым
    window.setTimeout(revealVisibleNow, 900);
  }

  /* =========================================================
     3. Магнитный hover на карточках калькулятора
     ========================================================= */
  function initMagneticCards() {
    if (!supportsFinePointer || prefersReducedMotion) return;

    document.querySelectorAll('.magnetic-card').forEach(function (card) {
      card.addEventListener('pointermove', function (event) {
        var rect = card.getBoundingClientRect();
        var relX = (event.clientX - rect.left) / rect.width - 0.5;
        var relY = (event.clientY - rect.top) / rect.height - 0.5;
        var moveX = (relX * 8).toFixed(2);
        var moveY = (relY * 8).toFixed(2);
        card.style.transform = 'translate3d(' + moveX + 'px, ' + moveY + 'px, 0)';
      });

      card.addEventListener('pointerleave', function () {
        card.style.transform = 'translate3d(0, 0, 0)';
      });
    });
  }

  /* =========================================================
     4. 3D-наклон и золотой блик для VIP-сертификата на 50 000 ₽
     ========================================================= */
  function initCertificateTilt() {
    if (!supportsFinePointer || prefersReducedMotion) return;

    var card = document.getElementById('certificate-tilt');
    var glare = document.getElementById('certificate-glare');
    if (!card) return;

    card.addEventListener('pointerenter', function () {
      card.classList.add('is-tilting');
    });

    card.addEventListener('pointermove', function (event) {
      var rect = card.getBoundingClientRect();
      var x = (event.clientX - rect.left) / rect.width;
      var y = (event.clientY - rect.top) / rect.height;

      var rotateY = ((x - 0.5) * 9).toFixed(2);
      var rotateX = ((0.5 - y) * 7).toFixed(2);

      card.style.transform =
        'rotateX(' + rotateX + 'deg) rotateY(' + rotateY + 'deg) translateZ(0)';

      if (glare) {
        glare.style.background =
          'radial-gradient(560px circle at ' +
          (x * 100).toFixed(1) +
          '% ' +
          (y * 100).toFixed(1) +
          '%, rgba(235, 212, 171, 0.2), transparent 60%)';
      }
    });

    card.addEventListener('pointerleave', function () {
      card.classList.remove('is-tilting');
      card.style.transform = 'rotateX(0deg) rotateY(0deg) translateZ(0)';
    });
  }

  /* =========================================================
     5. Умный 4-шаговый квиз-калькулятор + бейдж ползунка + счётчик цифр
     ========================================================= */
  function initQuiz() {
    var quizRoot = document.getElementById('quiz-app');
    if (!quizRoot) return;

    var state = {
      step: 1,
      shape: 'Прямая',
      shapeCoeff: 1.0,
      length: 3.5,
      material: 'Практичный ЛДСП / Пластик',
      materialCoeff: 1.0,
      gift: 'Мойка в подарок'
    };

    var steps = Array.prototype.slice.call(quizRoot.querySelectorAll('.quiz-step'));
    var stepPills = Array.prototype.slice.call(quizRoot.querySelectorAll('.step-pill'));
    var stepLabel = document.getElementById('quiz-step-label');
    var stepPercent = document.getElementById('quiz-step-percent');
    var progressBar = document.getElementById('quiz-progressbar');
    var progressFill = document.getElementById('quiz-progress-fill');
    var quizFooter = document.getElementById('quiz-footer');
    var prevBtn = document.getElementById('quiz-prev-btn');
    var nextBtn = document.getElementById('quiz-next-btn');
    var liveSummary = document.getElementById('quiz-live-summary');

    var lengthSlider = document.getElementById('length-slider');
    var lengthValueEl = document.getElementById('length-value');
    var lengthCategoryEl = document.getElementById('length-category');
    var sliderBubble = document.getElementById('slider-bubble');
    var sliderBubblePrice = document.getElementById('slider-bubble-price');
    var sliderBubbleLen = document.getElementById('slider-bubble-len');

    var resultMinEl = document.getElementById('result-min-num');
    var resultMaxEl = document.getElementById('result-max-num');
    var summaryShapeEl = document.getElementById('summary-shape');
    var summaryLengthEl = document.getElementById('summary-length');
    var summaryMaterialEl = document.getElementById('summary-material');
    var summaryGiftEl = document.getElementById('summary-gift');
    var resultCheckGiftEl = document.getElementById('result-check-gift');
    var telegramBtn = document.getElementById('telegram-send-btn');
    var copyBtn = document.getElementById('copy-calc-btn');
    var copyLabel = document.getElementById('copy-calc-label');
    var copyFeedback = document.getElementById('copy-feedback');
    var editBtn = document.getElementById('quiz-edit-btn');

    var latestCalculationText = '';
    var counterRafId = null;

    function getLengthCategory(len) {
      if (len <= 2.5) return 'Компактная кухня или студия';
      if (len <= 4.5) return 'Стандартная кухня для квартиры';
      if (len <= 6.0) return 'Просторная кухня-гостиная';
      return 'Большой гарнитур для дома или коттеджа';
    }

    function calculatePrices() {
      var rawMin = BASE_RATE_PER_METER * state.length * state.shapeCoeff * state.materialCoeff;
      var minPrice = Math.round(rawMin / 1000) * 1000;
      var maxPrice = Math.round((minPrice * 1.2) / 1000) * 1000;
      return { min: minPrice, max: maxPrice };
    }

    function updateSliderVisual() {
      if (!lengthSlider) return;
      var min = parseFloat(lengthSlider.min);
      var max = parseFloat(lengthSlider.max);
      var val = parseFloat(lengthSlider.value);
      var percent = ((val - min) / (max - min)) * 100;

      lengthSlider.style.background =
        'linear-gradient(to right, #B8292F 0%, #B8292F ' +
        percent +
        '%, #DDD5C8 ' +
        percent +
        '%, #DDD5C8 100%)';

      state.length = val;
      if (lengthValueEl) lengthValueEl.textContent = val.toFixed(1);
      if (lengthCategoryEl) lengthCategoryEl.textContent = getLengthCategory(val);

      // Живой бейдж цены прямо над бегунком
      var previewPrices = calculatePrices();
      if (sliderBubblePrice) {
        sliderBubblePrice.textContent = 'от ' + formatNumber(previewPrices.min, '\u00A0') + ' ₽';
      }
      if (sliderBubbleLen) {
        sliderBubbleLen.textContent = val.toFixed(1) + ' м';
      }
      if (sliderBubble) {
        var clampedPct = Math.min(91, Math.max(9, percent));
        sliderBubble.style.left = clampedPct + '%';
      }

      updateLiveSummary();
    }

    function updateLiveSummary() {
      if (!liveSummary) return;
      liveSummary.textContent = state.shape + ' · ' + state.length.toFixed(1) + ' м';
    }

    function buildCalculationMessage(prices) {
      var minFormatted = formatNumber(prices.min, ' ');
      var maxFormatted = formatNumber(prices.max, ' ');

      return [
        'Здравствуйте! Выполнил(а) расчёт кухни на сайте KooK:',
        '• Планировка: ' + state.shape,
        '• Примерная длина: ' + state.length.toFixed(1) + ' м',
        '• Материал фасадов: ' + state.material,
        '• Предварительная стоимость: от ' + minFormatted + ' ₽ до ' + maxFormatted + ' ₽',
        '• Выбранный подарок: ' + state.gift,
        '',
        'Подскажите, как записаться на бесплатный замер и 3D-проект?'
      ].join('\n');
    }

    // Плавный счётчик цифр от 0 до итоговой суммы за 0.8 секунды
    function animatePriceCounter(targetMin, targetMax) {
      if (counterRafId) {
        window.cancelAnimationFrame(counterRafId);
        counterRafId = null;
      }

      if (prefersReducedMotion || !resultMinEl || !resultMaxEl) {
        if (resultMinEl) resultMinEl.textContent = formatNumber(targetMin, '\u00A0');
        if (resultMaxEl) resultMaxEl.textContent = formatNumber(targetMax, '\u00A0');
        return;
      }

      var duration = 800;
      var startTime = null;

      function frame(now) {
        if (!startTime) startTime = now;
        var elapsed = now - startTime;
        var progress = Math.min(1, elapsed / duration);
        var eased = 1 - Math.pow(1 - progress, 3);

        var curMin = Math.round((targetMin * eased) / 1000) * 1000;
        var curMax = Math.round((targetMax * eased) / 1000) * 1000;

        if (progress >= 1) {
          curMin = targetMin;
          curMax = targetMax;
        }

        resultMinEl.textContent = formatNumber(curMin, '\u00A0');
        resultMaxEl.textContent = formatNumber(curMax, '\u00A0');

        if (progress < 1) {
          counterRafId = window.requestAnimationFrame(frame);
        } else {
          counterRafId = null;
        }
      }

      resultMinEl.textContent = '0';
      resultMaxEl.textContent = '0';
      counterRafId = window.requestAnimationFrame(frame);
    }

    function renderResult() {
      var prices = calculatePrices();

      animatePriceCounter(prices.min, prices.max);

      if (summaryShapeEl) summaryShapeEl.textContent = state.shape;
      if (summaryLengthEl) summaryLengthEl.textContent = state.length.toFixed(1) + ' м';
      if (summaryMaterialEl) summaryMaterialEl.textContent = state.material;
      if (summaryGiftEl) summaryGiftEl.textContent = state.gift;
      if (resultCheckGiftEl) resultCheckGiftEl.textContent = state.gift;

      latestCalculationText = buildCalculationMessage(prices);
      if (telegramBtn) {
        telegramBtn.setAttribute('href', TELEGRAM_BASE_URL + encodeURIComponent(latestCalculationText));
      }

      if (copyFeedback) copyFeedback.textContent = '';
      if (copyLabel) copyLabel.textContent = 'Скопировать расчёт';
    }

    function updateStepPills(targetStep) {
      var isResult = targetStep === 'result';
      stepPills.forEach(function (pill) {
        var pillStep = parseInt(pill.getAttribute('data-pill'), 10);
        pill.classList.remove('is-current', 'is-done');
        if (isResult) {
          pill.classList.add('is-done');
        } else if (pillStep < targetStep) {
          pill.classList.add('is-done');
        } else if (pillStep === targetStep) {
          pill.classList.add('is-current');
        }
      });
    }

    function renderStep(targetStep, direction) {
      state.step = targetStep;
      var isResult = targetStep === 'result';
      var isBackward = direction === 'prev';

      steps.forEach(function (el) {
        var elStep = el.getAttribute('data-step');
        var active = String(targetStep) === elStep;
        el.hidden = !active;
        el.classList.remove('is-active', 'is-prev');
        if (active) {
          // Перезапуск CSS-анимации перехода шага
          void el.offsetWidth;
          el.classList.add('is-active');
          if (isBackward) el.classList.add('is-prev');
        }
      });

      updateStepPills(targetStep);

      if (isResult) {
        renderResult();
        if (stepLabel) stepLabel.textContent = 'Расчёт готов';
        if (stepPercent) stepPercent.textContent = '100%';
        if (progressFill) progressFill.style.width = '100%';
        if (progressBar) progressBar.setAttribute('aria-valuenow', '100');
        if (quizFooter) quizFooter.hidden = true;
      } else {
        var stepNum = Number(targetStep);
        var pct = Math.round((stepNum / 4) * 100);
        if (stepLabel) stepLabel.textContent = 'Шаг ' + stepNum + ' из 4';
        if (stepPercent) stepPercent.textContent = pct + '%';
        if (progressFill) progressFill.style.width = pct + '%';
        if (progressBar) progressBar.setAttribute('aria-valuenow', String(pct));
        if (quizFooter) quizFooter.hidden = false;
        if (prevBtn) prevBtn.disabled = stepNum <= 1;
        if (nextBtn) nextBtn.textContent = stepNum === 4 ? 'Показать расчёт' : 'Далее';
        if (stepNum === 2) updateSliderVisual();
      }
    }

    quizRoot.querySelectorAll('.option-card').forEach(function (card) {
      card.addEventListener('click', function () {
        var field = card.getAttribute('data-field');
        var value = card.getAttribute('data-value');
        var coeffAttr = card.getAttribute('data-coeff');
        var group = card.closest('[role="radiogroup"]');

        if (group) {
          group.querySelectorAll('.option-card').forEach(function (sibling) {
            sibling.classList.remove('is-selected');
            sibling.setAttribute('aria-checked', 'false');
          });
        }

        card.classList.add('is-selected');
        card.setAttribute('aria-checked', 'true');

        if (field === 'shape') {
          state.shape = value;
          state.shapeCoeff = parseFloat(coeffAttr) || 1.0;
        } else if (field === 'material') {
          state.material = value;
          state.materialCoeff = parseFloat(coeffAttr) || 1.0;
        } else if (field === 'gift') {
          state.gift = value;
        }

        updateSliderVisual();
        updateLiveSummary();
      });
    });

    if (lengthSlider) {
      lengthSlider.addEventListener('input', updateSliderVisual);
      updateSliderVisual();
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        if (typeof state.step === 'number' && state.step > 1) {
          renderStep(state.step - 1, 'prev');
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        if (typeof state.step === 'number') {
          if (state.step < 4) {
            renderStep(state.step + 1, 'next');
          } else {
            renderStep('result', 'next');
          }
        }
      });
    }

    if (editBtn) {
      editBtn.addEventListener('click', function () {
        renderStep(1, 'prev');
      });
    }

    function fallbackCopy(text) {
      var textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      var copied = false;
      try {
        copied = document.execCommand('copy');
      } catch (err) {
        copied = false;
      }
      document.body.removeChild(textarea);
      return copied;
    }

    function showCopySuccess() {
      if (copyLabel) copyLabel.textContent = 'Расчёт скопирован';
      if (copyFeedback) {
        copyFeedback.textContent = 'Текст расчёта в буфере обмена — вставьте его в любой мессенджер.';
      }
    }

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (!latestCalculationText) return;

        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(latestCalculationText).then(
            function () {
              showCopySuccess();
            },
            function () {
              if (fallbackCopy(latestCalculationText)) {
                showCopySuccess();
              } else if (copyFeedback) {
                copyFeedback.textContent = 'Не удалось скопировать автоматически — нажмите кнопку Telegram выше.';
              }
            }
          );
        } else if (fallbackCopy(latestCalculationText)) {
          showCopySuccess();
        }
      });
    }

    updateLiveSummary();
    renderStep(1, 'next');
  }

  /* =========================================================
     6. Галерея проектов (onerror-защита + Лайтбокс)
     ========================================================= */
  function initGalleryAndLightbox() {
    var grid = document.getElementById('projects-grid');
    var lightbox = document.getElementById('lightbox');
    if (!grid || !lightbox) return;

    var lightboxImg = document.getElementById('lightbox-img');
    var lightboxTitle = document.getElementById('lightbox-title');
    var lightboxMeta = document.getElementById('lightbox-meta');
    var lightboxPrice = document.getElementById('lightbox-price');
    var closeBtn = document.getElementById('lightbox-close');
    var prevBtn = document.getElementById('lightbox-prev');
    var nextBtn = document.getElementById('lightbox-next');

    var activeIndex = 0;
    var lastFocusedEl = null;

    grid.querySelectorAll('[data-project-card] img').forEach(function (img) {
      if (img.complete && img.naturalWidth === 0) {
        window.kookHideMissingCard(img);
      } else {
        img.addEventListener('error', function () {
          window.kookHideMissingCard(img);
        });
      }
    });

    function getVisibleProjects() {
      var cards = Array.prototype.slice.call(grid.querySelectorAll('[data-project-card]'));
      return cards
        .filter(function (card) {
          return !card.hidden && card.dataset.missing !== 'true';
        })
        .map(function (card) {
          var img = card.querySelector('img');
          var title = card.querySelector('.project-title');
          var specs = Array.prototype.slice.call(card.querySelectorAll('.project-specs dd'));
          var price = card.querySelector('.project-price');
          return {
            card: card,
            src: img ? img.getAttribute('src') : '',
            alt: img ? img.getAttribute('alt') : '',
            title: title ? title.textContent.trim() : '',
            meta: specs
              .map(function (el) {
                return el.textContent.trim();
              })
              .join(' · '),
            price: price ? price.textContent.trim() : ''
          };
        });
    }

    function renderLightboxItem(index) {
      var items = getVisibleProjects();
      if (!items.length) return;

      activeIndex = (index + items.length) % items.length;
      var item = items[activeIndex];

      if (lightboxImg) {
        lightboxImg.src = item.src;
        lightboxImg.alt = item.alt;
      }
      if (lightboxTitle) lightboxTitle.textContent = item.title;
      if (lightboxMeta) lightboxMeta.textContent = item.meta;
      if (lightboxPrice) lightboxPrice.textContent = item.price;

      var multiple = items.length > 1;
      if (prevBtn) prevBtn.hidden = !multiple;
      if (nextBtn) nextBtn.hidden = !multiple;
    }

    function openLightbox(card) {
      var items = getVisibleProjects();
      var idx = items.findIndex(function (item) {
        return item.card === card;
      });
      if (idx === -1) return;

      lastFocusedEl = document.activeElement;
      renderLightboxItem(idx);
      lightbox.hidden = false;
      document.body.style.overflow = 'hidden';
      if (closeBtn) closeBtn.focus();
    }

    function closeLightbox() {
      if (lightbox.hidden) return;
      lightbox.hidden = true;
      document.body.style.overflow = '';
      if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
        lastFocusedEl.focus();
      }
    }

    grid.querySelectorAll('[data-lightbox-trigger]').forEach(function (trigger) {
      trigger.addEventListener('click', function () {
        var card = trigger.closest('[data-project-card]');
        if (card) openLightbox(card);
      });
    });

    if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
    lightbox.querySelectorAll('[data-lightbox-close]').forEach(function (el) {
      el.addEventListener('click', closeLightbox);
    });

    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        renderLightboxItem(activeIndex - 1);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        renderLightboxItem(activeIndex + 1);
      });
    }

    document.addEventListener('keydown', function (event) {
      if (lightbox.hidden) return;
      if (event.key === 'Escape') {
        closeLightbox();
      } else if (event.key === 'ArrowLeft') {
        renderLightboxItem(activeIndex - 1);
      } else if (event.key === 'ArrowRight') {
        renderLightboxItem(activeIndex + 1);
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initHeaderAndScrollProgress();
    initHeroLightingToggle();
    initScrollReveal();
    initMagneticCards();
    initCertificateTilt();
    initQuiz();
    initGalleryAndLightbox();
  });
})();
