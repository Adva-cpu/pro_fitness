function getPassBadgeHtml(sessionsLeft) {
  const n = Number(sessionsLeft || 0);
  if (n <= 0) return `<span class="pass-pill zero">Абонемент: 0 зан.</span>`;
  if (n === 1) return `<span class="pass-pill low">Абонемент: 1 зан.</span>`;
  return `<span class="pass-pill ok">Абонемент: ${n} зан.</span>`;
}

async function adjustClientSessions(clientTgId, delta, reopenModalType = null, slotTime = null) {
  try {
    await api('adjust_client_sessions', {
      client_tg_id: clientTgId,
      delta,
      notify_client: delta > 0
    });
    await refreshTrainerScreen();
    if (reopenModalType === 'anketa') {
      await openEditAnketaModal(clientTgId);
    } else if (reopenModalType === 'workout' && slotTime) {
      await openWorkoutModal(slotTime);
    }
  } catch (err) {
    alert('Ошибка изменения баланса: ' + err.message);
  }
}

async function refreshTrainerScreen() {
  const dates = getDatesWindow();
  const res = await api('get_trainer_data', {
    date: selectedDate,
    start_date: dates[0].iso,
    end_date: dates[dates.length - 1].iso
  });

  dayBookings = res.dayBookings || [];
  allClients = res.clients || [];

  renderDatesHtml('trainer-dates', dates, res.rangeBookings || [], refreshTrainerScreen);
  renderTrainerDay();
  renderClients();
}

function switchTrainerTab(tab) {
  document.getElementById('tab-schedule').classList.toggle('active', tab === 'schedule');
  document.getElementById('tab-all-bookings').classList.toggle('active', tab === 'all-bookings');
  document.getElementById('tab-groups').classList.toggle('active', tab === 'groups');
  document.getElementById('tab-report').classList.toggle('active', tab === 'report');
  document.getElementById('tab-clients').classList.toggle('active', tab === 'clients');
  document.getElementById('tab-settings').classList.toggle('active', tab === 'settings');

  document.getElementById('trainer-schedule-tab').classList.toggle('hidden', tab !== 'schedule');
  document.getElementById('trainer-all-bookings-tab').classList.toggle('hidden', tab !== 'all-bookings');
  document.getElementById('trainer-groups-tab').classList.toggle('hidden', tab !== 'groups');
  document.getElementById('trainer-report-tab').classList.toggle('hidden', tab !== 'report');
  document.getElementById('trainer-clients-tab').classList.toggle('hidden', tab !== 'clients');
  document.getElementById('trainer-settings-tab').classList.toggle('hidden', tab !== 'settings');

  if (tab === 'clients') refreshTrainerScreen();
  if (tab === 'all-bookings') loadAllUpcomingBookings();
  if (tab === 'groups') loadTrainerGroupsTab();
  if (tab === 'report') loadTrainerReport();
  if (tab === 'settings') fillTrainerSettingsForm();
}

function getTrainerInviteUrl() {
  return `https://t.me/${CONFIG.BOT_USERNAME}?startapp=tr_${activeTrainer.tg_id}`;
}

function fillTrainerSettingsForm() {
  if (!activeTrainer) return;
  const cfg = getTrainerConfig();
  document.getElementById('trainer-invite-link').textContent = getTrainerInviteUrl();
  document.getElementById('set-trainer-name').value = activeTrainer.name || '';
  document.getElementById('set-work-start').value = cfg.work_start;
  document.getElementById('set-work-end').value = cfg.work_end;
  document.getElementById('set-step-min').value = String(cfg.step_min);
  document.getElementById('set-workout-duration').value = String(cfg.workout_duration);
  document.getElementById('set-min-hours').value = String(cfg.min_booking_hours);
  document.getElementById('set-min-cancel-hours').value = String(cfg.min_cancel_hours);
  document.getElementById('set-allow-split').value = String(cfg.allow_split);
  document.getElementById('set-allow-same-day').value = String(cfg.allow_same_day);
  document.getElementById('set-payment-info').value = activeTrainer.payment_info || '';
}

async function copyTrainerInviteLink() {
  const url = getTrainerInviteUrl();
  try {
    await navigator.clipboard.writeText(url);
    alert('Ссылка скопирована!');
  } catch {
    alert(url);
  }
}

async function saveTrainerSettings() {
  const name = document.getElementById('set-trainer-name').value.trim();
  if (!name) return alert('Введите имя');

  try {
    const res = await api('update_trainer_settings', {
      name,
      work_start: document.getElementById('set-work-start').value || '08:00',
      work_end: document.getElementById('set-work-end').value || '22:00',
      step_min: Number(document.getElementById('set-step-min').value) || 30,
      workout_duration: Number(document.getElementById('set-workout-duration').value) || 60,
      min_booking_hours: Math.max(0, Number(document.getElementById('set-min-hours').value) || 0),
      min_cancel_hours: Math.max(0, Number(document.getElementById('set-min-cancel-hours').value) || 0),
      allow_split: document.getElementById('set-allow-split').value === 'true',
      allow_same_day: document.getElementById('set-allow-same-day').value === 'true',
      payment_info: document.getElementById('set-payment-info').value.trim(),
      tz_offset_min: -new Date().getTimezoneOffset()
    });

    activeTrainer = res.trainer;
    document.getElementById('trainer-header-badge').textContent = res.trainer.name;
    alert('Настройки сохранены');
    await refreshTrainerScreen();
  } catch (err) {
    alert('Ошибка сохранения настроек: ' + err.message);
  }
}

