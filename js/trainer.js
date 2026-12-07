const trLang = () => (currentLang === 'en' ? 'en' : 'ru');
const trDow = () => (trLang() === 'en' ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']);

function getPassBadgeHtml(sessionsLeft) {
  const n = Number(sessionsLeft || 0);
  if (trLang() === 'en') {
    if (n <= 0) return `<span class="pass-pill zero">Pass: 0 left</span>`;
    if (n === 1) return `<span class="pass-pill low">Pass: 1 left</span>`;
    return `<span class="pass-pill ok">Pass: ${n} left</span>`;
  }
  if (n <= 0) return `<span class="pass-pill zero">Абонемент: 0 зан.</span>`;
  if (n === 1) return `<span class="pass-pill low">Абонемент: 1 зан.</span>`;
  return `<span class="pass-pill ok">Абонемент: ${n} зан.</span>`;
}

function getTrainerOnlineCallLink(clientObj = null) {
  const rawUrl = String(activeTrainer?.online_meeting_url || '').trim();
  if (rawUrl) {
    return /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  }
  if (clientObj) return getContactLink(clientObj);
  return '#';
}

function getOnlineBadgeHtml(isOnline) {
  if (!isOnline) return '';
  const en = trLang() === 'en';
  return ` • <span style="color:var(--green); font-weight:700;">🎥 ${en ? 'Online' : 'Онлайн'}</span>`;
}

function isPastSlotToday(dateStr, timeStr) {
  const todayIso = formatDateLocal(new Date());
  if (dateStr < todayIso) return true;
  if (dateStr > todayIso) return false;

  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const slotDate = new Date(y, m - 1, d, hh, mm);
  return slotDate.getTime() < Date.now();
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
    alert((trLang() === 'en' ? 'Balance error: ' : 'Ошибка изменения баланса: ') + err.message);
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
  renderTrainerSubscriptionCard();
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
  const modeEl = document.getElementById('set-online-mode');
  if (modeEl) modeEl.value = activeTrainer.online_mode || 'offline_only';
  const urlEl = document.getElementById('set-online-meeting-url');
  if (urlEl) urlEl.value = activeTrainer.online_meeting_url || '';
}

async function copyTrainerInviteLink() {
  const url = getTrainerInviteUrl();
  try {
    await navigator.clipboard.writeText(url);
    alert(trLang() === 'en' ? 'Link copied!' : 'Ссылка скопирована!');
  } catch {
    alert(url);
  }
}

async function saveTrainerSettings() {
  const name = document.getElementById('set-trainer-name').value.trim();
  if (!name) return alert(trLang() === 'en' ? 'Please enter your name' : 'Введите имя');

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
      online_mode: document.getElementById('set-online-mode')?.value || 'offline_only',
      online_meeting_url: document.getElementById('set-online-meeting-url')?.value.trim() || '',
      payment_info: document.getElementById('set-payment-info').value.trim(),
      tz_offset_min: -new Date().getTimezoneOffset(),
      lang: trLang()
    });

    activeTrainer = res.trainer;
    document.getElementById('trainer-header-badge').textContent = res.trainer.name;
    alert(trLang() === 'en' ? 'Settings saved' : 'Настройки сохранены');
    await refreshTrainerScreen();
  } catch (err) {
    alert((trLang() === 'en' ? 'Failed to save settings: ' : 'Ошибка сохранения настроек: ') + err.message);
  }
}

