/* Offline comparison CSV. Only plain identifiers and decimal numbers can reach the UI or an export. */
(function () {
  'use strict';
  const header = 'subject,end_s,activity,ecg_bpm,v1_bpm,q1,v2_bpm,q2';
  const names = header.split(',');
  const maxBytes = 16 * 1024 * 1024, maxRows = 100000;
  const limits = [
    [0, Number.MAX_SAFE_INTEGER, true], [0, 8, true],
    [1, 300], [1, 300], [0, 100, true], [1, 300], [0, 100, true]
  ];

  function errors(lang) {
    const zh = /^zh/i.test(lang);
    return (line, en, cn) => {
      const prefix = !line ? '' : zh ? '第 ' + line + ' 行 · ' : 'Line ' + line + ' · ';
      throw new Error(prefix + (zh ? cn : en));
    };
  }

  // The schema allows no embedded commas, quotes or newlines, even in quoted cells.
  function fields(line, n, fail) {
    if (line.length > 512) fail(n, 'Limit each line to 512 characters.', '每行最多 512 个字符。');
    const values = line.split(',');
    if (values.length !== 8) fail(n, 'Expected 8 comma-separated fields.', '需要用英文逗号分隔的 8 列。');
    return values.map(raw => {
      let value = raw.trim();
      if (value.startsWith('"') && value.endsWith('"') && value.length >= 2)
        value = value.slice(1, -1);
      if (value.includes('"')) fail(n, 'Check the quotation marks.', '请检查双引号是否配对。');
      return value;
    });
  }

  function checkId(id, n, fail) {
    if (typeof id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/.test(id) ||
        Object.prototype.hasOwnProperty.call(Object.prototype, id) || id === 'prototype')
      fail(n, 'Use an anonymous subject ID of 1–32 letters, digits, _ or -. Start with a letter or digit.',
        '请使用 1–32 位匿名编号，以英文字母或数字开头，仅含英文字母、数字、下划线或短横线。');
  }

  function checkRow(row, previous, n, count, fail) {
    if (count > maxRows) fail(0, 'Limit the file to 100,000 records.', '数据最多可有 100,000 条。');
    if (!Array.isArray(row) || row.length !== 7) fail(n, 'Expected 7 values per subject row.', '每行编号后需有 7 个值。');
    for (let i = 0; i < limits.length; i++) {
      const value = row[i], [min, max, whole] = limits[i];
      if (!Number.isFinite(value) || value < min || value > max || (whole && !Number.isSafeInteger(value))) {
        const column = names[i + 1];
        const bounds = i === 0 ? 'a nonnegative integer' : (whole ? 'an integer' : 'a number') + ' from ' + min + ' to ' + max;
        const range = i === 0 ? '非负整数' : min + ' 到 ' + max + ' 之间的' + (whole ? '整数' : '数值');
        fail(n, column + ' must be ' + bounds + '.', column + ' 必须是' + range + '。');
      }
    }
    if (previous && row[0] !== previous[0] + 2)
      fail(n, 'For this subject, end_s must increase by 2 seconds. Expected ' + (previous[0] + 2) + '.',
        '同一受试者的 end_s 需每次递增 2 秒，此行为 ' + (previous[0] + 2) + ' 秒时才连续。');
  }

  function parse(text, lang = 'en') {
    const fail = errors(lang);
    if (typeof text !== 'string') fail(0, 'Read a UTF-8 CSV file.', '请读取 UTF-8 编码的 CSV 文件。');
    if (text.length > maxBytes || new TextEncoder().encode(text).length > maxBytes)
      fail(0, 'Limit the file to 16 MiB.', '文件大小上限为 16 MiB。');
    const byId = new Map();
    let line = 0, count = 0, hasHeader = false;
    for (const match of text.matchAll(/[^\r\n]*(?:\r\n|\r|\n|$)/g)) {
      line++;
      const raw = match[0].trim();
      if (!raw) continue;
      if (!hasHeader) {
        const label=raw.replace(/["\s]/g,'').toLowerCase();
        if(label.startsWith('source,scope,activity,participants,'))
          fail(0,'This is a report. Choose a file with input windows or download the example below.',
            '这是评测报告。请选择窗口明细，或使用下方的输入示例。');
        if(/^(date,metric,value|日期,指标,值|cycle(starttime)?[,;]|day[,;]|workoutstarttime[,;]|activitytype[,;]|活动类型[,;])/.test(label))
          fail(0,'This wearable file belongs in Personal → Import. A comparison also needs aligned ECG, V1 and V2 readings and scores.',
            '这是个人穿戴记录，请在「个人版 → 导入设备数据」打开。算法评测还需要同步心电参考和两版估值、评分。');
      }
      const cells = fields(raw, line, fail);
      if (!hasHeader) {
        if (cells.join(',') !== header)
          fail(line, 'Expected the header ' + header, '请使用以下表头 ' + header);
        hasHeader = true;
        continue;
      }
      const id = cells[0];
      checkId(id, line, fail);
      if (!byId.has(id)) byId.set(id, { id, rows: [] });
      const rows = byId.get(id).rows;
      const row = cells.slice(1).map(value => /^\d+(?:\.\d+)?$/.test(value) ? Number(value) : NaN);
      checkRow(row, rows[rows.length - 1], line, count + 1, fail);
      rows.push(row);
      count++;
    }
    if (!count) fail(0, 'Include the header and at least one record.', '请提供表头和至少一条数据。');
    return { subjects: Array.from(byId.values()) };
  }

  function encode(subjects, lang = 'en') {
    const fail = errors(lang), lines = [header], seen = new Set();
    if (!Array.isArray(subjects) || !subjects.length)
      fail(0, 'Include at least one subject.', '请至少提供一名受试者。');
    for (const subject of subjects) {
      const { id, rows } = subject || {};
      checkId(id, lines.length + 1, fail);
      if (seen.has(id)) fail(0, 'Use distinct subject IDs.', '受试者编号不能重复。');
      seen.add(id);
      if (!Array.isArray(rows) || !rows.length)
        fail(0, 'Include records for every subject.', '每名受试者需至少有一条数据。');
      for (let i = 0; i < rows.length; i++) {
        checkRow(rows[i], rows[i - 1], lines.length + 1, lines.length, fail);
        lines.push(id + ',' + rows[i].join(','));
      }
    }
    return lines.join('\r\n') + '\r\n';
  }

  window.PulseImport = Object.freeze({ parse, encode, header, maxBytes, maxRows });
})();