async function loadAllUpcomingBookings() {
  const today = formatDateLocal(new Date());
  const container = document.getElementById('all-bookings-list');
  try {
    const res = await api('get_all_upcoming', { today });
    const data = res.bookings || [];
    if (!data.length) {
      container.innerHTML = `<div style="color:var(--muted); font-size:14px; text-align:center; padding:24px 0;">Предстоящих записей пока нет</div>`;
      return;
    }

    const clientMap = new Map(allClients.map(c => [Number(c.tg_id), c]));
    const byDate = {};
    data.forEach(b => {
      if (!byDate[b.date]) byDate[b.date] = [];
      byDate[b.date].push(b);
    });

    const daysRu = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

    container.innerHTML = Object.keys(byDate).map(dateIso => {
      const [y, m, d] = dateIso.split('-').map(Number);
      const dow = daysRu[new Date(y, m - 1, d).getDay()];
      const list = byDate[dateIso];

      const byTime = {};
      list.forEach(item => {
        if (!byTime[item.start_time]) byTime[item.start_time] = [];
        byTime[item.start_time].push(item);
      });

      const itemsHtml = Object.keys(byTime).map(time => {
        const group = byTime[time];
        const names = group.map(x => escapeHtml(clientMap.get(Number(x.client_tg_id))?.name || 'Клиент')).join(' + ');
        const isSplit = group.some(x => x.is_split);
        const subText = isSplit ? `Сплит (${group.length}/2)` : 'Персональная';

        return `
          <div class="trainer-slot workout" style="${isSplit ? 'border-left-color: var(--green);' : ''}" onclick="openBookingFromList('${dateIso}', '${time}')">
            <div class="slot-time">${time}</div>
            <div class="slot-info">
              <div class="slot-title">${names}</div>
              <div class="slot-sub">${subText}</div>
            </div>
            <span style="color:var(--muted);">›</span>
          </div>
        `;
      }).join('');

      return `
        <div class="section-title">${formatDateRu(dateIso)} (${dow})</div>
        ${itemsHtml}
      `;
    }).join('');
  } catch (err) {
    container.innerHTML = `<div style="color:var(--red); font-size:13px;">Ошибка загрузки: ${escapeHtml(err.message)}</div>`;
  }
}

async function openBookingFromList(dateIso, time) {
  selectedDate = dateIso;
  switchTrainerTab('schedule');
  await refreshTrainerScreen();
  openWorkoutModal(time);
}

function renderTrainerDay() {
  const cfg = getTrainerConfig();
  const clientMap = new Map(allClients.map(c => [Number(c.tg_id), c]));
  const allSlots = generateAllSlots();
  const container = document.getElementById('trainer-slots-list');

  container.innerHTML = allSlots.map(time => {
    const exactBookings = dayBookings.filter(b => b.start_time === time);

    if (exactBookings.length > 0) {
      const first = exactBookings[0];
      const endTime = minToTime(timeToMin(first.start_time) + first.duration);

      if (first.type === 'workout') {
        const names = exactBookings.map(b => {
          const c = clientMap.get(Number(b.client_tg_id));
          const left = c ? ` (${Number(c.sessions_left || 0)} зан.)` : '';
          return escapeHtml((c?.name || 'Клиент') + left);
        }).join(' + ');
        const isSplit = exactBookings.some(b => b.is_split);
        const subLabel = isSplit ? `Сплит (${exactBookings.length}/2)` : 'Персональная';
        const hasNote = exactBookings.some(b => b.notes && b.notes.trim().length > 0);

        return `
          <div class="trainer-slot workout" style="${isSplit ? 'border-left-color: var(--green);' : ''}" onclick="openWorkoutModal('${time}')">
            <div class="slot-time">${time}</div>
            <div class="slot-info">
              <div class="slot-title">${names}</div>
              <div class="slot-sub">${time} – ${endTime} • ${subLabel}</div>
              ${hasNote ? `<div class="note-indicator">Есть заметка о тренировке</div>` : ''}
            </div>
            <span style="color:var(--muted);">›</span>
          </div>`;
      }

      return `
        <div class="trainer-slot personal" onclick="openPersonalModal('${first.id}')">
          <div class="slot-time">${time}</div>
          <div class="slot-info">
            <div class="slot-title">Личное время</div>
            <div class="slot-sub">${time} – ${endTime} ${first.notes ? '• ' + escapeHtml(first.notes) : ''}</div>
          </div>
          <span style="color:var(--amber);">✕</span>
        </div>`;
    }

    const occupiedInside = dayBookings.some(b => {
      const s = timeToMin(b.start_time);
      const cur = timeToMin(time);
      return cur > s && cur < (s + b.duration);
    });
    if (occupiedInside) return '';

    const blockedForHour = isSlotOverlapping(time, cfg.workout_duration, dayBookings);
    return `
      <div class="trainer-slot ${blockedForHour ? 'blocked-overlap' : ''}" onclick="openFreeSlotModal('${time}', ${blockedForHour})">
        <div class="slot-time">${time}</div>
        <div class="slot-info">
          <div class="slot-title" style="color:var(--muted); font-weight:500;">
            ${blockedForHour ? 'Автоблок для клиентов' : 'Свободно'}
          </div>
        </div>
        <span style="font-size:12px; color:var(--muted);">+ Открыть</span>
      </div>`;
  }).join('');
}

