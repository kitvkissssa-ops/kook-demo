(function () {
  'use strict';

  var BASE_RATE_PER_METER = 45000;
  var TELEGRAM_BASE_URL = 'https://t.me/studio_demo?text=';
  var DEFAULT_BRAND_NAME = 'Формат';
  var activeBrandName = DEFAULT_BRAND_NAME;

  var prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function formatNumber(value, separator) {
    var sep = separator || ' ';
    return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  }

  function getCustomBrandName() {
    try {
      var params = new URLSearchParams(window.location.search);
      var raw = params.get('name');
      if (!raw) return '';
      var cleaned = raw.replace(/\s+/g, ' ').trim();
      return cleaned ? cleaned.slice(0, 60) : '';
    } catch (err) {
      return '';
    }
  }

  /* =========================================================
     1. Подстановка названия компании из URL ?name=...
     ========================================================= */
  function initBrandPersonalization() {
    var customName = getCustomBrandName();
    if (!customName) return;

    activeBrandName = customName;
    document.title = customName + ' — Кухни и корпусная мебель на заказ';

    document.querySelectorAll('[data-brand-name]').forEach(function (el) {
      el.textContent = customName;
    });

    document.querySelectorAll('.brand[aria-label]').forEach(function (el) {
      var label = el.getAttribute('aria-label') || '';
      el.setAttribute('aria-label', label.replace(/Формат/g, customName));
    });
  }

  /* =========================================================
     2. Липкая шапка и мобильное меню
     ========================================================= */
  function initHeader() {
    var header = document.getElementById('site-header');
    var burgerBtn = document.getElementById('burger-btn');
    var mobileMenu = document.getElementById('mobile-menu');

    function updateHeader() {
      if (!header) return;
      header.classList.toggle('is-scrolled', (window.scrollY || 0) > 12);
    }

    updateHeader();
    window.addEventListener('scroll', updateHeader, { passive: true });

    if (!burgerBtn || !mobileMenu) return;

    function setMenuOpen(isOpen) {
      burgerBtn.setAttribute('aria-expanded', String(isOpen));
      burgerBtn.setAttribute('aria-label', isOpen ? 'Закрыть меню' : 'Открыть меню');
      mobileMenu.classList.toggle('is-open', isOpen);
      mobileMenu.setAttribute('aria-hidden', String(!isOpen));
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
        if (window.innerWidth > 1024 && mobileMenu.classList.contains('is-open')) {
          setMenuOpen(false);
        }
      },
      { passive: true }
    );
  }

  /* =========================================================
     3. Калькулятор стоимости (4 шага + расчёт вилки + заявка)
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
    var stepTabs = Array.prototype.slice.call(quizRoot.querySelectorAll('.step-tab'));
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
    var previewPriceEl = document.getElementById('slider-preview-price');

    var resultMinEl = document.getElementById('result-min-num');
    var resultMaxEl = document.getElementById('result-max-num');
    var summaryShapeEl = document.getElementById('summary-shape');
    var summaryLengthEl = document.getElementById('summary-length');
    var summaryMaterialEl = document.getElementById('summary-material');
    var summaryGiftEl = document.getElementById('summary-gift');
    var resultCheckGiftEl = document.getElementById('result-check-gift');
    var telegramBtn = document.getElementById('telegram-send-btn');
    var editBtn = document.getElementById('quiz-edit-btn');

    var counterRafId = null;

    function getLengthCategory(len) {
      if (len <= 2.5) return 'Компактная кухня или студия';
      if (len <= 4.5) return 'Стандартная кухня для квартиры';
      if (len <= 6.0) return 'Просторная кухня-гостиная';
      return 'Большой гарнитур для дома';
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
        'linear-gradient(to right, #9B2C2C 0%, #9B2C2C ' +
        percent +
        '%, rgba(28, 25, 23, 0.16) ' +
        percent +
        '%, rgba(28, 25, 23, 0.16) 100%)';

      state.length = val;
      if (lengthValueEl) lengthValueEl.textContent = val.toFixed(1);
      if (lengthCategoryEl) lengthCategoryEl.textContent = getLengthCategory(val);

      var preview = calculatePrices();
      if (previewPriceEl) {
        previewPriceEl.textContent = 'Ориентир: от ' + formatNumber(preview.min, '\u00A0') + ' ₽';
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
        'Здравствуйте! Выполнил(а) расчёт кухни на сайте «' + activeBrandName + '»:',
        '• Планировка: ' + state.shape,
        '• Примерная длина: ' + state.length.toFixed(1) + ' м',
        '• Материал фасадов: ' + state.material,
        '• Предварительная стоимость: от ' + minFormatted + ' ₽ до ' + maxFormatted + ' ₽',
        '• Выбранный подарок: ' + state.gift,
        '',
        'Подскажите, когда удобно согласовать бесплатный замер и 3D-проект?'
      ].join('\n');
    }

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

      var duration = 600;
      var startTime = null;

      function frame(now) {
        if (!startTime) startTime = now;
        var progress = Math.min(1, (now - startTime) / duration);
        var eased = 1 - Math.pow(1 - progress, 3);

        var curMin = progress >= 1 ? targetMin : Math.round((targetMin * eased) / 1000) * 1000;
        var curMax = progress >= 1 ? targetMax : Math.round((targetMax * eased) / 1000) * 1000;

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

      if (telegramBtn) {
        var text = buildCalculationMessage(prices);
        telegramBtn.setAttribute('href', TELEGRAM_BASE_URL + encodeURIComponent(text));
      }
    }

    function updateStepTabs(targetStep) {
      var isResult = targetStep === 'result';
      stepTabs.forEach(function (tab) {
        var tabStep = parseInt(tab.getAttribute('data-pill'), 10);
        tab.classList.remove('is-current', 'is-done');
        if (isResult || tabStep < targetStep) {
          tab.classList.add('is-done');
        } else if (tabStep === targetStep) {
          tab.classList.add('is-current');
        }
      });
    }

    function renderStep(targetStep) {
      state.step = targetStep;
      var isResult = targetStep === 'result';

      steps.forEach(function (el) {
        var active = String(targetStep) === el.getAttribute('data-step');
        el.hidden = !active;
        el.classList.toggle('is-active', active);
      });

      updateStepTabs(targetStep);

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
          renderStep(state.step - 1);
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        if (typeof state.step === 'number') {
          renderStep(state.step < 4 ? state.step + 1 : 'result');
        }
      });
    }

    if (editBtn) {
      editBtn.addEventListener('click', function () {
        renderStep(1);
      });
    }

    updateLiveSummary();
    renderStep(1);
  }

  /* =========================================================
     4. Галерея проектов (адаптация сетки под 3/4 фото + лайтбокс)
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

    function syncGridLayout() {
      var visibleCount = grid.querySelectorAll('[data-project-card]:not([hidden])').length;
      grid.classList.toggle('is-editorial-3', visibleCount === 3);
    }

    function hideCard(imgEl) {
      window.studioHideMissingCard(imgEl);
      syncGridLayout();
    }

    grid.querySelectorAll('[data-project-card] img').forEach(function (img) {
      if (img.complete && img.naturalWidth === 0) {
        hideCard(img);
      } else {
        img.addEventListener('error', function () {
          hideCard(img);
        });
      }
    });

    syncGridLayout();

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
    initBrandPersonalization();
    initHeader();
    initQuiz();
    initGalleryAndLightbox();
  });
})();
