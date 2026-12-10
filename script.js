(function () {
  'use strict';

  var BASE_RATE_PER_METER = 45000;
  var TELEGRAM_BASE_URL = 'https://t.me/mars_codex?text=';
  var DEFAULT_BRAND_NAME = 'FORMAT';
  var activeBrandName = DEFAULT_BRAND_NAME;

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
     1. Название студии из URL ?name=...
     ========================================================= */
  function initBrandPersonalization() {
    var customName = getCustomBrandName();
    if (!customName) return;

    activeBrandName = customName;
    document.title = customName + ' — Кухни и интерьеры на заказ';

    document.querySelectorAll('[data-brand-name]').forEach(function (el) {
      el.textContent = customName;
    });

    document.querySelectorAll('.brand[aria-label]').forEach(function (el) {
      var label = el.getAttribute('aria-label') || '';
      el.setAttribute('aria-label', label.replace(/FORMAT|Формат/g, customName));
    });
  }

  /* Гигантское название студии на первом экране под ширину контейнера */
  function fitHeroBrand() {
    document.querySelectorAll('[data-fit-brand]').forEach(function (el) {
      var box = el.parentElement;
      if (!box) return;
      var available = box.clientWidth;
      if (!available) return;

      var isMobile = window.innerWidth <= 640;
      el.style.fontSize = '100px';
      var measured = el.getBoundingClientRect().width;
      if (!measured) return;

      var maxSize = isMobile ? 76 : 185;
      var fillRatio = isMobile ? 0.92 : 0.98;
      var size = Math.max(24, Math.min(maxSize, Math.floor((100 * available * fillRatio) / measured)));
      el.style.fontSize = size + 'px';

      // Дополнительная страховка на 375px: гарантируем, что текст не вылезает за пределы блока
      while (size > 20 && el.getBoundingClientRect().width > available - 2) {
        size -= 2;
        el.style.fontSize = size + 'px';
      }
    });
  }

  function initHeroBrandFit() {
    var lastWidth = window.innerWidth;
    var scheduled = false;

    fitHeroBrand();

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(fitHeroBrand);
    }

    window.addEventListener(
      'resize',
      function () {
        if (window.innerWidth === lastWidth || scheduled) return;
        scheduled = true;
        window.requestAnimationFrame(function () {
          scheduled = false;
          lastWidth = window.innerWidth;
          fitHeroBrand();
        });
      },
      { passive: true }
    );
  }

  /* =========================================================
     2. Шапка, мобильное меню и подсветка активного раздела
     ========================================================= */
  function initHeader() {
    var header = document.getElementById('site-header');
    var burgerBtn = document.getElementById('burger-btn');
    var mobileMenu = document.getElementById('mobile-menu');

    function updateHeader() {
      if (!header) return;
      header.classList.toggle('is-scrolled', (window.scrollY || 0) > 24);
    }

    updateHeader();
    window.addEventListener('scroll', updateHeader, { passive: true });

    if (!burgerBtn || !mobileMenu || !header) return;

    function setMenuOpen(isOpen) {
      burgerBtn.setAttribute('aria-expanded', String(isOpen));
      burgerBtn.setAttribute('aria-label', isOpen ? 'Закрыть меню' : 'Открыть меню');
      mobileMenu.classList.toggle('is-open', isOpen);
      mobileMenu.setAttribute('aria-hidden', String(!isOpen));
      header.classList.toggle('is-menu-open', isOpen);
    }

    burgerBtn.addEventListener('click', function () {
      setMenuOpen(burgerBtn.getAttribute('aria-expanded') !== 'true');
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

  function initScrollSpy() {
    var links = Array.prototype.slice.call(document.querySelectorAll('.nav-link[data-nav]'));
    var sections = Array.prototype.slice.call(document.querySelectorAll('[data-section]'));
    var floatingBtn = document.getElementById('floating-telegram-btn');
    if (!('IntersectionObserver' in window)) return;

    var tuckedSections = { top: true, calculator: false, projects: false, contacts: false };

    function syncFloatingBtn() {
      if (!floatingBtn) return;
      var shouldTuck =
        tuckedSections.top ||
        tuckedSections.calculator ||
        tuckedSections.projects ||
        tuckedSections.contacts;
      floatingBtn.classList.toggle('is-tucked', shouldTuck);
    }

    syncFloatingBtn();

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          var id = entry.target.getAttribute('data-section');

          if (id === 'top' || id === 'calculator' || id === 'projects' || id === 'contacts') {
            tuckedSections[id] = entry.isIntersecting;
            syncFloatingBtn();
          }

          if (!entry.isIntersecting) return;
          links.forEach(function (link) {
            link.classList.toggle('is-active', link.getAttribute('data-nav') === id);
          });
        });
      },
      { rootMargin: '-40% 0px -45% 0px' }
    );

    sections.forEach(function (section) {
      observer.observe(section);
    });

    window.addEventListener('resize', syncFloatingBtn, { passive: true });
  }

  /* =========================================================
     3. Плавное появление блоков (с безопасным fallback)
     ========================================================= */
  function initReveal() {
    var items = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
    if (!items.length) return;

    function revealAll() {
      items.forEach(function (el) {
        el.classList.add('is-revealed');
      });
    }

    if (!('IntersectionObserver' in window)) {
      revealAll();
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var el = entry.target;
          var siblings = el.parentElement ? el.parentElement.querySelectorAll(':scope > [data-reveal]') : [];
          var index = Array.prototype.indexOf.call(siblings, el);
          el.style.transitionDelay = Math.max(0, index) * 70 + 'ms';
          el.classList.add('is-revealed');
          observer.unobserve(el);
        });
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.06 }
    );

    items.forEach(function (el) {
      observer.observe(el);
    });

    window.setTimeout(revealAll, 3200);
  }

  /* =========================================================
     4. Калькулятор стоимости (4 шага + итог + превью менеджеру)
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
      gift: 'Мойка в подарок',
      channel: 'telegram',
      phone: ''
    };

    var quizBody = quizRoot.querySelector('.quiz-body');
    var steps = Array.prototype.slice.call(quizRoot.querySelectorAll('.quiz-step'));
    var stepTabs = Array.prototype.slice.call(quizRoot.querySelectorAll('.step-tab'));
    var stepLabel = document.getElementById('quiz-step-label');
    var stepPercent = document.getElementById('quiz-step-percent');
    var progressBar = document.getElementById('quiz-progressbar');
    var progressFill = document.getElementById('quiz-progress-fill');
    var quizFooter = document.getElementById('quiz-footer');
    var prevBtn = document.getElementById('quiz-prev-btn');
    var nextBtn = document.getElementById('quiz-next-btn');
    var nextLabel = document.getElementById('quiz-next-label');
    var liveSummary = document.getElementById('quiz-live-summary');
    var maxBodyHeight = 0;
    var lastQuizWidth = window.innerWidth;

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
    var phoneInput = document.getElementById('lead-phone-input');
    var telegramBtn = document.getElementById('telegram-send-btn');
    var sendBtnLabel = document.getElementById('send-btn-label');
    var editBtn = document.getElementById('quiz-edit-btn');

    var chatEl = document.getElementById('chat-preview');
    var chatAvatarEl = document.getElementById('chat-avatar');
    var chatStatusEl = document.getElementById('chat-status');
    var previewShapeEl = document.getElementById('preview-shape');
    var previewLengthEl = document.getElementById('preview-length');
    var previewMaterialEl = document.getElementById('preview-material');
    var previewGiftEl = document.getElementById('preview-gift');
    var previewBudgetEl = document.getElementById('preview-budget');
    var previewPhoneEl = document.getElementById('preview-phone');
    var previewTimeEl = document.getElementById('preview-time');
    var channelBtns = Array.prototype.slice.call(quizRoot.querySelectorAll('.channel-btn'));

    function getLengthCategory(len) {
      if (len <= 2.5) return 'Компактная кухня или студия';
      if (len <= 4.5) return 'Стандартная кухня для квартиры';
      if (len <= 6.0) return 'Просторная кухня-гостиная';
      return 'Большой гарнитур для дома';
    }

    function readCurrentLength() {
      if (!lengthSlider) return state.length;
      var parsed = parseFloat(lengthSlider.value);
      if (!isNaN(parsed) && parsed > 0) {
        state.length = parsed;
      }
      return state.length;
    }

    // Базовая сумма 2-го шага: 45 000 ₽ × длина × коэф. планировки
    function getStep2BasePrice() {
      var lengthMeters = readCurrentLength();
      var shapeCoeff = Math.max(1.0, Number(state.shapeCoeff) || 1.0);
      return Math.round((BASE_RATE_PER_METER * lengthMeters * shapeCoeff) / 1000) * 1000;
    }

    // Единая монотонная формула: итог строится от суммы 2-го шага × коэф. фасадов
    function calculatePrices() {
      var step2Base = getStep2BasePrice();
      var materialCoeff = Math.max(1.0, Number(state.materialCoeff) || 1.0);
      var minPrice = Math.max(step2Base, Math.round((step2Base * materialCoeff) / 1000) * 1000);
      var maxPrice = Math.round((minPrice * 1.2) / 1000) * 1000;
      return { step2Base: step2Base, min: minPrice, max: maxPrice };
    }

    function updateSliderVisual() {
      if (!lengthSlider) return;
      var min = parseFloat(lengthSlider.min);
      var max = parseFloat(lengthSlider.max);
      var val = readCurrentLength();
      var percent = ((val - min) / (max - min)) * 100;

      lengthSlider.style.background =
        'linear-gradient(to right, #E6D5C1 0%, #E6D5C1 ' + percent + '%, rgba(246, 242, 234, 0.16) ' + percent + '%, rgba(246, 242, 234, 0.16) 100%)';

      if (lengthValueEl) lengthValueEl.textContent = val.toFixed(1);
      if (lengthCategoryEl) lengthCategoryEl.textContent = getLengthCategory(val);
      if (previewPriceEl) {
        previewPriceEl.textContent = 'Ориентир: от ' + formatNumber(getStep2BasePrice(), '\u00A0') + ' ₽';
      }

      updateLiveSummary();
    }

    function updateLiveSummary() {
      if (!liveSummary) return;
      liveSummary.textContent = state.shape + ' · ' + readCurrentLength().toFixed(1) + ' м';
    }

    function buildCalculationMessage(prices) {
      var channelName = state.channel === 'max' ? 'Max' : 'Telegram';
      var lines = [
        'Здравствуйте! Выполнил(а) расчёт кухни на сайте «' + activeBrandName + '»:',
        '• Планировка: ' + state.shape,
        '• Примерная длина: ' + state.length.toFixed(1) + ' м',
        '• Материал фасадов: ' + state.material,
        '• Предварительная стоимость: от ' + formatNumber(prices.min, ' ') + ' ₽ до ' + formatNumber(prices.max, ' ') + ' ₽',
        '• Выбранный подарок: ' + state.gift,
        '• Удобный мессенджер: ' + channelName
      ];

      if (state.phone) {
        lines.push('• Телефон для связи: ' + state.phone);
      }

      lines.push('');
      lines.push('Пришлите, пожалуйста, подробную смету и варианты для бесплатного 3D-проекта.');
      return lines.join('\n');
    }

    function syncMessengerLink() {
      if (!telegramBtn) return;
      var prices = calculatePrices();
      telegramBtn.setAttribute('href', TELEGRAM_BASE_URL + encodeURIComponent(buildCalculationMessage(prices)));
    }

    function renderPhonePreview() {
      if (previewPhoneEl) {
        previewPhoneEl.textContent = state.phone || 'не указан (можно дописать в чате)';
      }
      syncMessengerLink();
    }

    function renderChannel() {
      var isMax = state.channel === 'max';
      if (chatEl) chatEl.setAttribute('data-channel', state.channel);
      if (chatAvatarEl) chatAvatarEl.textContent = isMax ? 'MAX' : 'TG';
      if (chatStatusEl) chatStatusEl.textContent = isMax ? 'Входящее в Max · только что' : 'Входящее в Telegram · только что';
      if (sendBtnLabel) sendBtnLabel.textContent = isMax ? 'Получить смету в Max' : 'Получить смету в Telegram';

      channelBtns.forEach(function (btn) {
        var active = btn.getAttribute('data-channel') === state.channel;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });

      syncMessengerLink();
    }

    function renderResult() {
      var prices = calculatePrices();
      var minText = formatNumber(prices.min, '\u00A0');
      var maxText = formatNumber(prices.max, '\u00A0');

      if (resultMinEl) resultMinEl.textContent = minText;
      if (resultMaxEl) resultMaxEl.textContent = maxText;

      if (summaryShapeEl) summaryShapeEl.textContent = state.shape;
      if (summaryLengthEl) summaryLengthEl.textContent = state.length.toFixed(1) + ' м';
      if (summaryMaterialEl) summaryMaterialEl.textContent = state.material;
      if (summaryGiftEl) summaryGiftEl.textContent = state.gift;
      if (resultCheckGiftEl) resultCheckGiftEl.textContent = state.gift;

      if (previewShapeEl) previewShapeEl.textContent = state.shape;
      if (previewLengthEl) previewLengthEl.textContent = state.length.toFixed(1) + ' м';
      if (previewMaterialEl) previewMaterialEl.textContent = state.material;
      if (previewGiftEl) previewGiftEl.textContent = state.gift;
      if (previewBudgetEl) previewBudgetEl.textContent = 'от ' + minText + ' ₽ до ' + maxText + ' ₽';

      if (previewTimeEl) {
        var now = new Date();
        previewTimeEl.textContent = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
      }

      renderPhonePreview();
      renderChannel();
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

    // Фиксация минимальной высоты тела квиза (защита от скачков скролла на мобильных)
    function lockQuizBodyMinHeight() {
      if (!quizBody) return;
      var currentHeight = quizBody.offsetHeight;
      if (currentHeight > maxBodyHeight) {
        maxBodyHeight = currentHeight;
        quizBody.style.minHeight = maxBodyHeight + 'px';
      }
    }

    function renderStep(targetStep) {
      lockQuizBodyMinHeight();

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
        if (nextLabel) nextLabel.textContent = stepNum === 4 ? 'Показать расчёт' : 'Далее';
        if (stepNum === 2) updateSliderVisual();
      }
    }

    function focusWithoutScroll(el) {
      if (!el || typeof el.focus !== 'function') return;
      try {
        el.focus({ preventScroll: true });
      } catch (err) {
        // Игнорируем в старых браузерах без поддержки preventScroll
      }
    }

    function preventFocusJump(el) {
      if (!el) return;
      el.addEventListener('mousedown', function (event) {
        event.preventDefault();
      });
    }

    quizRoot.querySelectorAll('.option-card').forEach(function (card) {
      preventFocusJump(card);
      card.addEventListener('click', function (event) {
        event.preventDefault();
        focusWithoutScroll(card);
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

        updateLiveSummary();
      });
    });

    channelBtns.forEach(function (btn) {
      preventFocusJump(btn);
      btn.addEventListener('click', function (event) {
        event.preventDefault();
        focusWithoutScroll(btn);
        state.channel = btn.getAttribute('data-channel') === 'max' ? 'max' : 'telegram';
        renderChannel();
      });
    });

    if (phoneInput) {
      var handlePhoneChange = function () {
        state.phone = phoneInput.value.replace(/\s+/g, ' ').trim();
        renderPhonePreview();
      };
      phoneInput.addEventListener('input', handlePhoneChange);
      phoneInput.addEventListener('change', handlePhoneChange);
    }

    if (lengthSlider) {
      lengthSlider.addEventListener('input', updateSliderVisual);
      lengthSlider.addEventListener('change', updateSliderVisual);
      updateSliderVisual();
    }

    if (prevBtn) {
      preventFocusJump(prevBtn);
      prevBtn.addEventListener('click', function (event) {
        event.preventDefault();
        focusWithoutScroll(prevBtn);
        if (typeof state.step === 'number' && state.step > 1) {
          renderStep(state.step - 1);
        }
      });
    }

    if (nextBtn) {
      preventFocusJump(nextBtn);
      nextBtn.addEventListener('click', function (event) {
        event.preventDefault();
        focusWithoutScroll(nextBtn);
        if (typeof state.step === 'number') {
          renderStep(state.step < 4 ? state.step + 1 : 'result');
        }
      });
    }

    if (editBtn) {
      preventFocusJump(editBtn);
      editBtn.addEventListener('click', function (event) {
        event.preventDefault();
        focusWithoutScroll(editBtn);
        renderStep(1);
      });
    }

    // Сбрасываем minHeight только при реальном изменении ширины экрана
    window.addEventListener(
      'resize',
      function () {
        if (!quizBody || window.innerWidth === lastQuizWidth) return;
        lastQuizWidth = window.innerWidth;
        maxBodyHeight = 0;
        quizBody.style.minHeight = '';
      },
      { passive: true }
    );

    // Внешние кнопки «Выбрать эту планировку» из карточек примеров работ
    var calcSection = document.getElementById('calculator');
    var prefersReducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    document.querySelectorAll('[data-select-shape]').forEach(function (trigger) {
      trigger.addEventListener('click', function (event) {
        event.preventDefault();
        var targetShape = trigger.getAttribute('data-select-shape');
        if (!targetShape) return;

        var shapeCards = quizRoot.querySelectorAll('.option-card[data-field="shape"]');
        shapeCards.forEach(function (card) {
          var isMatch = card.getAttribute('data-value') === targetShape;
          card.classList.toggle('is-selected', isMatch);
          card.setAttribute('aria-checked', String(isMatch));
          if (isMatch) {
            state.shape = targetShape;
            state.shapeCoeff = parseFloat(card.getAttribute('data-coeff')) || 1.0;
          }
        });

        updateSliderVisual();
        renderStep(1);

        if (calcSection && typeof calcSection.scrollIntoView === 'function') {
          calcSection.scrollIntoView({
            behavior: prefersReducedMotion ? 'auto' : 'smooth',
            block: 'start'
          });
        }
      });
    });

    updateLiveSummary();
    renderStep(1);
  }

  /* =========================================================
     5. Лайтбокс для примеров работ
     ========================================================= */
  function initLightbox() {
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

    function getProjects() {
      return Array.prototype.slice.call(grid.querySelectorAll('[data-project-card]')).map(function (card) {
        var img = card.querySelector('img');
        var title = card.querySelector('.project-title');
        var specs = card.querySelector('.project-specs');
        var price = card.querySelector('.project-price');
        var term = card.querySelector('.project-term');
        return {
          card: card,
          src: img ? img.currentSrc || img.getAttribute('src') : '',
          alt: img ? img.getAttribute('alt') : '',
          title: title ? title.textContent.trim() : '',
          meta: [specs ? specs.textContent.trim() : '', term ? term.textContent.trim() : ''].filter(Boolean).join(' · '),
          price: price ? price.textContent.trim() : ''
        };
      });
    }

    function renderItem(index) {
      var items = getProjects();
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
    }

    function openLightbox(card) {
      var idx = getProjects().findIndex(function (item) {
        return item.card === card;
      });
      if (idx === -1) return;
      lastFocusedEl = document.activeElement;
      renderItem(idx);
      lightbox.hidden = false;
      document.body.style.overflow = 'hidden';
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    }

    function closeLightbox() {
      if (lightbox.hidden) return;
      lightbox.hidden = true;
      document.body.style.overflow = '';
      if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
        lastFocusedEl.focus({ preventScroll: true });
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
    if (prevBtn) prevBtn.addEventListener('click', function () { renderItem(activeIndex - 1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { renderItem(activeIndex + 1); });

    document.addEventListener('keydown', function (event) {
      if (lightbox.hidden) return;
      if (event.key === 'Escape') closeLightbox();
      else if (event.key === 'ArrowLeft') renderItem(activeIndex - 1);
      else if (event.key === 'ArrowRight') renderItem(activeIndex + 1);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initBrandPersonalization();
    initHeroBrandFit();
    initHeader();
    initScrollSpy();
    initReveal();
    initQuiz();
    initLightbox();
  });
})();
