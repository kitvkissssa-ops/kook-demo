/**
 * Google Apps Script для приёма заявок с сайта:
 * 1) Записывает заявку новой строкой на лист «Заявки» (Дата, Телефон, Параметры, Сумма, Студия).
 * 2) Мгновенно отправляет уведомление о новой заявке в мессенджер Max через Bot API.
 *
 * Как развернуть:
 * Расширения -> Apps Script -> вставьте этот код -> заполните MAX_BOT_TOKEN и MAX_CHAT_ID ->
 * Начать развертывание -> Новое развертывание -> Веб-приложение (Доступ: Все).
 */

// === НАСТРОЙКИ БОТА MAX (вставьте ваши данные) ===
const MAX_BOT_TOKEN = 'ВСТАВЬТЕ_ТОКЕН_БОТА_MAX'; // Токен бота из кабинета MAX (передаётся в заголовке Authorization)
const MAX_CHAT_ID = 'ВСТАВЬТЕ_CHAT_ID_В_MAX';     // ID чата / группы / диалога в MAX, куда приходят заявки
const PRICE_SHEET_NAME = 'Прайс';                 // Название листа с ценами калькулятора
const LEADS_SHEET_NAME = 'Заявки';                // Название листа в таблице для сохранения заявок
const MAX_API_URL = 'https://platform-api.max.ru/messages';

/**
 * Автонастройка таблицы:
 * 1) Создаёт/переименовывает лист «Прайс», очищает его и заполняет A1:C8 базовыми ценами.
 * 2) Создаёт лист «Заявки» с шапкой в A1:E1, если его ещё нет.
 * Запустите один раз вручную в редакторе Apps Script (кнопка «Выполнить»).
 */
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. Лист «Прайс»
  let priceSheet = ss.getSheetByName(PRICE_SHEET_NAME);
  if (!priceSheet) {
    const firstSheet = ss.getSheets()[0];
    if (firstSheet && firstSheet.getName() !== LEADS_SHEET_NAME) {
      firstSheet.setName(PRICE_SHEET_NAME);
      priceSheet = firstSheet;
    } else {
      priceSheet = ss.insertSheet(PRICE_SHEET_NAME);
    }
  }

  priceSheet.clear();

  const priceRows = [
    ['base_rate', 'Базовая ставка за п.м.', 45000],
    ['shape_straight', 'Прямая', 1.0],
    ['shape_corner', 'Угловая', 1.1],
    ['shape_u', 'П-образная', 1.2],
    ['shape_island', 'С островом', 1.3],
    ['material_ldsp', 'ЛДСП / пластик', 1.0],
    ['material_mdf_film', 'МДФ в плёнке', 1.15],
    ['material_enamel', 'Эмаль / шпон', 1.35]
  ];

  priceSheet.getRange('A1:C8').setValues(priceRows);
  priceSheet.autoResizeColumns(1, 3);

  // 2. Лист «Заявки»
  let leadsSheet = ss.getSheetByName(LEADS_SHEET_NAME);
  if (!leadsSheet) {
    leadsSheet = ss.insertSheet(LEADS_SHEET_NAME);
  }

  if (leadsSheet.getLastRow() === 0) {
    const headerRange = leadsSheet.getRange('A1:E1');
    headerRange.setValues([['Дата', 'Телефон', 'Параметры', 'Сумма', 'Студия']]);
    headerRange.setFontWeight('bold');
  }

  leadsSheet.autoResizeColumns(1, 5);
}

/**
 * Точка входа для POST-запросов с сайта (fetch с mode: 'no-cors').
 */