async function loadAllUpcomingBookings() {
  const today = formatDateLocal(new Date());
  const container = document.getElementById('all-bookings-list');
  const en = trLang() === 'en';
  try {
    const res = await api('get_all_upcoming', { today });
    const data = res.bookings || [];
    if (!data.length) {
      container.innerHTML = `<div style="color:var(--muted); font-size:14px; text-align:center; padding:24px 0;">${en ? 'No upcoming bookings yet' : 'Предстоящих записей пока нет'}</div>`;
      return;
    }

    const clientMap = new Map(allClients.map(c => [Number(c.tg_id), c]));
    const byDate = {};
    data.forEach(b => {
      if (!byDate[b.date]) byDate[b.date] = [];
      byDate[b.date].push(b);
    });

    const daysList = trDow();

    container.innerHTML = Object.keys(byDate).map(dateIso => {
      const [y, m, d] = dateIso.split('-').map(Number);
      const dow = daysList[new Date(y, m - 1, d).getDay()];
      const list = byDate[dateIso];

      const byTime = {};
      list.forEach(item => {
        if (!byTime[item.start_time]) byTime[item.start_time] = [];
        byTime[item.start_time].push(item);
      });

      const itemsHtml = Object.keys(byTime).map(time => {
        const group = byTime[time];
        const fallbackClient = en ? 'Client' : 'Клиент';
        const names = group.map(x => escapeHtml(clientMap.get(Number(x.client_tg_id))?.name || fallbackClient)).join(' + ');
        const isSplit = group.some(x => x.is_split);
        const isOnline = group.some(x => x.is_online);
        const subText = (isSplit
          ? (en ? `Split (${group.length}/2)` : `Сплит (${group.length}/2)`)
          : (en ? 'Personal' : 'Персональная')) + getOnlineBadgeHtml(isOnline);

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
    container.innerHTML = `<div style="color:var(--red); font-size:13px;">${en ? 'Load error: ' : 'Ошибка загрузки: '}${escapeHtml(err.message)}</div>`;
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
  const en = trLang() === 'en';

  container.innerHTML = allSlots.map(time => {
    const exactBookings = dayBookings.filter(b => b.start_time === time);

    if (exactBookings.length > 0) {
      const first = exactBookings[0];
      const endTime = minToTime(timeToMin(first.start_time) + first.duration);

      if (first.type === 'workout') {
        const names = exactBookings.map(b => {
          const c = clientMap.get(Number(b.client_tg_id));
          const left = c ? (en ? ` (${Number(c.sessions_left || 0)} left)` : ` (${Number(c.sessions_left || 0)} зан.)`) : '';
          return escapeHtml((c?.name || (en ? 'Client' : 'Клиент')) + left);
        }).join(' + ');
        const isSplit = exactBookings.some(b => b.is_split);
        const isOnline = exactBookings.some(b => b.is_online);
        const subLabel = (isSplit
          ? (en ? `Split (${exactBookings.length}/2)` : `Сплит (${exactBookings.length}/2)`)
          : (en ? 'Personal' : 'Персональная')) + getOnlineBadgeHtml(isOnline);
        const hasNote = exactBookings.some(b => b.notes && b.notes.trim().length > 0);

        return `
          <div class="trainer-slot workout" style="${isSplit ? 'border-left-color: var(--green);' : ''}" onclick="openWorkoutModal('${time}')">
            <div class="slot-time">${time}</div>
            <div class="slot-info">
              <div class="slot-title">${names}</div>
              <div class="slot-sub">${time} – ${endTime} • ${subLabel}</div>
              ${hasNote ? `<div class="note-indicator">${en ? 'Has workout note' : 'Есть заметка о тренировке'}</div>` : ''}
            </div>
            <span style="color:var(--muted);">›</span>
          </div>`;
      }

      return `
        <div class="trainer-slot personal" onclick="openPersonalModal('${first.id}')">
          <div class="slot-time">${time}</div>
          <div class="slot-info">
            <div class="slot-title">${en ? 'Personal time' : 'Личное время'}</div>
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
    if (isPastSlotToday(selectedDate, time) && !blockedForHour) {
      return '';
    }

    return `
      <div class="trainer-slot ${blockedForHour ? 'blocked-overlap' : ''}" onclick="openFreeSlotModal('${time}', ${blockedForHour})">
        <div class="slot-time">${time}</div>
        <div class="slot-info">
          <div class="slot-title" style="color:var(--muted); font-weight:500;">
            ${blockedForHour ? (en ? 'Auto-blocked for clients' : 'Автоблок для клиентов') : (en ? 'Available' : 'Свободно')}
          </div>
        </div>
        <span style="font-size:12px; color:var(--muted);">${en ? '+ Open' : '+ Открыть'}</span>
      </div>`;
  }).join('');
}

function renderClientAnketaHtml(u) {
  if (!u) return '';
  const en = trLang() === 'en';
  const rows = [
    { label: en ? 'Goals' : 'Цели', val: u.goals },
    { label: en ? 'Health' : 'Особенности здоровья', val: u.contraindications, warn: true },
    { label: en ? 'Injuries' : 'Травмы', val: u.injuries, warn: true },
    { label: en ? 'Experience' : 'Опыт', val: u.experience }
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
  const en = trLang() === 'en';

  return `
    <div style="background: var(--bg); border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; margin-bottom: 12px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <span style="font-size:12px; color:var(--muted); font-weight:600;">${en ? 'Client pass' : 'Абонемент клиента'}</span>
        <span style="font-size:13px; font-weight:700; color:${n <= 1 ? 'var(--amber)' : 'var(--green)'};">${en ? `Left: ${n}` : `Осталось: ${n} зан.`}</span>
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
  const en = trLang() === 'en';
  try {
    const res = await api('get_client_history', { client_tg_id: clientTgId });
    const items = (res.history || []).filter(x => String(x.id) !== String(excludeBookingId)).slice(0, 5);
    if (!items.length) {
      return `<div style="font-size:12px; color:var(--muted); margin-bottom:10px;">${en ? 'No past workout notes yet' : 'Прошлых заметок по тренировкам пока нет'}</div>`;
    }

    return `
      <div style="background: var(--bg); border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; margin-bottom: 12px;">
        <div style="font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.4px; margin-bottom: 6px;">
          ${en ? `Workout history (${items.length})` : `История тренировок (${items.length})`}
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

  const en = trLang() === 'en';
  const clientMap = new Map(allClients.map(c => [Number(c.tg_id), c]));
  const endTime = minToTime(timeToMin(slotTime) + list[0].duration);
  const firstClient = clientMap.get(Number(list[0].client_tg_id));
  const title = list.length > 1
    ? `${en ? 'Split' : 'Сплит'} (${slotTime}–${endTime})`
    : `${escapeHtml(firstClient?.name || (en ? 'Client' : 'Клиент'))} (${slotTime}–${endTime})`;

  openModal(title, `<div style="color:var(--muted); font-size:13px; padding:12px 0;">${en ? 'Loading profile and history...' : 'Загрузка карточки и истории...'}</div>`);

  const blocks = await Promise.all(list.map(async (b, idx) => {
    const clientObj = clientMap.get(Number(b.client_tg_id));
    const contactUrl = getContactLink(clientObj || { tg_id: b.client_tg_id });
    const callUrl = getTrainerOnlineCallLink(clientObj || { tg_id: b.client_tg_id });
    const clientName = escapeHtml(clientObj?.name || (en ? 'Client' : 'Клиент'));
    const passHtml = renderPassControlsHtml(clientObj, 'workout', slotTime);
    const anketaHtml = renderClientAnketaHtml(clientObj);
    const historyHtml = await loadClientHistoryHtml(b.client_tg_id, b.id);
    const onlineBtnHtml = b.is_online
      ? `<a href="${escapeHtml(callUrl)}" target="_blank" class="btn btn-success" style="margin-bottom:10px;">🎥 ${en ? 'Join video call' : 'Войти в видеозвонок'}</a>`
      : '';

    return `
      <div style="${idx > 0 ? 'margin-top:18px; padding-top:18px; border-top:1px solid var(--border);' : ''}">
        <div style="font-weight:700; margin-bottom:8px;">
          ${clientName}
          ${b.is_split ? `<span style="font-size:11px; color:var(--green);">(${en ? 'Split' : 'Сплит'})</span>` : ''}
          ${b.is_online ? `<span style="font-size:11px; color:var(--green);">• 🎥 ${en ? 'Online' : 'Онлайн'}</span>` : ''}
        </div>
        ${passHtml}
        ${anketaHtml}
        ${historyHtml}
        ${onlineBtnHtml}
        <a href="${contactUrl}" target="_blank" class="btn btn-primary" style="margin-bottom:10px;">
          ${en ? `Message ${clientName} in Telegram` : `Написать ${clientName} в Telegram`}
        </a>
        <label class="field-label">${en ? 'Workout notes:' : 'Что делали на тренировке:'}</label>
        <textarea id="workout-notes-${b.id}" placeholder="${en ? 'Exercises, working weights...' : 'Упражнения, рабочие веса...'}">${escapeHtml(b.notes || '')}</textarea>
        <div class="btn-row">
          <button class="btn btn-sm btn-success" style="flex:1;" onclick="saveWorkoutNotes('${b.id}')">${en ? 'Save note' : 'Сохранить заметку'}</button>
          <button class="btn btn-sm btn-secondary" onclick="openTrainerRescheduleModal('${b.id}', '${b.date}', '${b.start_time}', ${b.duration}, '${clientName}')">${en ? 'Reschedule' : 'Перенести'}</button>
          <button class="btn btn-sm btn-danger" onclick="deleteBookingAsTrainer('${b.id}')">${en ? 'Cancel' : 'Отменить'}</button>
        </div>
      </div>
    `;
  }));

  let addSecondHtml = '';
  const cfg = getTrainerConfig();
  if (cfg.allow_split && list.length === 1 && list[0].is_split) {
    const options = getApprovedClientsOptionsHtml(
      [Number(list[0].client_tg_id)],
      en ? 'Add split client' : 'Добавить участника сплита'
    );
    if (options) {
      addSecondHtml = `
        <div style="margin-top:18px; padding-top:16px; border-top:1px dashed var(--border);">
          <div style="font-size:12px; color:var(--green); font-weight:600; margin-bottom:8px;">${en ? '+ Add second client to split' : '+ Добавить второго клиента в сплит'}</div>
          <div style="display:flex; gap:8px;">
            <select id="split-second-select" style="flex:1;">${options}</select>
            <button class="btn btn-sm btn-success" onclick="createBookingAsTrainer('${slotTime}', true, 'split-second-select')">${en ? 'Add' : 'Добавить'}</button>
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
    alert((trLang() === 'en' ? 'Save error: ' : 'Ошибка сохранения: ') + err.message);
  }
}

function getApprovedClientsOptionsHtml(excludeTgIds = [], placeholderLabel = null) {
  const en = trLang() === 'en';
  const available = allClients.filter(c => c.status === 'approved' && !excludeTgIds.includes(Number(c.tg_id)));
  if (!available.length) return '';
  const firstLabel = placeholderLabel || (en ? 'Select client' : 'Выбор клиента');
  return `<option value="" selected disabled>${escapeHtml(firstLabel)}</option>` +
    available.map(c => `<option value="${c.tg_id}">${escapeHtml(c.name)} (${Number(c.sessions_left || 0)} ${en ? 'left' : 'зан.'})</option>`).join('');
}

function selectTrainerBookingVenue(isOnline) {
  window.__trainerPendingVenueOnline = Boolean(isOnline);
  const gymBtn = document.getElementById('tr-venue-btn-gym');
  const onlineBtn = document.getElementById('tr-venue-btn-online');
  if (gymBtn) {
    gymBtn.classList.toggle('btn-primary', !isOnline);
    gymBtn.classList.toggle('btn-secondary', isOnline);
  }
  if (onlineBtn) {
    onlineBtn.classList.toggle('btn-primary', isOnline);
    onlineBtn.classList.toggle('btn-secondary', !isOnline);
  }
}

function openFreeSlotModal(time, blockedForHour) {
  const cfg = getTrainerConfig();
  const en = trLang() === 'en';
  const clientOptions = getApprovedClientsOptionsHtml();
  const onlineMode = activeTrainer?.online_mode || 'offline_only';
  window.__trainerPendingVenueOnline = onlineMode === 'online_only';

  const venueSelectorHtml = onlineMode === 'both' ? `
    <div class="field-group" style="margin-bottom:10px;">
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
        <button type="button" id="tr-venue-btn-gym" class="btn btn-sm btn-primary" onclick="selectTrainerBookingVenue(false)">🏋️ ${en ? 'In gym' : 'В зале'}</button>
        <button type="button" id="tr-venue-btn-online" class="btn btn-sm btn-secondary" onclick="selectTrainerBookingVenue(true)">🎥 ${en ? 'Online video' : 'Онлайн'}</button>
      </div>
    </div>
  ` : '';

  const manualBookingHtml = !blockedForHour ? `
    <div style="margin-bottom: 18px; padding-bottom: 18px; border-bottom: 1px solid var(--border);">
      <div style="font-weight: 700; font-size: 14px; margin-bottom: 8px;">${en ? `Book client (${cfg.workout_duration} min)` : `Записать клиента (${cfg.workout_duration} мин)`}</div>
      ${clientOptions ? `
        <select id="manual-client-select" style="margin-bottom: 10px;">
          ${clientOptions}
        </select>
        ${venueSelectorHtml}
        <div class="btn-row">
          <button class="btn btn-sm btn-primary" style="flex:1;" onclick="createBookingAsTrainer('${time}', false)">${en ? 'Personal' : 'Персональная'}</button>
          ${cfg.allow_split ? `<button class="btn btn-sm btn-success" style="flex:1;" onclick="createBookingAsTrainer('${time}', true)">${en ? 'Split' : 'Сплит'}</button>` : ''}
        </div>
      ` : `<div style="font-size:13px; color:var(--muted);">${en ? 'No approved clients to book' : 'Нет одобренных клиентов для записи'}</div>`}
    </div>
  ` : '';

  openModal(en ? `Slot from ${time}` : `Слот с ${time}`, `
    ${manualBookingHtml}
    <div style="font-weight: 700; font-size: 14px; margin-bottom: 8px;">${en ? 'Block as personal time' : 'Закрыть как личное время'}</div>
    <input type="text" id="personal-note-input" placeholder="${en ? 'e.g. Lunch / Own workout' : 'Например: Обед / Своя тренировка'}" />
    <div class="btn-row" style="margin-top:10px;">
      <button class="btn btn-amber" onclick="blockPersonalTime('${time}', ${cfg.step_min})">${en ? `Block ${cfg.step_min} min` : `Закрыть ${cfg.step_min} мин`}</button>
      ${!blockedForHour ? `<button class="btn btn-amber" onclick="blockPersonalTime('${time}', ${cfg.workout_duration})">${en ? `Block ${cfg.workout_duration} min` : `Закрыть ${cfg.workout_duration} мин`}</button>` : ''}
    </div>
  `);
}

async function createBookingAsTrainer(time, isSplit, selectId = 'manual-client-select') {
  const en = trLang() === 'en';
  const sel = document.getElementById(selectId);
  if (!sel || !sel.value) return alert(en ? 'Select a client' : 'Выберите клиента');
  if (isPastSlotToday(selectedDate, time)) {
    return alert(en ? 'Cannot book a past time slot' : 'Нельзя записать на уже прошедшее время');
  }

  const clientTgId = Number(sel.value);
  const onlineMode = activeTrainer?.online_mode || 'offline_only';
  const isOnline = onlineMode === 'online_only' ? true : (onlineMode === 'both' ? Boolean(window.__trainerPendingVenueOnline) : false);

  try {
    await api('trainer_book', {
      date: selectedDate,
      start_time: time,
      is_split: isSplit,
      is_online: isOnline,
      client_tg_id: clientTgId
    });
    closeModal();
    await refreshTrainerScreen();
  } catch (err) {
    closeModal();
    alert(err.message === 'SLOT_TAKEN'
      ? (en ? 'This slot is already taken.' : 'Это время уже занято.')
      : ((en ? 'Booking error: ' : 'Ошибка записи: ') + err.message));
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
    alert((trLang() === 'en' ? 'Error: ' : 'Ошибка: ') + err.message);
  }
}

function openCloseFullDayModal() {
  const en = trLang() === 'en';
  openModal(en ? `Close day (${formatDateRu(selectedDate)})` : `Закрыть день (${formatDateRu(selectedDate)})`, `
    <p style="color:var(--muted); font-size:13px; margin-bottom:12px;">
      ${en ? 'All open slots on this date will be blocked as personal time. Existing client bookings stay untouched.' : 'Все свободные окна на эту дату будут закрыты как личное время. Уже записанные клиенты останутся в расписании.'}
    </p>
    <label class="field-label">${en ? 'Reason / note (optional):' : 'Причина / комментарий (необязательно):'}</label>
    <input type="text" id="full-day-note-input" placeholder="${en ? 'e.g. Day off / Competition' : 'Например: Выходной / Соревнования'}" />
    <div class="btn-row" style="margin-top:14px;">
      <button class="btn btn-amber" onclick="closeFullDay()">${en ? 'Confirm and close day' : 'Подтвердить и закрыть день'}</button>
    </div>
  `);
}

async function closeFullDay() {
  const cfg = getTrainerConfig();
  const en = trLang() === 'en';
  const notes = document.getElementById('full-day-note-input').value.trim();
  const allSlots = generateAllSlots();
  const freeSlots = allSlots.filter(slotTime => !isSlotOverlapping(slotTime, cfg.step_min, dayBookings));

  if (!freeSlots.length) {
    closeModal();
    return alert(en ? 'No free slots left on this day.' : 'На этот день уже нет свободного времени.');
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
        notes: notes || (en ? 'Day off' : 'Выходной')
      });
    }
  }

  try {
    await api('trainer_block', { blocks });
    closeModal();
    await refreshTrainerScreen();
  } catch (err) {
    alert((en ? 'Error: ' : 'Ошибка: ') + err.message);
  }
}

function openPersonalModal(bookingId) {
  const b = dayBookings.find(x => String(x.id) === String(bookingId));
  if (!b) return;
  const en = trLang() === 'en';
  openModal(en ? `Personal time (${b.start_time})` : `Личное время (${b.start_time})`, `
    <p style="color:var(--muted); margin-bottom:14px;">${escapeHtml(b.notes || (en ? 'No note' : 'Без комментария'))}</p>
    <button class="btn btn-danger" onclick="deleteBookingAsTrainer('${b.id}')">${en ? 'Free up slot' : 'Освободить время'}</button>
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
    alert((trLang() === 'en' ? 'Delete error: ' : 'Ошибка удаления: ') + err.message);
  } finally {
    deletingBookingId = null;
  }
}

function renderClients() {
  const en = trLang() === 'en';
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
            <button class="btn btn-sm btn-success" style="flex:1;" onclick="setClientStatus(${c.tg_id}, 'approved')">${en ? 'Approve' : 'Одобрить'}</button>
            <button class="btn btn-sm btn-danger" style="flex:1;" onclick="setClientStatus(${c.tg_id}, 'deleted')">${en ? 'Decline' : 'Отклонить'}</button>
          </div>
        </div>`).join('')
    : `<div style="color:var(--muted); font-size:13px; margin-bottom:12px;">${en ? 'No pending requests' : 'Новых заявок нет'}</div>`;

  document.getElementById('approved-clients-list').innerHTML = approved.length
    ? approved.map(c => `
        <div class="card" style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <div>
            <div style="font-weight:600;">${escapeHtml(c.name)}</div>
            <div style="font-size:12px; color:var(--muted);">${c.username ? '@' + escapeHtml(c.username) : (en ? 'No username' : 'Без username')}</div>
            ${getPassBadgeHtml(c.sessions_left)}
          </div>
          <div style="display:flex; gap:6px;">
            <button class="btn btn-sm btn-secondary" onclick="openEditAnketaModal(${c.tg_id})">${en ? 'Profile' : 'Карточка'}</button>
            <a href="${getContactLink(c)}" target="_blank" class="btn btn-sm btn-secondary">${en ? 'Chat' : 'Чат'}</a>
            <button class="btn btn-sm btn-danger" onclick="deleteClient(${c.tg_id}, '${escapeHtml(c.name)}')">✕</button>
          </div>
        </div>`).join('')
    : `<div style="color:var(--muted); font-size:13px;">${en ? 'No approved clients yet' : 'Одобренных клиентов пока нет'}</div>`;
}

async function openEditAnketaModal(tgId) {
  const c = allClients.find(x => Number(x.tg_id) === Number(tgId));
  if (!c) return;
  const en = trLang() === 'en';

  openModal(en ? `Profile: ${escapeHtml(c.name)}` : `Карточка: ${escapeHtml(c.name)}`, `<div style="color:var(--muted); font-size:13px;">${en ? 'Loading...' : 'Загрузка...'}</div>`);
  const historyHtml = await loadClientHistoryHtml(c.tg_id);
  const passHtml = renderPassControlsHtml(c, 'anketa');

  document.getElementById('modal-body').innerHTML = `
    ${passHtml}
    ${historyHtml}
    <label class="field-label">${en ? 'Goals:' : 'Цели:'}</label>
    <input type="text" id="edit-goals" value="${escapeHtml(c.goals || '')}" style="margin-bottom:10px;" />

    <label class="field-label">${en ? 'Health conditions:' : 'Особенности здоровья:'}</label>
    <input type="text" id="edit-contra" value="${escapeHtml(c.contraindications || '')}" style="margin-bottom:10px;" />

    <label class="field-label">${en ? 'Injuries:' : 'Травмы:'}</label>
    <input type="text" id="edit-injuries" value="${escapeHtml(c.injuries || '')}" style="margin-bottom:10px;" />

    <label class="field-label">${en ? 'Sports experience:' : 'Спортивный опыт:'}</label>
    <textarea id="edit-experience" style="min-height:75px;">${escapeHtml(c.experience || '')}</textarea>

    <div class="btn-row" style="margin-top:12px;">
      <button class="btn btn-success" onclick="saveClientAnketa(${c.tg_id})">${en ? 'Save profile' : 'Сохранить анкету'}</button>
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
    alert((trLang() === 'en' ? 'Save error: ' : 'Ошибка сохранения: ') + err.message);
  }
}

async function setClientStatus(tgId, status) {
  try {
    await api('set_client_status', { client_tg_id: tgId, status });
    await refreshTrainerScreen();
  } catch (err) {
    alert((trLang() === 'en' ? 'Error: ' : 'Ошибка: ') + err.message);
  }
}

async function deleteClient(tgId, name) {
  const en = trLang() === 'en';
  if (!confirm(en ? `Remove client ${name} and revoke access?` : `Удалить клиента ${name} и закрыть ему доступ?`)) return;
  await setClientStatus(tgId, 'deleted');
}

let trainerRescheduleTarget = null;

async function openTrainerRescheduleModal(bookingId, oldDate, oldTime, duration, clientName) {
  trainerRescheduleTarget = { bookingId, oldDate, oldTime, duration: Number(duration || 60), clientName };
  const dates = getDatesWindow();
  const initialDate = dates.some(d => d.iso === oldDate) ? oldDate : dates[0].iso;
  const en = trLang() === 'en';
  const dowArr = trDow();

  openModal(en ? `Reschedule: ${clientName}` : `Перенос: ${clientName}`, `
    <p style="color:var(--muted); font-size:13px; margin-bottom:12px;">
      ${en ? `Current slot: <b>${formatDateRu(oldDate)} at ${oldTime}</b>. Pick a new date and free slot:` : `Текущее время: <b>${formatDateRu(oldDate)} в ${oldTime}</b>. Выберите новую дату и свободный слот:`}
    </p>
    <div class="field-group">
      <label class="field-label">${en ? 'New date' : 'Новая дата'}</label>
      <select id="tr-resched-date" onchange="loadTrainerRescheduleSlots()">
        ${dates.map(d => `<option value="${d.iso}" ${d.iso === initialDate ? 'selected' : ''}>${formatDateRu(d.iso)} (${dowArr[d.date.getDay()]})</option>`).join('')}
      </select>
    </div>
    <div class="field-group">
      <label class="field-label">${en ? 'Available time' : 'Свободное время'}</label>
      <div id="tr-resched-slots" class="slots-grid"></div>
    </div>
  `);

  await loadTrainerRescheduleSlots();
}

async function loadTrainerRescheduleSlots() {
  if (!trainerRescheduleTarget) return;
  const targetDate = document.getElementById('tr-resched-date').value;
  const container = document.getElementById('tr-resched-slots');
  const en = trLang() === 'en';
  container.innerHTML = `<div style="grid-column:1/-1; color:var(--muted); font-size:13px;">${en ? 'Loading slots...' : 'Загрузка слотов...'}</div>`;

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
      container.innerHTML = `<div style="grid-column:1/-1; color:var(--muted); font-size:13px;">${en ? 'No free slots on this date' : 'На эту дату свободных окон нет'}</div>`;
      return;
    }

    container.innerHTML = freeSlots.map(time => `
      <button type="button" class="slot-btn" onclick="submitTrainerReschedule('${targetDate}', '${time}')">${time}</button>
    `).join('');
  } catch (err) {
    container.innerHTML = `<div style="grid-column:1/-1; color:var(--red); font-size:13px;">${en ? 'Error: ' : 'Ошибка: '}${escapeHtml(err.message)}</div>`;
  }
}

async function submitTrainerReschedule(newDate, newTime) {
  if (!trainerRescheduleTarget) return;
  const en = trLang() === 'en';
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
    alert(err.message === 'SLOT_TAKEN'
      ? (en ? 'This slot was just taken.' : 'Это время только что заняли.')
      : ((en ? 'Reschedule error: ' : 'Ошибка переноса: ') + err.message));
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
  const en = trLang() === 'en';

  summaryEl.innerHTML = `<div style="color:var(--muted); font-size:13px;">${en ? 'Calculating report...' : 'Считаем отчёт...'}</div>`;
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
        ${en ? 'Period' : 'Период'}: <b>${formatDateRu(range.dateFrom)} — ${formatDateRu(range.dateTo)}</b>
      </div>
      <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px; text-align:center;">
        <div style="background:var(--bg); border:1px solid var(--border); border-radius:10px; padding:10px 6px;">
          <div style="font-size:20px; font-weight:700; color:var(--accent);">${s.total}</div>
          <div style="font-size:11px; color:var(--muted); margin-top:2px;">${en ? 'Total' : 'Всего'}</div>
        </div>
        <div style="background:var(--bg); border:1px solid var(--border); border-radius:10px; padding:10px 6px;">
          <div style="font-size:20px; font-weight:700; color:var(--text);">${s.personal}</div>
          <div style="font-size:11px; color:var(--muted); margin-top:2px;">${en ? 'Personal' : 'Персональных'}</div>
        </div>
        <div style="background:var(--bg); border:1px solid var(--border); border-radius:10px; padding:10px 6px;">
          <div style="font-size:20px; font-weight:700; color:var(--green);">${s.split}</div>
          <div style="font-size:11px; color:var(--muted); margin-top:2px;">${en ? 'Split entries' : 'Сплит-записей'}</div>
        </div>
      </div>
    `;

    const list = res.byClient || [];
    if (!list.length) {
      byClientEl.innerHTML = `<div style="color:var(--muted); font-size:13px; text-align:center; padding:16px 0;">${en ? 'No completed workouts in this period' : 'За выбранный период проведённых тренировок нет'}</div>`;
      return;
    }

    byClientEl.innerHTML = list.map(item => `
      <div class="card" style="display:flex; justify-content:space-between; align-items:center; padding:11px 14px;">
        <div>
          <div style="font-weight:600; font-size:14px;">${escapeHtml(item.name)}</div>
          <div style="font-size:12px; color:var(--muted); margin-top:2px;">
            ${en ? `Personal: ${item.personal} • Split: ${item.split}` : `Персональных: ${item.personal} • Сплит: ${item.split}`}
          </div>
        </div>
        <div style="font-size:16px; font-weight:700; color:var(--accent);">${item.total} ${en ? 'sess.' : 'зан.'}</div>
      </div>
    `).join('');
  } catch (err) {
    summaryEl.innerHTML = `<div style="color:var(--red); font-size:13px;">${en ? 'Report error: ' : 'Ошибка отчёта: '}${escapeHtml(err.message)}</div>`;
  }
}

let selectedGroupDays = [1, 3, 5];
const DAY_LABELS_RU = { 0: 'Вс', 1: 'Пн', 2: 'Вт', 3: 'Ср', 4: 'Чт', 5: 'Пт', 6: 'Сб' };
const DAY_LABELS_EN = { 0: 'Sun', 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat' };
const getDayLabels = () => (trLang() === 'en' ? DAY_LABELS_EN : DAY_LABELS_RU);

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
  const en = trLang() === 'en';
  document.getElementById('group-edit-id').value = '';
  document.getElementById('group-form-title').textContent = en ? 'New group workout' : 'Новая групповая тренировка';
  document.getElementById('group-title').value = '';
  selectedGroupDays = [1, 3, 5];
  renderGroupDaysButtons();
  document.getElementById('group-start-time').value = '18:00';
  document.getElementById('group-duration').value = '60';
  document.getElementById('group-max-participants').value = '8';
  document.getElementById('group-is-active').value = 'true';
  const onlineEl = document.getElementById('group-is-online');
  if (onlineEl) onlineEl.value = 'false';
}

function editGroupSessionForm(sessionObj) {
  const en = trLang() === 'en';
  document.getElementById('group-edit-id').value = sessionObj.id;
  document.getElementById('group-form-title').textContent = en ? 'Edit group' : 'Редактировать группу';
  document.getElementById('group-title').value = sessionObj.title || '';
  selectedGroupDays = Array.isArray(sessionObj.days_of_week) ? sessionObj.days_of_week.map(Number) : [1, 3, 5];
  renderGroupDaysButtons();
  document.getElementById('group-start-time').value = sessionObj.start_time || '18:00';
  document.getElementById('group-duration').value = String(sessionObj.duration || 60);
  document.getElementById('group-max-participants').value = String(sessionObj.max_participants || 8);
  document.getElementById('group-is-active').value = String(sessionObj.is_active !== false);
  const onlineEl = document.getElementById('group-is-online');
  if (onlineEl) onlineEl.value = String(Boolean(sessionObj.is_online));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function saveGroupSessionForm() {
  const en = trLang() === 'en';
  if (!selectedGroupDays.length) {
    return alert(en ? 'Select at least one day of the week' : 'Выберите хотя бы один день недели');
  }
  const id = document.getElementById('group-edit-id').value.trim() || null;
  const title = document.getElementById('group-title').value.trim() || (en ? 'Group workout' : 'Групповая тренировка');
  const start_time = document.getElementById('group-start-time').value || '18:00';
  const duration = Number(document.getElementById('group-duration').value) || 60;
  const max_participants = Math.min(50, Math.max(2, Number(document.getElementById('group-max-participants').value) || 8));
  const is_active = document.getElementById('group-is-active').value === 'true';
  const is_online = document.getElementById('group-is-online')?.value === 'true';

  try {
    await api('save_group_session', {
      id,
      title,
      days_of_week: selectedGroupDays,
      start_time,
      duration,
      max_participants,
      is_active,
      is_online
    });
    resetGroupSessionForm();
    await loadTrainerGroupsTab();
  } catch (err) {
    alert((en ? 'Failed to save group: ' : 'Ошибка сохранения группы: ') + err.message);
  }
}

async function deleteGroupSessionById(id) {
  const en = trLang() === 'en';
  if (!confirm(en ? 'Delete this group workout and its schedule?' : 'Удалить эту групповую тренировку и её расписание?')) return;
  try {
    await api('delete_group_session', { id });
    await loadTrainerGroupsTab();
  } catch (err) {
    alert((en ? 'Delete error: ' : 'Ошибка удаления: ') + err.message);
  }
}

async function removeTrainerGroupBooking(bookingId) {
  const en = trLang() === 'en';
  if (!confirm(en ? 'Remove this client from the group workout?' : 'Снять клиента с этой групповой тренировки?')) return;
  try {
    await api('remove_group_booking', { booking_id: bookingId });
    await loadTrainerGroupsTab();
  } catch (err) {
    alert((en ? 'Error: ' : 'Ошибка: ') + err.message);
  }
}

async function loadTrainerGroupsTab() {
  renderGroupDaysButtons();
  const listEl = document.getElementById('trainer-groups-list');
  const occEl = document.getElementById('trainer-group-occurrences');
  if (!listEl || !occEl) return;
  const en = trLang() === 'en';
  const dayLabels = getDayLabels();

  listEl.innerHTML = `<div style="color:var(--muted); font-size:13px;">${en ? 'Loading groups...' : 'Загрузка групп...'}</div>`;
  occEl.innerHTML = '';

  const todayIso = formatDateLocal(new Date());
  const endObj = new Date();
  endObj.setDate(endObj.getDate() + 14);
  const endIso = formatDateLocal(endObj);

  try {
    const res = await api('get_group_sessions', { today: todayIso, end_date: endIso });
    const sessions = res.sessions || [];
    const bookings = res.bookings || [];
    const clientMap = new Map((res.clients || []).map(c => [Number(c.tg_id), c.name || (en ? 'Client' : 'Клиент')]));

    if (!sessions.length) {
      listEl.innerHTML = `<div style="color:var(--muted); font-size:13px; margin-bottom:12px;">${en ? 'No groups configured yet. Create one above.' : 'Группы пока не настроены. Создайте первую выше.'}</div>`;
    } else {
      const encodedMap = new Map(sessions.map(s => [s.id, encodeURIComponent(JSON.stringify(s))]));
      listEl.innerHTML = sessions.map(s => {
        const daysStr = (s.days_of_week || []).map(d => dayLabels[Number(d)] || d).join(', ');
        const statusBadge = s.is_active
          ? `<span style="color:var(--green); font-size:11px; font-weight:700;">● ${en ? 'Active' : 'Активна'}</span>`
          : `<span style="color:var(--amber); font-size:11px; font-weight:700;">⏸ ${en ? 'Paused' : 'На паузе'}</span>`;
        return `
          <div class="card">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
              <div>
                <div style="font-weight:700; font-size:14px;">${escapeHtml(s.title)}</div>
                <div style="font-size:12px; color:var(--muted); margin-top:3px;">
                  ${escapeHtml(daysStr)} • ${escapeHtml(s.start_time)} (${s.duration} ${en ? 'min' : 'мин'}) • ${en ? `up to ${s.max_participants}` : `до ${s.max_participants} чел.`}${getOnlineBadgeHtml(s.is_online)}
                </div>
              </div>
              ${statusBadge}
            </div>
            <div class="btn-row" style="margin-top:10px;">
              <button type="button" class="btn btn-sm btn-secondary" style="flex:1;" onclick='editGroupSessionForm(JSON.parse(decodeURIComponent("${encodedMap.get(s.id)}")))'>${en ? 'Edit' : 'Изменить'}</button>
              <button type="button" class="btn btn-sm btn-danger" onclick="deleteGroupSessionById('${s.id}')">${en ? 'Delete' : 'Удалить'}</button>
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
      occEl.innerHTML = `<div style="color:var(--muted); font-size:13px; text-align:center; padding:12px 0;">${en ? 'No active group dates in the next 2 weeks' : 'На ближайшие 2 недели активных групповых дат нет'}</div>`;
      return;
    }

    occEl.innerHTML = occurrences.map(({ gs, iso, dow, members }) => {
      const membersHtml = members.length
        ? members.map(m => `
            <div style="display:flex; justify-content:space-between; align-items:center; padding:5px 0; border-top:1px solid rgba(255,255,255,0.06); font-size:12px;">
              <span>• ${escapeHtml(clientMap.get(Number(m.client_tg_id)) || ('ID ' + m.client_tg_id))}</span>
              <button type="button" class="btn btn-sm btn-danger" style="padding:3px 8px; font-size:11px;" onclick="removeTrainerGroupBooking('${m.id}')">${en ? 'Remove' : 'Снять'}</button>
            </div>
          `).join('')
        : `<div style="font-size:12px; color:var(--muted); margin-top:6px;">${en ? 'No bookings yet' : 'Пока никто не записался'}</div>`;

      return `
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <div style="font-weight:700; font-size:14px;">${formatDateRu(iso)} (${dayLabels[dow]}) · ${escapeHtml(gs.start_time)}</div>
            <span style="font-size:12px; font-weight:700; color:var(--accent);">${members.length} / ${gs.max_participants}</span>
          </div>
          <div style="font-size:12px; color:var(--muted); margin-top:2px;">${escapeHtml(gs.title)}${getOnlineBadgeHtml(gs.is_online)}</div>
          ${membersHtml}
        </div>
      `;
    }).join('');
  } catch (err) {
    listEl.innerHTML = `<div style="color:var(--red); font-size:13px;">${en ? 'Load error: ' : 'Ошибка загрузки: '}${escapeHtml(err.message)}</div>`;
  }
}

function isTrainerSubActive() {
  if (!activeTrainer || activeTrainer.is_active === false) return false;
  if (isAdminUserFlag || activeTrainer.plan === 'unlimited') return true;
  if (!activeTrainer.subscription_until) return false;
  return new Date(activeTrainer.subscription_until).getTime() > Date.now();
}

function renderTrainerSubscriptionCard() {
  const titleEl = document.getElementById('tr-sub-title');
  const badgeEl = document.getElementById('tr-sub-badge');
  const descEl = document.getElementById('tr-sub-desc');
  const btnEl = document.getElementById('btn-buy-sub');
  if (!titleEl || !badgeEl || !descEl || !btnEl || !activeTrainer) return;

  const en = trLang() === 'en';
  titleEl.textContent = en ? 'Profitness Subscription' : 'Подписка Profitness';
  btnEl.textContent = en
    ? `⭐ Renew for 30 days (${proStarsPrice} Stars)`
    : `⭐ Продлить на 30 дней (${proStarsPrice} Stars)`;

  if (isAdminUserFlag || activeTrainer.plan === 'unlimited') {
    badgeEl.className = 'pass-pill ok';
    badgeEl.textContent = en ? 'Unlimited VIP' : 'Безлимит VIP';
    descEl.textContent = en
      ? 'Full access without expiration.'
      : 'Полный доступ ко всем функциям без срока действия.';
    btnEl.classList.add('hidden');
    return;
  }

  btnEl.classList.remove('hidden');
  const active = isTrainerSubActive();
  const untilStr = activeTrainer.subscription_until ? formatDateRu(activeTrainer.subscription_until.slice(0, 10)) : '';

  if (active) {
    const planLabel = activeTrainer.plan === 'trial' ? (en ? 'Trial' : 'Триал') : 'Pro';
    badgeEl.className = 'pass-pill ok';
    badgeEl.textContent = `${planLabel} • ${en ? 'Active' : 'Активна'}`;
    descEl.textContent = en
      ? `Active until ${untilStr}. Renew anytime — +30 days will be added to your current end date.`
      : `Доступ активен до ${untilStr}. При продлении +30 дней добавятся к текущей дате.`;
  } else {
    badgeEl.className = 'pass-pill zero';
    badgeEl.textContent = en ? 'Expired' : 'Истекла';
    descEl.textContent = en
      ? 'Subscription expired. Viewing schedule is available, but approving clients and creating bookings/groups is paused until renewal.'
      : 'Срок подписки истёк. Просмотр графика доступен, но одобрение клиентов и создание записей/групп приостановлены до продления.';
  }
}

async function buyTrainerSubscription() {
  const en = trLang() === 'en';
  const btn = document.getElementById('btn-buy-sub');
  if (btn) btn.disabled = true;

  try {
    const res = await api('create_subscription_invoice', {});
    if (!res.invoice_link) throw new Error('No invoice link');

    if (tg?.openInvoice) {
      tg.openInvoice(res.invoice_link, async (status) => {
        if (status === 'paid') {
          alert(en ? 'Payment successful! Updating subscription...' : 'Оплата прошла! Обновляем подписку...');
          await new Promise(r => setTimeout(r, 1500));
          await initApp();
          if (btn) btn.disabled = false;
        } else {
          if (btn) btn.disabled = false;
          if (status === 'failed') {
            alert(en ? 'Payment failed. Please try again.' : 'Оплата не прошла. Попробуйте ещё раз.');
          }
        }
      });
    } else {
      window.open(res.invoice_link, '_blank');
      if (btn) btn.disabled = false;
    }
  } catch (err) {
    if (btn) btn.disabled = false;
    alert((en ? 'Payment error: ' : 'Ошибка запуска оплаты: ') + err.message);
  }
}

let adminTrainersCache = [];

async function openAdminView() {
  if (!isAdminUserFlag) return;
  showView('view-admin');
  const totalsEl = document.getElementById('admin-totals-box');
  const listEl = document.getElementById('admin-trainers-list');
  totalsEl.innerHTML = `<div style="color:var(--muted); font-size:13px;">Загрузка статистики...</div>`;
  listEl.innerHTML = '';

  try {
    const res = await api('admin_get_dashboard', {});
    adminTrainersCache = res.trainers || [];
    const tot = res.totals || { trainers: 0, active_trainers: 0, approved_clients: 0, workouts: 0 };

    totalsEl.innerHTML = `
      <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:6px; text-align:center;">
        <div style="background:var(--bg); border:1px solid var(--border); border-radius:10px; padding:8px 4px;">
          <div style="font-size:18px; font-weight:700; color:var(--accent);">${tot.trainers}</div>
          <div style="font-size:10px; color:var(--muted);">Тренеров</div>
        </div>
        <div style="background:var(--bg); border:1px solid var(--border); border-radius:10px; padding:8px 4px;">
          <div style="font-size:18px; font-weight:700; color:var(--green);">${tot.active_trainers}</div>
          <div style="font-size:10px; color:var(--muted);">Активных</div>
        </div>
        <div style="background:var(--bg); border:1px solid var(--border); border-radius:10px; padding:8px 4px;">
          <div style="font-size:18px; font-weight:700; color:var(--text);">${tot.approved_clients}</div>
          <div style="font-size:10px; color:var(--muted);">Клиентов</div>
        </div>
        <div style="background:var(--bg); border:1px solid var(--border); border-radius:10px; padding:8px 4px;">
          <div style="font-size:18px; font-weight:700; color:var(--amber);">${tot.workouts}</div>
          <div style="font-size:10px; color:var(--muted);">Тренировок</div>
        </div>
      </div>
    `;

    renderAdminTrainersList();
  } catch (err) {
    totalsEl.innerHTML = `<div style="color:var(--red); font-size:13px;">Ошибка: ${escapeHtml(err.message)}</div>`;
  }
}

function closeAdminView() {
  showView('view-trainer');
}

function renderAdminTrainersList() {
  const listEl = document.getElementById('admin-trainers-list');
  const q = (document.getElementById('admin-search-input')?.value || '').trim().toLowerCase();

  const filtered = adminTrainersCache.filter(tr => {
    if (!q) return true;
    return String(tr.name || '').toLowerCase().includes(q)
      || String(tr.username || '').toLowerCase().includes(q)
      || String(tr.tg_id).includes(q);
  });

  if (!filtered.length) {
    listEl.innerHTML = `<div style="color:var(--muted); font-size:13px; text-align:center; padding:16px 0;">Тренеры не найдены</div>`;
    return;
  }

  listEl.innerHTML = filtered.map(tr => {
    const isUnlim = tr.plan === 'unlimited';
    const isActiveSub = isUnlim || (tr.is_active !== false && tr.subscription_until && new Date(tr.subscription_until).getTime() > Date.now());
    const untilText = isUnlim
      ? 'VIP безлимит'
      : (tr.subscription_until ? `до ${formatDateRu(tr.subscription_until.slice(0, 10))}` : 'нет даты');

    const pillClass = tr.is_active === false ? 'zero' : (isActiveSub ? 'ok' : 'low');
    const statusLabel = tr.is_active === false
      ? 'Заблокирован'
      : `${(tr.plan || 'trial').toUpperCase()} (${untilText})`;

    return `
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
          <div>
            <div style="font-weight:700; font-size:14px;">${escapeHtml(tr.name)} <span style="font-size:11px; color:var(--muted);">[${(tr.lang || 'ru').toUpperCase()}]</span></div>
            <div style="font-size:12px; color:var(--muted); margin-top:2px;">
              ${tr.username ? '@' + escapeHtml(tr.username) : 'ID: ' + tr.tg_id} • Клиентов: <b>${tr.clients_count}</b> • Занятий: <b>${tr.workouts_count}</b>
            </div>
            <span class="pass-pill ${pillClass}">${statusLabel}</span>
          </div>
          <a href="${getContactLink(tr)}" target="_blank" class="btn btn-sm btn-secondary">Чат</a>
        </div>

        <div style="display:grid; grid-template-columns: repeat(5, 1fr); gap:5px; margin-top:10px;">
          <button type="button" class="btn btn-sm btn-success" onclick="adminUpdateTrainer(${tr.tg_id}, 'add_days', 30)">+30 дн</button>
          <button type="button" class="btn btn-sm btn-primary" onclick="adminUpdateTrainer(${tr.tg_id}, 'add_days', 90)">+90 дн</button>
          <button type="button" class="btn btn-sm btn-secondary" onclick="adminUpdateTrainer(${tr.tg_id}, 'set_unlimited')">VIP</button>
          <button type="button" class="btn btn-sm btn-amber" onclick="adminUpdateTrainer(${tr.tg_id}, 'toggle_active')">${tr.is_active === false ? 'Разблок' : 'Блок'}</button>
          <button type="button" class="btn btn-sm btn-danger" onclick="adminUpdateTrainer(${tr.tg_id}, 'delete_trainer')">Удалить</button>
        </div>
      </div>
    `;
  }).join('');
}

async function adminUpdateTrainer(targetTgId, op, days = 30) {
  if (op === 'delete_trainer') {
    const tr = adminTrainersCache.find(item => Number(item.tg_id) === Number(targetTgId));
    const label = tr ? `${tr.name} (ID ${targetTgId})` : `ID ${targetTgId}`;
    if (!confirm(`Удалить кабинет тренера ${label}? Роль тренера сбросится, а данные кабинета будут удалены.`)) {
      return;
    }
  }

  try {
    await api('admin_update_trainer', {
      target_tg_id: targetTgId,
      op,
      days
    });
    await openAdminView();
  } catch (err) {
    alert('Ошибка обновления: ' + err.message);
  }
}
async function deleteMyTrainerAccount() {
  const en = trLang() === 'en';
  const step1 = en
    ? 'Delete your coach workspace? All clients, bookings, groups, and settings will be permanently erased.'
    : 'Удалить ваш кабинет тренера? Все клиенты, записи, группы и настройки будут безвозвратно удалены.';
  if (!confirm(step1)) return;

  const step2 = en
    ? 'Are you completely sure? This action cannot be undone.'
    : 'Вы точно уверены? Это действие нельзя отменить.';
  if (!confirm(step2)) return;

  const btn = document.getElementById('btn-delete-trainer-account');
  if (btn) btn.disabled = true;

  try {
    await api('delete_my_trainer_account', {});
    activeTrainer = null;
    isTrainerMode = false;
    await initApp();
  } catch (err) {
    if (btn) btn.disabled = false;
    alert((en ? 'Delete error: ' : 'Ошибка удаления: ') + err.message);
  }
}