function renderClientAnketaHtml(u) {
  if (!u) return '';
  const rows = [
    { label: 'Цели', val: u.goals },
    { label: 'Особенности здоровья', val: u.contraindications, warn: true },
    { label: 'Травмы', val: u.injuries, warn: true },
    { label: 'Опыт', val: u.experience }
  ].filter(r => r.val && r.val.trim().length > 0);

  if (!rows.length) return '';

  return `
    <div style="background: var(--bg); border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; margin-bottom: 12px; font-size: 12px; line-height: 1.45;">
      ${rows.map(r => `
        <div style="margin-bottom: 4px;">
          <span style="color: ${r.warn ? 'var(--amber)' : 'var(--muted)'}; font-weight: 600;">${r.label}:</span>
          <span>${escapeHtml(r.val)}</span>
        </div>
      `).join('')}
    </div>
  `;
}

function renderPassControlsHtml(clientObj, reopenType, slotTime = null) {
  if (!clientObj) return '';
  const n = Number(clientObj.sessions_left || 0);
  const slotArg = slotTime ? `'${slotTime}'` : 'null';

  return `
    <div style="background: var(--bg); border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; margin-bottom: 12px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <span style="font-size:12px; color:var(--muted); font-weight:600;">Абонемент клиента</span>
        <span style="font-size:13px; font-weight:700; color:${n <= 1 ? 'var(--amber)' : 'var(--green)'};">Осталось: ${n} зан.</span>
      </div>
      <div style="display:grid; grid-template-columns: repeat(5, 1fr); gap:6px;">
        <button type="button" class="btn btn-sm btn-danger" onclick="adjustClientSessions(${clientObj.tg_id}, -1, '${reopenType}', ${slotArg})">-1</button>
        <button type="button" class="btn btn-sm btn-secondary" onclick="adjustClientSessions(${clientObj.tg_id}, 1, '${reopenType}', ${slotArg})">+1</button>
        <button type="button" class="btn btn-sm btn-secondary" onclick="adjustClientSessions(${clientObj.tg_id}, 4, '${reopenType}', ${slotArg})">+4</button>
        <button type="button" class="btn btn-sm btn-success" onclick="adjustClientSessions(${clientObj.tg_id}, 8, '${reopenType}', ${slotArg})">+8</button>
        <button type="button" class="btn btn-sm btn-primary" onclick="adjustClientSessions(${clientObj.tg_id}, 12, '${reopenType}', ${slotArg})">+12</button>
      </div>
    </div>
  `;
}

async function loadClientHistoryHtml(clientTgId, excludeBookingId = null) {
  try {
    const res = await api('get_client_history', { client_tg_id: clientTgId });
    const items = (res.history || []).filter(x => String(x.id) !== String(excludeBookingId)).slice(0, 5);
    if (!items.length) {
      return `<div style="font-size:12px; color:var(--muted); margin-bottom:10px;">Прошлых заметок по тренировкам пока нет</div>`;
    }

    return `
      <div style="background: var(--bg); border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; margin-bottom: 12px;">
        <div style="font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.4px; margin-bottom: 6px;">
          История тренировок (${items.length})
        </div>
        ${items.map(h => `
          <div style="font-size: 12px; padding: 5px 0; border-top: 1px solid rgba(255,255,255,0.05);">
            <span style="color: var(--accent); font-weight: 600;">${formatDateRu(h.date)}</span>:
            <span>${escapeHtml(h.notes)}</span>
          </div>
        `).join('')}
      </div>
    `;
  } catch {
    return '';
  }
}

async function openWorkoutModal(slotTime) {
  const list = dayBookings.filter(x => x.start_time === slotTime && x.type === 'workout');
  if (!list.length) return;

  const clientMap = new Map(allClients.map(c => [Number(c.tg_id), c]));
  const endTime = minToTime(timeToMin(slotTime) + list[0].duration);
  const firstClient = clientMap.get(Number(list[0].client_tg_id));
  const title = list.length > 1
    ? `Сплит (${slotTime}–${endTime})`
    : `${escapeHtml(firstClient?.name || 'Клиент')} (${slotTime}–${endTime})`;

  openModal(title, `<div style="color:var(--muted); font-size:13px; padding:12px 0;">Загрузка карточки и истории...</div>`);

  const blocks = await Promise.all(list.map(async (b, idx) => {
    const clientObj = clientMap.get(Number(b.client_tg_id));
    const contactUrl = getContactLink(clientObj || { tg_id: b.client_tg_id });
    const clientName = escapeHtml(clientObj?.name || 'Клиент');
    const passHtml = renderPassControlsHtml(clientObj, 'workout', slotTime);
    const anketaHtml = renderClientAnketaHtml(clientObj);
    const historyHtml = await loadClientHistoryHtml(b.client_tg_id, b.id);

    return `
      <div style="${idx > 0 ? 'margin-top:18px; padding-top:18px; border-top:1px solid var(--border);' : ''}">
        <div style="font-weight:700; margin-bottom:8px;">
          ${clientName} ${b.is_split ? '<span style="font-size:11px; color:var(--green);">(Сплит)</span>' : ''}
        </div>
        ${passHtml}
        ${anketaHtml}
        ${historyHtml}
        <a href="${contactUrl}" target="_blank" class="btn btn-primary" style="margin-bottom:10px;">
          Написать ${clientName} в Telegram
        </a>
        <label class="field-label">Что делали на тренировке:</label>
        <textarea id="workout-notes-${b.id}" placeholder="Упражнения, рабочие веса...">${escapeHtml(b.notes || '')}</textarea>
        <div class="btn-row">
          <button class="btn btn-sm btn-success" style="flex:1;" onclick="saveWorkoutNotes('${b.id}')">Сохранить заметку</button>
          <button class="btn btn-sm btn-secondary" onclick="openTrainerRescheduleModal('${b.id}', '${b.date}', '${b.start_time}', ${b.duration}, '${clientName}')">Перенести</button>
          <button class="btn btn-sm btn-danger" onclick="deleteBookingAsTrainer('${b.id}')">Отменить</button>
        </div>
      </div>
    `;
  }));

  let addSecondHtml = '';
  const cfg = getTrainerConfig();
  if (cfg.allow_split && list.length === 1 && list[0].is_split) {
    const options = getApprovedClientsOptionsHtml([Number(list[0].client_tg_id)]);
    if (options) {
      addSecondHtml = `
        <div style="margin-top:18px; padding-top:16px; border-top:1px dashed var(--border);">
          <div style="font-size:12px; color:var(--green); font-weight:600; margin-bottom:8px;">+ Добавить второго клиента в сплит</div>
          <div style="display:flex; gap:8px;">
            <select id="split-second-select" style="flex:1;">${options}</select>
            <button class="btn btn-sm btn-success" onclick="createBookingAsTrainer('${slotTime}', true, 'split-second-select')">Добавить</button>
          </div>
        </div>
      `;
    }
  }

  document.getElementById('modal-body').innerHTML = blocks.join('') + addSecondHtml;
}

