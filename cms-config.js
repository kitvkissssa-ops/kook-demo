/**
 * Конфигурация CMS (Google Таблица) и приёма заявок (Google Apps Script -> Max).
 * Подключается в index.html перед script.js.
 */
window.CMS_CONFIG = {
  // ID Google Таблицы из адресной строки:
  // https://docs.google.com/spreadsheets/d/ВОТ_ЭТОТ_ID/edit
  SHEET_ID: '1Ypfs3HLhd2HAywOx9Cp27YSlIMswNQukucnT5C1QBwg',

  // Точное название листа с ценами в Google Таблице
  SHEET_NAME: 'Прайс',

  // URL развёрнутого веб-приложения Google Apps Script (заканчивается на /exec)
  WEBHOOK_URL: 'https://script.google.com/macros/s/AKfycbwt8J-vCIG8xYhvkUjQUrxA9KXRfQ3w6TdGL3SBOHZ34mg6HdY4NpLtHUYCtsFYT6QM/exec',

  // Резервные цены и названия (используются до загрузки таблицы или при ошибке сети).
  // Значения < 10 для планировок и фасадов работают как коэффициент (1.15 = +15%),
  // значения >= 100 — как фиксированная доплата в рублях (+25 000 ₽).
  FALLBACK_PRICES: {
    base_rate: {
      label: 'Базовая ставка за п.м.',
      price: 45000
    },
    shape_straight: {
      label: 'Прямая',
      price: 1.0
    },
    shape_corner: {
      label: 'Угловая',
      price: 1.1
    },
    shape_u: {
      label: 'П-образная',
      price: 1.2
    },
    shape_island: {
      label: 'С островом',
      price: 1.3
    },
    material_ldsp: {
      label: 'ЛДСП / пластик',
      price: 1.0
    },
    material_mdf_film: {
      label: 'МДФ в плёнке',
      price: 1.15
    },
    material_enamel: {
      label: 'Эмаль / шпон',
      price: 1.35
    },
    range_spread: {
      label: 'Верхняя граница вилки',
      price: 1.2
    }
  }
};