function doPost(e) {
  try {
    const data = parseRequestPayload_(e);

    const dateStr = Utilities.formatDate(
      new Date(),
      Session.getScriptTimeZone() || 'Europe/Moscow',
      'dd.MM.yyyy HH:mm:ss'
    );

    const phone = String(data.phone || 'Не указан').trim();
    const studio = String(data.studio || 'Не указана').trim();
    const totalPrice = String(data.price || data.priceRange || 'Не рассчитана').trim();
    const paramsText = buildParamsText_(data);

    appendLeadToSheet_([dateStr, phone, paramsText, totalPrice, studio]);

    const messageText = formatMaxNotification_({
      date: dateStr,
      studio: studio,
      phone: phone,
      params: paramsText,
      price: totalPrice,
      channel: data.channel || 'Max'
    });

    sendMaxMessage_(messageText);

    return jsonResponse_({ ok: true });
  } catch (err) {
    console.error('doPost error:', err);
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

/**
 * Разбирает тело POST-запроса (JSON из text/plain или application/json).
 */
function parseRequestPayload_(e) {
  if (e && e.postData && e.postData.contents) {
    return JSON.parse(e.postData.contents);
  }
  if (e && e.parameter) {
    return e.parameter;
  }
  return {};
}

/**
 * Собирает читаемую строку параметров кухни.
 */
function buildParamsText_(data) {
  if (data.params && typeof data.params === 'string') {
    return data.params.trim();
  }
  const parts = [];
  if (data.shape) parts.push('Планировка: ' + data.shape);
  if (data.length) parts.push('Длина: ' + data.length + ' м');
  if (data.material) parts.push('Фасады: ' + data.material);
  if (data.gift) parts.push('Подарок: ' + data.gift);
  if (data.channel) parts.push('Мессенджер: ' + data.channel);
  return parts.join(' | ') || 'Параметры не переданы';
}

/**
 * Записывает заявку в конец листа «Заявки» (создаёт лист и шапку, если их ещё нет).
 */
function appendLeadToSheet_(rowValues) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(LEADS_SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(LEADS_SHEET_NAME);
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['Дата', 'Телефон', 'Параметры', 'Сумма', 'Студия']);
  }

  sheet.appendRow(rowValues);
}

/**
 * Форматирует сообщение для менеджера в Max.
 */
function formatMaxNotification_(lead) {
  return [
    'Новая заявка на расчёт кухни',
    '',
    'Студия: ' + lead.studio,
    'Телефон: ' + lead.phone,
    'Сумма: ' + lead.price,
    'Мессенджер: ' + lead.channel,
    'Параметры: ' + lead.params,
    'Дата: ' + lead.date
  ].join('\n');
}

/**
 * Отправляет сообщение через официальный Bot API мессенджера Max.
 */
function sendMaxMessage_(text) {
  if (
    !MAX_BOT_TOKEN ||
    !MAX_CHAT_ID ||
    MAX_BOT_TOKEN.indexOf('ВСТАВЬТЕ_') === 0 ||
    MAX_CHAT_ID.indexOf('ВСТАВЬТЕ_') === 0
  ) {
    console.warn('MAX_BOT_TOKEN или MAX_CHAT_ID не заполнены — отправка в Max пропущена.');
    return;
  }

  const url = MAX_API_URL + '?chat_id=' + encodeURIComponent(MAX_CHAT_ID);
  const response = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    headers: {
      Authorization: MAX_BOT_TOKEN
    },
    payload: JSON.stringify({ text: text }),
    muteHttpExceptions: true
  });

  const code = response.getResponseCode();
  if (code < 200 || code >= 300) {
    console.error('MAX API error ' + code + ': ' + response.getContentText());
  }
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Тестовая функция: запустите её в редакторе Apps Script,
 * чтобы проверить запись на лист «Заявки» и отправку в Max.
 */
function testSendLead() {
  doPost({
    postData: {
      contents: JSON.stringify({
        phone: '+7 (999) 123-45-67',
        shape: 'Угловая',
        length: '4.5',
        material: 'Эмаль / шпон',
        gift: 'Мойка в подарок',
        channel: 'Max',
        price: 'от 301 000 ₽ до 361 000 ₽',
        studio: 'Тестовая студия'
      })
    }
  });
}