async function saveWorkoutNotes(bookingId) {
  const notes = document.getElementById(`workout-notes-${bookingId}`).value.trim();
  try {
    await api('save_workout_notes', { booking_id: bookingId, notes });
    closeModal();
    await refreshTrainerScreen();
  } catch (err) {
    alert('Ошибка сохранения: ' + err.message);
  }
}

function getApprovedClientsOptionsHtml(excludeTgIds = []) {
  const available = allClients.filter(c => c.status === 'approved' && !excludeTgIds.includes(Number(c.tg_id)));
  if (!available.length) return '';
  return available.map(c => `<option value="${c.tg_id}">${escapeHtml(c.name)} (${Number(c.sessions_left || 0)} зан.)</option>`).join('');
}

function openFreeSlotModal(time, blockedForHour) {
  const cfg = getTrainerConfig();
  const clientOptions = getApprovedClientsOptionsHtml();
  const manualBookingHtml = !blockedForHour ? `
    <div style="margin-bottom: 18px; padding-bottom: 18px; border-bottom: 1px solid var(--border);">
      <div style="font-weight: 700; font-size: 14px; margin-bottom: 8px;">Записать клиента (${cfg.workout_duration} мин)</div>
      ${clientOptions ? `
        <select id="manual-client-select" style="margin-bottom: 10px;">
          ${clientOptions}
        </select>
        <div class="btn-row">
          <button class="btn btn-sm btn-primary" style="flex:1;" onclick="createBookingAsTrainer('${time}', false)">Персональная</button>
          ${cfg.allow_split ? `<button class="btn btn-sm btn-success" style="flex:1;" onclick="createBookingAsTrainer('${time}', true)">Сплит</button>` : ''}
        </div>
      ` : `<div style="font-size:13px; color:var(--muted);">Нет одобренных клиентов для записи</div>`}
    </div>
  ` : '';

  openModal(`Слот с ${time}`, `
    ${manualBookingHtml}
    <div style="font-weight: 700; font-size: 14px; margin-bottom: 8px;">Закрыть как личное время</div>
    <input type="text" id="personal-note-input" placeholder="Например: Обед / Своя тренировка" />
    <div class="btn-row" style="margin-top:10px;">
      <button class="btn btn-amber" onclick="blockPersonalTime('${time}', ${cfg.step_min})">Закрыть ${cfg.step_min} мин</button>
      ${!blockedForHour ? `<button class="btn btn-amber" onclick="blockPersonalTime('${time}', ${cfg.workout_duration})">Закрыть ${cfg.workout_duration} мин</button>` : ''}
    </div>
  `);
}

async function createBookingAsTrainer(time, isSplit, selectId = 'manual-client-select') {
  const sel = document.getElementById(selectId);
  if (!sel || !sel.value) return alert('Выберите клиента');
  const clientTgId = Number(sel.value);

  try {
    await api('trainer_book', {
      date: selectedDate,
      start_time: time,
      is_split: isSplit,
      client_tg_id: clientTgId
    });
    closeModal();
    await refreshTrainerScreen();
  } catch (err) {
    closeModal();
    alert(err.message === 'SLOT_TAKEN' ? 'Это время уже занято.' : 'Ошибка записи: ' + err.message);
    await refreshTrainerScreen();
  }
}

async function blockPersonalTime(time, duration) {
  const notes = document.getElementById('personal-note-input').value.trim();
  try {
    await api('trainer_block', {
      blocks: [{ date: selectedDate, start_time: time, duration, notes }]
    });
    closeModal();
    await refreshTrainerScreen();
  } catch (err) {
    alert('Ошибка: ' + err.message);
  }
}

function openCloseFullDayModal() {
  openModal(`Закрыть день (${formatDateRu(selectedDate)})`, `
    <p style="color:var(--muted); font-size:13px; margin-bottom:12px;">
      Все свободные окна на эту дату будут закрыты как личное время. Уже записанные клиенты останутся в расписании.
    </p>
    <label class="field-label">Причина / комментарий (необязательно):</label>
    <input type="text" id="full-day-note-input" placeholder="Например: Выходной / Соревнования" />
    <div class="btn-row" style="margin-top:14px;">
      <button class="btn btn-amber" onclick="closeFullDay()">Подтвердить и закрыть день</button>
    </div>
  `);
}

