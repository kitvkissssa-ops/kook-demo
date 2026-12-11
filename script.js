(function () {
  'use strict';

  var CMS = window.CMS_CONFIG || {};
  var FALLBACK_PRICES = CMS.FALLBACK_PRICES || {};
  var BASE_RATE_PER_METER = readFallbackPrice('base_rate', 45000);
  var RANGE_SPREAD = readFallbackPrice('range_spread', 1.2);
  var TELEGRAM_BASE_URL = 'https://t.me/mars_codex?text=';
  var DEFAULT_BRAND_NAME = 'FORMAT';
  var activeBrandName = DEFAULT_BRAND_NAME;

  function readFallbackPrice(key, defaultVal) {
    var entry = FALLBACK_PRICES[key];
    if (entry && typeof entry.price === 'number' && !isNaN(entry.price)) {
      return entry.price;
    }
    return defaultVal;
  }

  function parseNumericPrice(rawValue) {
    if (typeof rawValue === 'number') {
      return isFinite(rawValue) ? rawValue : NaN;
    }
    if (typeof rawValue !== 'string') return NaN;
    var cleaned = rawValue
      .replace(/\s+/g, '')
      .replace(/₽|руб\.?/gi, '')
      .replace(',', '.')
      .trim();
    if (!cleaned) return NaN;
    var num = parseFloat(cleaned);
    return isFinite(num) ? num : NaN;
  }

  function isConfiguredValue(val) {
    if (typeof val !== 'string') return false;
    var trimmed = val.trim();
    return Boolean(trimmed) && trimmed.indexOf('ВСТАВЬТЕ_') !== 0;
  }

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
      shapeKey: 'shape_straight',
      shape: 'Прямая',
      shapeValue: readFallbackPrice('shape_straight', 1.0),
      length: 3.5,
      materialKey: 'material_ldsp',
      material: 'Практичный ЛДСП / Пластик',
      materialValue: readFallbackPrice('material_ldsp', 1.0),
      gift: 'Мойка в подарок',
      channel: 'telegram',
      phone: ''
    };

    var activePrices = {};
    Object.keys(FALLBACK_PRICES).forEach(function (key) {
      var item = FALLBACK_PRICES[key];
      activePrices[key] = {
        label: item && item.label ? String(item.label) : '',
        price: item && typeof item.price === 'number' ? item.price : NaN
      };
    });

    var baseRateTextEl = document.getElementById('calc-base-rate-text');
    var sendStatusEl = document.getElementById('lead-send-status');
    var defaultStatusText = sendStatusEl ? sendStatusEl.textContent : '';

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

    function applyModifier(baseAmount, priceVal) {
      var num = Number(priceVal);
      if (!isFinite(num) || num <= 0) return baseAmount;
      // Числа >= 100 работают как фиксированная доплата в ₽, числа < 10 — как коэффициент
      if (num >= 100) {
        return baseAmount + num;
      }
      return baseAmount * Math.max(1.0, num);
    }

    function formatTierBadge(priceVal) {
      var num = Number(priceVal);
      if (!isFinite(num) || num <= 0 || num === 1) return 'Базовая цена';
      if (num >= 100) {
        return '+' + formatNumber(num, '\u00A0') + ' ₽';
      }
      var pct = Math.round((num - 1) * 100);
      return pct > 0 ? '+' + pct + '% к базе' : 'Базовая цена';
    }

    // Базовая сумма 2-го шага: ставка за п.м. × длина с учётом планировки
    function getStep2BasePrice() {
      var lengthMeters = readCurrentLength();
      var baseRate = Math.max(1000, Number(BASE_RATE_PER_METER) || 45000);
      var rawBase = baseRate * lengthMeters;
      var withShape = applyModifier(rawBase, state.shapeValue);
      return Math.round(withShape / 1000) * 1000;
    }

    // Единая монотонная формула: итог строится от суммы 2-го шага с учётом фасадов
    function calculatePrices() {
      var step2Base = getStep2BasePrice();
      var withMaterial = applyModifier(step2Base, state.materialValue);
      var minPrice = Math.max(step2Base, Math.round(withMaterial / 1000) * 1000);
      var spread = Number(RANGE_SPREAD);
      var multiplier = isFinite(spread) && spread >= 1.0 ? spread : 1.2;
      var maxPrice = Math.round((minPrice * multiplier) / 1000) * 1000;
      return { step2Base: step2Base, min: minPrice, max: maxPrice };
    }

    function applyCmsPrices(priceMap) {
      if (!priceMap || typeof priceMap !== 'object') return;

      Object.keys(priceMap).forEach(function (key) {
        var incoming = priceMap[key];
        if (!incoming || !isFinite(incoming.price)) return;
        activePrices[key] = {
          label: incoming.label || (activePrices[key] && activePrices[key].label) || '',
          price: incoming.price
        };
      });

      if (activePrices.base_rate && isFinite(activePrices.base_rate.price) && activePrices.base_rate.price > 0) {
        BASE_RATE_PER_METER = activePrices.base_rate.price;
        if (baseRateTextEl) {
          baseRateTextEl.textContent = formatNumber(BASE_RATE_PER_METER, '\u00A0');
        }
      }

      if (activePrices.range_spread && isFinite(activePrices.range_spread.price) && activePrices.range_spread.price >= 1.0) {
        RANGE_SPREAD = activePrices.range_spread.price;
      }

      quizRoot.querySelectorAll('.option-card[data-price-key]').forEach(function (card) {
        var key = card.getAttribute('data-price-key');
        var entry = activePrices[key];
        if (!entry || !isFinite(entry.price)) return;

        card.setAttribute('data-coeff', String(entry.price));

        if (entry.label) {
          card.setAttribute('data-value', entry.label);
          var titleEl = card.querySelector('.option-title');
          if (titleEl) titleEl.textContent = entry.label;
        }

        var tierEl = card.querySelector('.option-tier');
        if (tierEl) {
          tierEl.textContent = formatTierBadge(entry.price);
        }

        if (card.classList.contains('is-selected')) {
          var field = card.getAttribute('data-field');
          if (field === 'shape') {
            state.shapeKey = key;
            state.shape = card.getAttribute('data-value') || state.shape;
            state.shapeValue = entry.price;
          } else if (field === 'material') {
            state.materialKey = key;
            state.material = card.getAttribute('data-value') || state.material;
            state.materialValue = entry.price;
          }
        }
      });

      updateSliderVisual();
      renderResult();
    }

    function parseGvizTable(parsed) {
      if (!parsed || parsed.status === 'error') return null;
      var rows = parsed.table && Array.isArray(parsed.table.rows) ? parsed.table.rows : [];
      var sheetPrices = {};

      rows.forEach(function (row) {
        var cells = row && Array.isArray(row.c) ? row.c : [];
        var keyCell = cells[0];
        var labelCell = cells[1];
        var priceCell = cells[2];

        var rawKey = keyCell && keyCell.v != null ? String(keyCell.v).trim().toLowerCase() : '';
        if (!rawKey) return;

        var rawPrice =
          priceCell && priceCell.v != null
            ? priceCell.v
            : priceCell && priceCell.f != null
              ? priceCell.f
              : '';
        var numericPrice = parseNumericPrice(rawPrice);
        if (!isFinite(numericPrice)) return;

        var labelText = labelCell && labelCell.v != null ? String(labelCell.v).trim() : '';
        sheetPrices[rawKey] = {
          label: labelText,
          price: numericPrice
        };
      });

      return Object.keys(sheetPrices).length > 0 ? sheetPrices : null;
    }

    function loadPricesViaJsonp(sheetId, sheetName) {
      var cbName = '__cmsGvizCb_' + Date.now();
      var scriptEl = document.createElement('script');
      var settled = false;

      function cleanup() {
        if (scriptEl.parentNode) scriptEl.parentNode.removeChild(scriptEl);
        try {
          delete window[cbName];
        } catch (err) {
          window[cbName] = undefined;
        }
      }

      window[cbName] = function (parsed) {
        settled = true;
        cleanup();
        var sheetPrices = parseGvizTable(parsed);
        if (sheetPrices) applyCmsPrices(sheetPrices);
      };

      scriptEl.onerror = function () {
        if (!settled) {
          settled = true;
          cleanup();
        }
      };

      scriptEl.src =
        'https://docs.google.com/spreadsheets/d/' +
        encodeURIComponent(sheetId.trim()) +
        '/gviz/tq?tqx=responseHandler:' +
        cbName +
        '&sheet=' +
        encodeURIComponent(sheetName) +
        '&headers=0&t=' +
        Date.now();
      scriptEl.async = true;
      document.head.appendChild(scriptEl);
    }

    function loadPricesFromGoogleSheet() {
      var sheetId = CMS.SHEET_ID;
      var sheetName = CMS.SHEET_NAME || 'Прайс';
      if (!isConfiguredValue(sheetId) || typeof window.fetch !== 'function') return;

      var url =
        'https://docs.google.com/spreadsheets/d/' +
        encodeURIComponent(sheetId.trim()) +
        '/gviz/tq?tqx=out:json&sheet=' +
        encodeURIComponent(sheetName) +
        '&headers=0&t=' +
        Date.now();

      window
        .fetch(url, { cache: 'no-store' })
        .then(function (response) {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.text();
        })
        .then(function (rawText) {
          if (rawText.indexOf('google.visualization.Query.setResponse') === -1) {
            throw new Error('Sheet is not publicly accessible or returned HTML');
          }
          var start = rawText.indexOf('{');
          var end = rawText.lastIndexOf('}');
          if (start === -1 || end === -1 || end <= start) {
            throw new Error('Invalid gviz payload');
          }

          var parsed = JSON.parse(rawText.slice(start, end + 1));
          var sheetPrices = parseGvizTable(parsed);
          if (sheetPrices) {
            applyCmsPrices(sheetPrices);
          }
        })
        .catch(function () {
          // Фолбэк через JSONP на случай CORS-редиректа; при закрытой таблице останутся FALLBACK_PRICES
          loadPricesViaJsonp(sheetId, sheetName);
        });
    }

    function sendLeadToWebhook() {
      var webhookUrl = CMS.WEBHOOK_URL;
      if (!isConfiguredValue(webhookUrl) || typeof window.fetch !== 'function') {
        return false;
      }

      var prices = calculatePrices();
      var priceText = 'от ' + formatNumber(prices.min, ' ') + ' ₽ до ' + formatNumber(prices.max, ' ') + ' ₽';
      var channelName = state.channel === 'max' ? 'Max' : 'Telegram';
      var customStudio = getCustomBrandName();
      var paramsSummary = [
        'Планировка: ' + state.shape,
        'Длина: ' + state.length.toFixed(1) + ' м',
        'Фасады: ' + state.material,
        'Подарок: ' + state.gift,
        'Мессенджер: ' + channelName
      ].join(' | ');

      var payload = {
        phone: state.phone || 'Не указан',
        shape: state.shape,
        length: state.length.toFixed(1),
        material: state.material,
        gift: state.gift,
        channel: channelName,
        params: paramsSummary,
        price: priceText,
        minPrice: prices.min,
        maxPrice: prices.max,
        studio: customStudio || activeBrandName
      };

      try {
        window
          .fetch(webhookUrl.trim(), {
            method: 'POST',
            mode: 'no-cors',
            headers: {
              'Content-Type': 'text/plain;charset=utf-8'
            },
            body: JSON.stringify(payload),
            keepalive: true
          })
          .catch(function () {
            // Ошибки сети не блокируют основной сценарий отправки
          });
      } catch (err) {
        return false;
      }

      return true;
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

    function resetSubmitState() {
      var isMax = state.channel === 'max';
      if (sendBtnLabel) {
        sendBtnLabel.textContent = isMax ? 'Получить смету в Max' : 'Получить смету в Telegram';
      }
      if (sendStatusEl && defaultStatusText) {
        sendStatusEl.textContent = defaultStatusText;
      }
    }

    function renderPhonePreview() {
      if (previewPhoneEl) {
        previewPhoneEl.textContent = state.phone || 'не указан (можно дописать в чате)';
      }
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
        resetSubmitState();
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
          state.shapeKey = card.getAttribute('data-price-key') || state.shapeKey;
          state.shape = value;
          state.shapeValue = parseNumericPrice(coeffAttr);
          if (!isFinite(state.shapeValue)) state.shapeValue = 1.0;
        } else if (field === 'material') {
          state.materialKey = card.getAttribute('data-price-key') || state.materialKey;
          state.material = value;
          state.materialValue = parseNumericPrice(coeffAttr);
          if (!isFinite(state.materialValue)) state.materialValue = 1.0;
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
        if (sendStatusEl && defaultStatusText) {
          sendStatusEl.textContent = defaultStatusText;
        }
      });
    });

    function handleLeadSubmit(event) {
      if (event) event.preventDefault();

      var digits = (state.phone || '').replace(/\D/g, '');
      if (digits.length < 6) {
        if (sendStatusEl) {
          sendStatusEl.textContent = 'Введите номер телефона, чтобы мы отправили расчёт и смету.';
        }
        if (phoneInput) focusWithoutScroll(phoneInput);
        return;
      }

      var channelName = state.channel === 'max' ? 'Max' : 'Telegram';
      var sent = sendLeadToWebhook();

      if (sent) {
        if (sendBtnLabel) {
          sendBtnLabel.textContent = 'Заявка отправлена ✓';
        }
        if (sendStatusEl) {
          sendStatusEl.textContent =
            'Заявка успешно отправлена! Расчёт передан менеджеру, ответим вам в ' + channelName + '.';
        }
      } else if (sendStatusEl) {
        sendStatusEl.textContent = 'Не задан WEBHOOK_URL в cms-config.js — заявка не отправлена.';
      }
    }

    if (phoneInput) {
      var handlePhoneChange = function () {
        state.phone = phoneInput.value.replace(/\s+/g, ' ').trim();
        renderPhonePreview();
        resetSubmitState();
      };
      phoneInput.addEventListener('input', handlePhoneChange);
      phoneInput.addEventListener('change', handlePhoneChange);
      phoneInput.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') {
          handleLeadSubmit(event);
        }
      });
    }

    if (telegramBtn) {
      preventFocusJump(telegramBtn);
      telegramBtn.addEventListener('click', handleLeadSubmit);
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

    var legacyShapeKeyMap = {
      'Прямая': 'shape_straight',
      'Угловая': 'shape_corner',
      'П-образная': 'shape_u',
      'С островом': 'shape_island'
    };

    document.querySelectorAll('[data-select-shape]').forEach(function (trigger) {
      trigger.addEventListener('click', function (event) {
        event.preventDefault();
        var targetShape = trigger.getAttribute('data-select-shape');
        if (!targetShape) return;
        var mappedKey = legacyShapeKeyMap[targetShape] || targetShape;

        var shapeCards = quizRoot.querySelectorAll('.option-card[data-field="shape"]');
        shapeCards.forEach(function (card) {
          var isMatch =
            card.getAttribute('data-price-key') === mappedKey ||
            card.getAttribute('data-value') === targetShape;
          card.classList.toggle('is-selected', isMatch);
          card.setAttribute('aria-checked', String(isMatch));
          if (isMatch) {
            state.shapeKey = card.getAttribute('data-price-key') || state.shapeKey;
            state.shape = card.getAttribute('data-value') || targetShape;
            state.shapeValue = parseNumericPrice(card.getAttribute('data-coeff'));
            if (!isFinite(state.shapeValue)) state.shapeValue = 1.0;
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

    applyCmsPrices(activePrices);
    updateLiveSummary();
    renderStep(1);
    loadPricesFromGoogleSheet();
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
