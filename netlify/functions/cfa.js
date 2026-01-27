// netlify/functions/cfa.js

const fs = require('fs');
const path = require('path');

let inData = null;   // база ЦФА в обращении
let outData = null;  // база ЦФА не в обращении

// Простейший парсер CSV
function parseCsv(text, delimiter = ';') {
  const lines = text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line.length > 0);

  if (lines.length < 2) return [];

  const headers = lines[0].split(delimiter).map(h => h.trim());

  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(delimiter);

    // пропускаем полностью пустые строки
    if (parts.every(x => (x || '').trim() === '')) continue;

    const obj = {};
    headers.forEach((h, idx) => {
      let val = parts[idx] !== undefined ? parts[idx] : '';
      val = val.trim();
      // уберём кавычки по краям, если есть
      if (val.startsWith('"') && val.endsWith('"')) {
        val = val.slice(1, -1);
      }
      obj[h] = val;
    });
    rows.push(obj);
  }
  return rows;
}

// Загружаем CSV в память (один раз на "холодный старт" функции)
function loadData() {
  if (inData && outData) return;

  const dataDir = path.join(process.cwd(), 'data');

  const inPath = path.join(dataDir, 'base_v_obraschenii.csv');
  const outPath = path.join(dataDir, 'base_ne_v_obraschenii.csv');

  const inText = fs.readFileSync(inPath, 'utf8');
  const outText = fs.readFileSync(outPath, 'utf8');

  // ВАЖНО: если у вас разделитель запятая, замените ';' на ','
  inData = parseCsv(inText, ';');
  outData = parseCsv(outText, ';');
}

exports.handler = async function (event) {
  try {
    loadData();

    let body = {};
    if (event.httpMethod === 'POST' && event.body) {
      try {
        body = JSON.parse(event.body);
      } catch {
        body = {};
      }
    }

    const query = body.query || '';

    const response = {
      ok: true,
      query,
      in_count: inData.length,
      out_count: outData.length,
      sample_in: inData.slice(0, 5),
      sample_out: outData.slice(0, 5),
    };

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(response, null, 2),
    };
  } catch (err) {
    console.error('Ошибка в функции cfa:', err);
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ ok: false, error: String(err) }, null, 2),
    };
  }
};