async function closeFullDay() {
  const cfg = getTrainerConfig();
  const notes = document.getElementById('full-day-note-input').value.trim();
  const allSlots = generateAllSlots();
  const freeSlots = allSlots.filter(slotTime => !isSlotOverlapping(slotTime, cfg.step_min, dayBookings));

  if (!freeSlots.length) {
    closeModal();
    return alert('На этот день уже нет свободного времени.');
  }

  const blocks = [];
  for (const slot of freeSlots) {
    const slotMin = timeToMin(slot);
    const last = blocks[blocks.length - 1];
    if (last && last.endMin === slotMin) {
      last.endMin += cfg.step_min;
      last.duration += cfg.step_min;
    } else {
      blocks.push({
        date: selectedDate,
        start_time: slot,
        endMin: slotMin + cfg.step_min,
        duration: cfg.step_min,
        notes: notes || 'Выходной'
      });
    }
  }

  try {
    await api('trainer_block', { blocks });
    closeModal();
    await refreshTrainerScreen();
  } catch (err) {
    alert('Ошибка: ' + err.message);
  }
}

function openPersonalModal(bookingId) {
  const b = dayBookings.find(x => String(x.id) === String(bookingId));
  if (!b) return;
  openModal(`Личное время (${b.start_time})`, `
    <p style="color:var(--muted); margin-bottom:14px;">${escapeHtml(b.notes || 'Без комментария')}</p>
    <button class="btn btn-danger" onclick="deleteBookingAsTrainer('${b.id}')">Освободить время</button>
  `);
}

let deletingBookingId = null;

async function deleteBookingAsTrainer(id) {
  if (String(deletingBookingId) === String(id)) return;
  deletingBookingId = id;
  closeModal();

  try {
    await api('trainer_delete_booking', { booking_id: id });
    await refreshTrainerScreen();
    if (!document.getElementById('trainer-all-bookings-tab').classList.contains('hidden')) {
      await loadAllUpcomingBookings();
    }
  } catch (err) {
    alert('Ошибка удаления: ' + err.message);
  } finally {
    deletingBookingId = null;
  }
}

function renderClients() {
  const pending = allClients.filter(c => c.status === 'pending');
  const approved = allClients.filter(c => c.status === 'approved');

  const badge = document.getElementById('pending-badge');
  badge.textContent = pending.length;
  badge.classList.toggle('hidden', pending.length === 0);

  document.getElementById('pending-clients-list').innerHTML = pending.length
    ? pending.map(c => `
        <div class="card">
          <div style="font-weight:700;">${escapeHtml(c.name)}</div>
          <div style="font-size:12px; color:var(--muted); margin-bottom:8px;">${c.username ? '@' + escapeHtml(c.username) : 'ID: ' + c.tg_id}</div>
          ${renderClientAnketaHtml(c)}
          <div class="btn-row">
            <button class="btn btn-sm btn-success" style="flex:1;" onclick="setClientStatus(${c.tg_id}, 'approved')">Одобрить</button>
            <button class="btn btn-sm btn-danger" style="flex:1;" onclick="setClientStatus(${c.tg_id}, 'deleted')">Отклонить</button>
          </div>
        </div>`).join('')
    : `<div style="color:var(--muted); font-size:13px; margin-bottom:12px;">Новых заявок нет</div>`;

  document.getElementById('approved-clients-list').innerHTML = approved.length
    ? approved.map(c => `
        <div class="card" style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <div>
            <div style="font-weight:600;">${escapeHtml(c.name)}</div>
            <div style="font-size:12px; color:var(--muted);">${c.username ? '@' + escapeHtml(c.username) : 'Без username'}</div>
            ${getPassBadgeHtml(c.sessions_left)}
          </div>
          <div style="display:flex; gap:6px;">
            <button class="btn btn-sm btn-secondary" onclick="openEditAnketaModal(${c.tg_id})">Карточка</button>
            <a href="${getContactLink(c)}" target="_blank" class="btn btn-sm btn-secondary">Чат</a>
            <button class="btn btn-sm btn-danger" onclick="deleteClient(${c.tg_id}, '${escapeHtml(c.name)}')">✕</button>
          </div>
        </div>`).join('')
    : `<div style="color:var(--muted); font-size:13px;">Одобренных клиентов пока нет</div>`;
}

async function openEditAnketaModal(tgId) {
  const c = allClients.find(x => Number(x.tg_id) === Number(tgId));
  if (!c) return;

  openModal(`Карточка: ${escapeHtml(c.name)}`, `<div style="color:var(--muted); font-size:13px;">Загрузка...</div>`);
  const historyHtml = await loadClientHistoryHtml(c.tg_id);
  const passHtml = renderPassControlsHtml(c, 'anketa');

  document.getElementById('modal-body').innerHTML = `
    ${passHtml}
    ${historyHtml}
    <label class="field-label">Цели:</label>
    <input type="text" id="edit-goals" value="${escapeHtml(c.goals || '')}" style="margin-bottom:10px;" />

    <label class="field-label">Особенности здоровья:</label>
    <input type="text" id="edit-contra" value="${escapeHtml(c.contraindications || '')}" style="margin-bottom:10px;" />

    <label class="field-label">Травмы:</label>
    <input type="text" id="edit-injuries" value="${escapeHtml(c.injuries || '')}" style="margin-bottom:10px;" />

    <label class="field-label">Спортивный опыт:</label>
    <textarea id="edit-experience" style="min-height:75px;">${escapeHtml(c.experience || '')}</textarea>

    <div class="btn-row" style="margin-top:12px;">
      <button class="btn btn-success" onclick="saveClientAnketa(${c.tg_id})">Сохранить анкету</button>
    </div>
  `;
}

