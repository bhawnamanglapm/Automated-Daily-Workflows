/**
 * GreenLeaf - Feedback classifier (Founder OS #63)
 * Runs inside this Google Sheet. Every few minutes it finds rows that have Feedback
 * but no Category, asks Claude to classify them, and writes the tags back.
 *
 * SETUP (once):
 * 1. Extensions > Apps Script, paste this file over Code.gs, Save.
 * 2. Project Settings (gear) > Script properties > Add property:
 *      ANTHROPIC_API_KEY = your key from console.anthropic.com
 * 3. Back in the editor, choose "classifyNewFeedback" and click Run. Approve Google's permission popup.
 * 4. Choose "turnOnAutoRun" and click Run once. It will now run every 15 minutes.
 * The sheet also gets a "Feedback classifier" menu with the same actions.
 */

const CONFIG = {
  SPREADSHEET_ID: '1hXWs6_e-4cTZe7gkUQP-V8-Z8hJhwv6iGIRv1ylEWyk', // leave '' when the script is opened from the sheet itself
  SHEET_NAME: "Feedback",
  MODEL: "claude-sonnet-5-5",
  CLIENT: "GreenLeaf",
  PRODUCT: "a D2C skincare brand selling online in India (website, WhatsApp, Instagram, marketplaces)",
  CATEGORIES: ["Bug", "Product reaction", "Delivery", "Feature request", "UX issue", "Pricing", "Question", "Praise", "Other"],
  PRODUCT_AREAS: ["Cleansers", "Moisturisers", "Serums", "Sunscreen", "Website & app", "Checkout & payments", "Orders & delivery", "Returns & refunds", "Packaging", "Subscriptions", "Customer support", "Other"],
  ALWAYS_HIGH: ["any skin reaction or allergy", "money debited without an order", "damaged or leaking deliveries", "wrong orders", "suspected counterfeit products"],
  MAX_ROWS_PER_RUN: 25,   // keeps each run well under Apps Script's 6-minute limit
  RUN_EVERY_MINUTES: 15
};

const OUTPUT_COLUMNS = ['Category', 'Product area', 'Sentiment', 'Urgency', 'Summary', 'Feature request'];

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Feedback classifier')
    .addItem('Classify new feedback now', 'classifyNewFeedback')
    .addItem('Turn on auto-run', 'turnOnAutoRun')
    .addItem('Turn off auto-run', 'turnOffAutoRun')
    .addToUi();
}

function classifyNewFeedback() {
  const key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  if (!key) throw new Error('Add ANTHROPIC_API_KEY under Project Settings > Script properties first.');

  const book = CONFIG.SPREADSHEET_ID ? SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  const sheet = book.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) throw new Error('No tab named "' + CONFIG.SHEET_NAME + '" in this spreadsheet.');
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return;

  const header = data[0].map(String);
  const col = name => header.indexOf(name);
  ['Feedback', 'Category'].concat(OUTPUT_COLUMNS).forEach(name => {
    if (col(name) === -1) throw new Error('Missing column header: ' + name);
  });

  let done = 0, failed = 0;
  for (let r = 1; r < data.length && done < CONFIG.MAX_ROWS_PER_RUN; r++) {
    const feedback = String(data[r][col('Feedback')] || '').trim();
    const category = String(data[r][col('Category')] || '').trim();
    if (!feedback || category) continue;

    const source = col('Source') > -1 ? String(data[r][col('Source')] || '') : '';
    const result = classifyOne_(feedback, source, key);
    if (!result) { failed++; continue; }

    const values = {
      'Category': pick_(result.category, CONFIG.CATEGORIES, 'Other'),
      'Product area': pick_(result.product_area, CONFIG.PRODUCT_AREAS, 'Other'),
      'Sentiment': pick_(result.sentiment, ['Positive', 'Neutral', 'Negative'], 'Neutral'),
      'Urgency': pick_(result.urgency, ['High', 'Medium', 'Low'], 'Medium'),
      'Summary': String(result.summary || '').slice(0, 200),
      'Feature request': pick_(result.feature_request, ['Yes', 'No'], 'No')
    };
    OUTPUT_COLUMNS.forEach(name => sheet.getRange(r + 1, col(name) + 1).setValue(values[name]));
    done++;
    Utilities.sleep(300);
  }
  console.log('Classified ' + done + ' row(s), ' + failed + ' failed (will retry next run).');
}

function classifyOne_(feedback, source, key) {
  const system = buildPrompt_();
  const payload = {
    model: CONFIG.MODEL,
    max_tokens: 300,
    system: system,
    messages: [{ role: 'user', content: 'Source: ' + (source || 'unknown') + '\nFeedback: ' + feedback }]
  };
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method: 'post',
      contentType: 'application/json',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
    const code = res.getResponseCode();
    if (code === 200) {
      const body = JSON.parse(res.getContentText());
      const text = (body.content && body.content[0] && body.content[0].text) || '';
      return parseJson_(text);
    }
    if (code === 429 || code >= 500) { Utilities.sleep(2000 * attempt); continue; }
    console.error('Claude API error ' + code + ': ' + res.getContentText().slice(0, 300));
    return null;
  }
  return null;
}

function buildPrompt_() {
  const ctx = CONFIG.PRODUCT ? ' The product is ' + CONFIG.PRODUCT + '.' : '';
  const always = CONFIG.ALWAYS_HIGH.length
    ? ' For ' + CONFIG.CLIENT + ', ALWAYS mark High: ' + CONFIG.ALWAYS_HIGH.join(', ') + '.'
    : '';
  return [
    'You classify customer feedback for ' + CONFIG.CLIENT + "'s product team." + ctx,
    'Return ONLY a JSON object, no other text, with these keys:',
    '- category: one of ' + CONFIG.CATEGORIES.join(', '),
    '- product_area: one of ' + CONFIG.PRODUCT_AREAS.join(', '),
    '- sentiment: one of Positive, Neutral, Negative',
    '- urgency: one of High, Medium, Low. High = blocks money movement, onboarding or many users, or signals churn.' + always +
      ' Medium = real pain with a workaround. Low = nice-to-have, praise or simple questions.',
    '- summary: what the customer needs, max 12 words, no customer names',
    '- feature_request: Yes if the customer asks for something the product does not do, otherwise No',
    'If the feedback is empty or not about the product, use category Other and urgency Low.'
  ].join('\n');
}

function parseJson_(text) {
  const start = text.indexOf('{'), end = text.lastIndexOf('}');
  if (start === -1 || end === -1) return null;
  try { return JSON.parse(text.slice(start, end + 1)); } catch (e) { return null; }
}

function pick_(value, allowed, fallback) {
  const v = String(value || '').trim().toLowerCase();
  const hit = allowed.find(a => a.toLowerCase() === v);
  return hit || fallback;
}

function turnOnAutoRun() {
  turnOffAutoRun();
  ScriptApp.newTrigger('classifyNewFeedback').timeBased().everyMinutes(CONFIG.RUN_EVERY_MINUTES).create();
  console.log('Auto-run is on: every ' + CONFIG.RUN_EVERY_MINUTES + ' minutes.');
}

function turnOffAutoRun() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'classifyNewFeedback')
    .forEach(t => ScriptApp.deleteTrigger(t));
}