async function saveClientAnketa(tgId) {
  try {
    await api('save_client_anketa', {
      client_tg_id: tgId,
      goals: document.getElementById('edit-goals').value.trim(),
      contraindications: document.getElementById('edit-contra').value.trim(),
      injuries: document.getElementById('edit-injuries').value.trim(),
      experience: document.getElementById('edit-experience').value.trim()
    });
    closeModal();
    await refreshTrainerScreen();
  } catch (err) {
    alert('Ошибка сохранения: ' + err.message);
  }
}

async function setClientStatus(tgId, status) {
  try {
    await api('set_client_status', { client_tg_id: tgId, status });
    await refreshTrainerScreen();
  } catch (err) {
    alert('Ошибка: ' + err.message);
  }
}

async function deleteClient(tgId, name) {
  if (!confirm(`Удалить клиента ${name} и закрыть ему доступ?`)) return;
  await setClientStatus(tgId, 'deleted');
}

let trainerRescheduleTarget = null;

async function openTrainerRescheduleModal(bookingId, oldDate, oldTime, duration, clientName) {
  trainerRescheduleTarget = { bookingId, oldDate, oldTime, duration: Number(duration || 60), clientName };
  const dates = getDatesWindow();
  const initialDate = dates.some(d => d.iso === oldDate) ? oldDate : dates[0].iso;

  openModal(`Перенос: ${clientName}`, `
    <p style="color:var(--muted); font-size:13px; margin-bottom:12px;">
      Текущее время: <b>${formatDateRu(oldDate)} в ${oldTime}</b>. Выберите новую дату и свободный слот:
    </p>
    <div class="field-group">
      <label class="field-label">Новая дата</label>
      <select id="tr-resched-date" onchange="loadTrainerRescheduleSlots()">
        ${dates.map(d => `<option value="${d.iso}" ${d.iso === initialDate ? 'selected' : ''}>${formatDateRu(d.iso)} (${['Вс','Пн','Вт','Ср','Чт','Пт','Сб'][d.date.getDay()]})</option>`).join('')}
      </select>
    </div>
    <div class="field-group">
      <label class="field-label">Свободное время</label>
      <div id="tr-resched-slots" class="slots-grid"></div>
    </div>
  `);

  await loadTrainerRescheduleSlots();
}

async function loadTrainerRescheduleSlots() {
  if (!trainerRescheduleTarget) return;
  const targetDate = document.getElementById('tr-resched-date').value;
  const container = document.getElementById('tr-resched-slots');
  container.innerHTML = `<div style="grid-column:1/-1; color:var(--muted); font-size:13px;">Загрузка слотов...</div>`;

  try {
    const res = await api('get_trainer_data', {
      date: targetDate,
      start_date: targetDate,
      end_date: targetDate
    });
    const bookingsForDay = (res.dayBookings || []).filter(b => String(b.id) !== String(trainerRescheduleTarget.bookingId));
    const allSlots = generateAllSlots();
    const freeSlots = allSlots.filter(slotTime => {
      if (targetDate === trainerRescheduleTarget.oldDate && slotTime === trainerRescheduleTarget.oldTime) return false;
      return !isSlotOverlapping(slotTime, trainerRescheduleTarget.duration, bookingsForDay);
    });

    if (!freeSlots.length) {
      container.innerHTML = `<div style="grid-column:1/-1; color:var(--muted); font-size:13px;">На эту дату свободных окон нет</div>`;
      return;
    }

    container.innerHTML = freeSlots.map(time => `
      <button type="button" class="slot-btn" onclick="submitTrainerReschedule('${targetDate}', '${time}')">${time}</button>
    `).join('');
  } catch (err) {
    container.innerHTML = `<div style="grid-column:1/-1; color:var(--red); font-size:13px;">Ошибка: ${escapeHtml(err.message)}</div>`;
  }
}

async function submitTrainerReschedule(newDate, newTime) {
  if (!trainerRescheduleTarget) return;
  try {
    await api('trainer_reschedule', {
      booking_id: trainerRescheduleTarget.bookingId,
      new_date: newDate,
      new_time: newTime
    });
    trainerRescheduleTarget = null;
    selectedDate = newDate;
    closeModal();
    await refreshTrainerScreen();
    if (!document.getElementById('trainer-all-bookings-tab').classList.contains('hidden')) {
      await loadAllUpcomingBookings();
    }
  } catch (err) {
    alert(err.message === 'SLOT_TAKEN' ? 'Это время только что заняли.' : 'Ошибка переноса: ' + err.message);
    await loadTrainerRescheduleSlots();
  }
}

function getReportRange(periodKey) {
  const now = new Date();
  const todayIso = formatDateLocal(now);

  if (periodKey === 'week') {
    const day = now.getDay();
    const diffToMon = day === 0 ? -6 : 1 - day;
    const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon);
    return { dateFrom: formatDateLocal(mon), dateTo: todayIso, today: todayIso };
  }

  if (periodKey === 'prev_month') {
    const firstPrev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastPrev = new Date(now.getFullYear(), now.getMonth(), 0);
    return { dateFrom: formatDateLocal(firstPrev), dateTo: formatDateLocal(lastPrev), today: todayIso };
  }

  const firstCur = new Date(now.getFullYear(), now.getMonth(), 1);
  return { dateFrom: formatDateLocal(firstCur), dateTo: todayIso, today: todayIso };
}

async function loadTrainerReport() {
  const periodKey = document.getElementById('report-period')?.value || 'month';
  const summaryEl = document.getElementById('report-summary');
  const byClientEl = document.getElementById('report-by-client');
  if (!summaryEl || !byClientEl) return;

  summaryEl.innerHTML = `<div style="color:var(--muted); font-size:13px;">Считаем отчёт...</div>`;
  byClientEl.innerHTML = '';

  try {
    const range = getReportRange(periodKey);
    const res = await api('get_trainer_report', {
      date_from: range.dateFrom,
      date_to: range.dateTo,
      today: range.today
    });

    const s = res.summary || { total: 0, personal: 0, split: 0, split_slots: 0 };
    summaryEl.innerHTML = `
      <div style="font-size:12px; color:var(--muted); margin-bottom:10px;">
        Период: <b>${formatDateRu(range.dateFrom)} — ${formatDateRu(range.dateTo)}</b>
      </div>
      <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px; text-align:center;">
        <div style="background:var(--bg); border:1px solid var(--border); border-radius:10px; padding:10px 6px;">
          <div style="font-size:20px; font-weight:700; color:var(--accent);">${s.total}</div>
          <div style="font-size:11px; color:var(--muted); margin-top:2px;">Всего</div>
        </div>
        <div style="background:var(--bg); border:1px solid var(--border); border-radius:10px; padding:10px 6px;">
          <div style="font-size:20px; font-weight:700; color:var(--text);">${s.personal}</div>
          <div style="font-size:11px; color:var(--muted); margin-top:2px;">Персональных</div>
        </div>
        <div style="background:var(--bg); border:1px solid var(--border); border-radius:10px; padding:10px 6px;">
          <div style="font-size:20px; font-weight:700; color:var(--green);">${s.split}</div>
          <div style="font-size:11px; color:var(--muted); margin-top:2px;">Сплит-записей</div>
        </div>
      </div>
    `;

    const list = res.byClient || [];
    if (!list.length) {
      byClientEl.innerHTML = `<div style="color:var(--muted); font-size:13px; text-align:center; padding:16px 0;">За выбранный период проведённых тренировок нет</div>`;
      return;
    }

    byClientEl.innerHTML = list.map(item => `
      <div class="card" style="display:flex; justify-content:space-between; align-items:center; padding:11px 14px;">
        <div>
          <div style="font-weight:600; font-size:14px;">${escapeHtml(item.name)}</div>
          <div style="font-size:12px; color:var(--muted); margin-top:2px;">
            Персональных: ${item.personal} • Сплит: ${item.split}
          </div>
        </div>
        <div style="font-size:16px; font-weight:700; color:var(--accent);">${item.total} зан.</div>
      </div>
    `).join('');
  } catch (err) {
    summaryEl.innerHTML = `<div style="color:var(--red); font-size:13px;">Ошибка отчёта: ${escapeHtml(err.message)}</div>`;
  }
}

let selectedGroupDays = [1, 3, 5];
const DAY_LABELS_RU = { 0: 'Вс', 1: 'Пн', 2: 'Вт', 3: 'Ср', 4: 'Чт', 5: 'Пт', 6: 'Сб' };

function renderGroupDaysButtons() {
  document.querySelectorAll('.group-day-btn').forEach(btn => {
    const d = Number(btn.dataset.day);
    const active = selectedGroupDays.includes(d);
    btn.classList.toggle('btn-primary', active);
    btn.classList.toggle('btn-secondary', !active);
  });
}

function toggleGroupDay(dayNum) {
  const d = Number(dayNum);
  if (selectedGroupDays.includes(d)) {
    selectedGroupDays = selectedGroupDays.filter(x => x !== d);
  } else {
    selectedGroupDays.push(d);
    selectedGroupDays.sort((a, b) => a - b);
  }
  renderGroupDaysButtons();
}

function resetGroupSessionForm() {
  document.getElementById('group-edit-id').value = '';
  document.getElementById('group-form-title').textContent = 'Новая групповая тренировка';
  document.getElementById('group-title').value = '';
  selectedGroupDays = [1, 3, 5];
  renderGroupDaysButtons();
  document.getElementById('group-start-time').value = '18:00';
  document.getElementById('group-duration').value = '60';
  document.getElementById('group-max-participants').value = '8';
  document.getElementById('group-is-active').value = 'true';
}

function editGroupSessionForm(sessionObj) {
  document.getElementById('group-edit-id').value = sessionObj.id;
  document.getElementById('group-form-title').textContent = 'Редактировать группу';
  document.getElementById('group-title').value = sessionObj.title || '';
  selectedGroupDays = Array.isArray(sessionObj.days_of_week) ? sessionObj.days_of_week.map(Number) : [1, 3, 5];
  renderGroupDaysButtons();
  document.getElementById('group-start-time').value = sessionObj.start_time || '18:00';
  document.getElementById('group-duration').value = String(sessionObj.duration || 60);
  document.getElementById('group-max-participants').value = String(sessionObj.max_participants || 8);
  document.getElementById('group-is-active').value = String(sessionObj.is_active !== false);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function saveGroupSessionForm() {
  if (!selectedGroupDays.length) {
    return alert('Выберите хотя бы один день недели');
  }
  const id = document.getElementById('group-edit-id').value.trim() || null;
  const title = document.getElementById('group-title').value.trim() || 'Групповая тренировка';
  const start_time = document.getElementById('group-start-time').value || '18:00';
  const duration = Number(document.getElementById('group-duration').value) || 60;
  const max_participants = Math.min(50, Math.max(2, Number(document.getElementById('group-max-participants').value) || 8));
  const is_active = document.getElementById('group-is-active').value === 'true';

  try {
    await api('save_group_session', {
      id,
      title,
      days_of_week: selectedGroupDays,
      start_time,
      duration,
      max_participants,
      is_active
    });
    resetGroupSessionForm();
    await loadTrainerGroupsTab();
  } catch (err) {
    alert('Ошибка сохранения группы: ' + err.message);
  }
}

async function deleteGroupSessionById(id) {
  if (!confirm('Удалить эту групповую тренировку и её расписание?')) return;
  try {
    await api('delete_group_session', { id });
    await loadTrainerGroupsTab();
  } catch (err) {
    alert('Ошибка удаления: ' + err.message);
  }
}

async function removeTrainerGroupBooking(bookingId) {
  if (!confirm('Снять клиента с этой групповой тренировки?')) return;
  try {
    await api('remove_group_booking', { booking_id: bookingId });
    await loadTrainerGroupsTab();
  } catch (err) {
    alert('Ошибка: ' + err.message);
  }
}

async function loadTrainerGroupsTab() {
  renderGroupDaysButtons();
  const listEl = document.getElementById('trainer-groups-list');
  const occEl = document.getElementById('trainer-group-occurrences');
  if (!listEl || !occEl) return;

  listEl.innerHTML = `<div style="color:var(--muted); font-size:13px;">Загрузка групп...</div>`;
  occEl.innerHTML = '';

  const todayIso = formatDateLocal(new Date());
  const endObj = new Date();
  endObj.setDate(endObj.getDate() + 14);
  const endIso = formatDateLocal(endObj);

  try {
    const res = await api('get_group_sessions', { today: todayIso, end_date: endIso });
    const sessions = res.sessions || [];
    const bookings = res.bookings || [];
    const clientMap = new Map((res.clients || []).map(c => [Number(c.tg_id), c.name || 'Клиент']));

    if (!sessions.length) {
      listEl.innerHTML = `<div style="color:var(--muted); font-size:13px; margin-bottom:12px;">Группы пока не настроены. Создайте первую выше.</div>`;
    } else {
      const encodedMap = new Map(sessions.map(s => [s.id, encodeURIComponent(JSON.stringify(s))]));
      listEl.innerHTML = sessions.map(s => {
        const daysStr = (s.days_of_week || []).map(d => DAY_LABELS_RU[Number(d)] || d).join(', ');
        const statusBadge = s.is_active
          ? `<span style="color:var(--green); font-size:11px; font-weight:700;">● Активна</span>`
          : `<span style="color:var(--amber); font-size:11px; font-weight:700;">⏸ На паузе</span>`;
        return `
          <div class="card">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
              <div>
                <div style="font-weight:700; font-size:14px;">${escapeHtml(s.title)}</div>
                <div style="font-size:12px; color:var(--muted); margin-top:3px;">
                  ${escapeHtml(daysStr)} • ${escapeHtml(s.start_time)} (${s.duration} мин) • до ${s.max_participants} чел.
                </div>
              </div>
              ${statusBadge}
            </div>
            <div class="btn-row" style="margin-top:10px;">
              <button type="button" class="btn btn-sm btn-secondary" style="flex:1;" onclick='editGroupSessionForm(JSON.parse(decodeURIComponent("${encodedMap.get(s.id)}")))'>Изменить</button>
              <button type="button" class="btn btn-sm btn-danger" onclick="deleteGroupSessionById('${s.id}')">Удалить</button>
            </div>
          </div>
        `;
      }).join('');
    }

    const activeSessions = sessions.filter(s => s.is_active);
    const occurrences = [];
    for (let i = 0; i <= 14; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const iso = formatDateLocal(d);
      const dow = d.getDay();

      for (const gs of activeSessions) {
        const allowed = Array.isArray(gs.days_of_week) ? gs.days_of_week.map(Number) : [];
        if (!allowed.includes(dow)) continue;
        const members = bookings.filter(b => b.group_session_id === gs.id && b.session_date === iso);
        occurrences.push({ gs, iso, dow, members });
      }
    }

    if (!occurrences.length) {
      occEl.innerHTML = `<div style="color:var(--muted); font-size:13px; text-align:center; padding:12px 0;">На ближайшие 2 недели активных групповых дат нет</div>`;
      return;
    }

    occEl.innerHTML = occurrences.map(({ gs, iso, dow, members }) => {
      const membersHtml = members.length
        ? members.map(m => `
            <div style="display:flex; justify-content:space-between; align-items:center; padding:5px 0; border-top:1px solid rgba(255,255,255,0.06); font-size:12px;">
              <span>• ${escapeHtml(clientMap.get(Number(m.client_tg_id)) || ('ID ' + m.client_tg_id))}</span>
              <button type="button" class="btn btn-sm btn-danger" style="padding:3px 8px; font-size:11px;" onclick="removeTrainerGroupBooking('${m.id}')">Снять</button>
            </div>
          `).join('')
        : `<div style="font-size:12px; color:var(--muted); margin-top:6px;">Пока никто не записался</div>`;

      return `
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <div style="font-weight:700; font-size:14px;">${formatDateRu(iso)} (${DAY_LABELS_RU[dow]}) · ${escapeHtml(gs.start_time)}</div>
            <span style="font-size:12px; font-weight:700; color:var(--accent);">${members.length} / ${gs.max_participants}</span>
          </div>
          <div style="font-size:12px; color:var(--muted); margin-top:2px;">${escapeHtml(gs.title)}</div>
          ${membersHtml}
        </div>
      `;
    }).join('');
  } catch (err) {
    listEl.innerHTML = `<div style="color:var(--red); font-size:13px;">Ошибка загрузки: ${escapeHtml(err.message)}</div>`;
  }
}
