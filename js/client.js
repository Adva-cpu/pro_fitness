function updateReminderButtonLabel() {
  const btn = document.getElementById('client-reminder-btn');
  if (!btn) return;
  if (!clientRemindBeforeMin || clientRemindBeforeMin <= 0) {
    btn.textContent = t('remBadgeOff');
  } else {
    btn.textContent = t('remBadgeHours')(Math.round(clientRemindBeforeMin / 60));
  }
}

function renderClientPassCard() {
  const el = document.getElementById('client-pass-card');
  if (!el) return;
  const n = Number(clientSessionsLeft || 0);
  const hasPayInfo = activeTrainer?.payment_info && String(activeTrainer.payment_info).trim().length > 0;

  if (n === 0 && !hasPayInfo) {
    el.innerHTML = '';
    return;
  }

  const badgeColor = n === 0 ? 'var(--red)' : (n === 1 ? 'var(--amber)' : 'var(--green)');
  const label = n === 0 ? t('passZero') : t('passLeft')(n);

  el.innerHTML = `
    <div class="card" style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:11px 14px;">
      <div>
        <div style="font-size:11px; color:var(--muted);">${t('passTitle')}</div>
        <div style="font-size:14px; font-weight:700; color:${badgeColor}; margin-top:2px;">🎫 ${label}</div>
      </div>
      ${hasPayInfo ? `<button type="button" class="btn btn-sm btn-secondary" onclick="openPaymentInfoModal()">${t('passPayBtn')}</button>` : ''}
    </div>
  `;
}

function openPaymentInfoModal() {
  const info = escapeHtml(activeTrainer?.payment_info || '').replace(/\n/g, '<br>');
  openModal(t('passPayModalTitle'), `
    <div style="background:var(--bg); border:1px solid var(--border); border-radius:10px; padding:12px; font-size:14px; line-height:1.5; word-break:break-word;">
      ${info}
    </div>
  `);
}

function openReminderModal() {
  const options = [
    { min: 0, label: t('remOff') },
    { min: 60, label: t('rem1h') },
    { min: 120, label: t('rem2h') },
    { min: 180, label: t('rem3h') },
    { min: 1440, label: t('rem24h') }
  ];

  const html = `
    <p style="color:var(--muted); font-size:13px; margin-bottom:14px;">${t('remModalDesc')}</p>
    ${options.map(opt => {
      const isActive = Number(clientRemindBeforeMin) === opt.min;
      return `
        <button type="button" class="reminder-option ${isActive ? 'active' : ''}" onclick="saveClientReminder(${opt.min})">
          <span>${opt.label}</span>
          <span>${isActive ? '✓' : ''}</span>
        </button>
      `;
    }).join('')}
  `;
  openModal(t('remModalTitle'), html);
}

async function saveClientReminder(minutes) {
  try {
    await api('update_reminder_settings', {
      trainer_tg_id: activeTrainer.tg_id,
      remind_before_min: minutes,
      tz_offset_min: getClientTzOffsetMin()
    });
    clientRemindBeforeMin = minutes;
    updateReminderButtonLabel();
    closeModal();
  } catch (err) {
    alert((currentLang === 'en' ? 'Save error: ' : 'Ошибка сохранения: ') + err.message);
  }
}

async function refreshClientScreen() {
  const dates = getDatesWindow();
  const today = formatDateLocal(new Date());
  const res = await api('get_client_data', {
    trainer_tg_id: activeTrainer.tg_id,
    date: selectedDate,
    start_date: dates[0].iso,
    end_date: dates[dates.length - 1].iso,
    today
  });

  dayBookings = res.dayBookings || [];
  if (res.remind_before_min !== undefined) {
    clientRemindBeforeMin = res.remind_before_min;
    updateReminderButtonLabel();
  }
  if (res.sessions_left !== undefined) {
    clientSessionsLeft = Number(res.sessions_left || 0);
    renderClientPassCard();
  }

  renderDatesHtml('client-dates', dates, res.rangeBookings || [], refreshClientScreen);
  renderClientUpcoming(res.upcoming || []);
  renderClientSlots();
  await renderClientGroupsSection();
}

function canBookSlot(dateStr, timeStr) {
  const cfg = getTrainerConfig();
  const todayIso = formatDateLocal(new Date());
  if (!cfg.allow_same_day && dateStr <= todayIso) return false;
  if (dateStr < todayIso) return false;

  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const workoutDate = new Date(y, m - 1, d, hh, mm);
  const diffHours = (workoutDate - new Date()) / (1000 * 60 * 60);
  return diffHours >= cfg.min_booking_hours;
}

function canCancelBooking(dateStr, timeStr) {
  const cfg = getTrainerConfig();
  if (cfg.min_cancel_hours <= 0) return true;
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const workoutDate = new Date(y, m - 1, d, hh, mm);
  const diffHours = (workoutDate - new Date()) / (1000 * 60 * 60);
  return diffHours >= cfg.min_cancel_hours;
}

async function cancelClientBooking(id, date, time) {
  const cfg = getTrainerConfig();
  if (!canCancelBooking(date, time)) {
    alert(t('alertCancelTooLate')(cfg.min_cancel_hours));
    return refreshClientScreen();
  }
  if (!confirm(t('confirmCancel')(formatDateRu(date), time))) return;

  try {
    await api('client_cancel', {
      trainer_tg_id: activeTrainer.tg_id,
      booking_id: id
    });
    await refreshClientScreen();
  } catch (err) {
    if (err.message === 'CANCEL_TOO_LATE') {
      alert(t('alertCancelTooLate')(cfg.min_cancel_hours));
    } else {
      alert((currentLang === 'en' ? 'Cancel error: ' : 'Ошибка отмены: ') + err.message);
    }
    await refreshClientScreen();
  }
}

function getTrainerChatLink() {
  if (activeTrainer?.username && String(activeTrainer.username).trim()) {
    return `https://t.me/${String(activeTrainer.username).trim().replace(/^@/, '')}`;
  }
  return `tg://user?id=${activeTrainer.tg_id}`;
}

function getOnlineCallUrl() {
  const customUrl = String(activeTrainer?.online_meeting_url || '').trim();
  if (!customUrl) return getTrainerChatLink();
  return /^https?:\/\//i.test(customUrl) ? customUrl : `https://${customUrl}`;
}

function renderClientUpcoming(data) {
  const container = document.getElementById('client-my-bookings');
  if (!data || !data.length) {
    container.innerHTML = '';
    return;
  }

  const cfg = getTrainerConfig();
  const trainerUrl = getTrainerChatLink();
  const callUrl = getOnlineCallUrl();
  const en = currentLang === 'en';

  container.innerHTML = `<div class="section-title">${t('yourBookings')}</div>` + data.map(b => {
    const canCancel = canCancelBooking(b.date, b.start_time);
    const formatLabel = b.is_split ? t('splitWorkout') : t('personalWorkout');
    const onlineBadge = b.is_online
      ? ` • <span style="color:var(--green); font-weight:700;">🎥 ${en ? 'Online' : 'Онлайн'}</span>`
      : '';

    const cardStyle = b.is_split
      ? 'border: 1px solid rgba(34, 197, 94, 0.45); border-left: 4px solid var(--green); background: rgba(34, 197, 94, 0.08);'
      : 'border: 1px solid rgba(59, 130, 246, 0.45); border-left: 4px solid var(--accent); background: rgba(59, 130, 246, 0.09);';

    return `
      <div class="card" style="${cardStyle}">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
          <div>
            <div style="font-weight:700; font-size:15px; color:#fff;">${formatDateRu(b.date)} · ${b.start_time}</div>
            <div style="font-size:12px; color:${b.is_split ? 'var(--green)' : '#93c5fd'}; font-weight:500; margin-top:2px;">
              ${formatLabel} • ${b.duration} ${t('minShort')}${onlineBadge}
            </div>
          </div>
          ${!canCancel
            ? `<span style="font-size:11px; color:var(--amber); text-align:right; line-height:1.3;">${t('cancelLessHours')(cfg.min_cancel_hours)}</span>`
            : ''
          }
        </div>

        ${b.is_online ? `
          <div style="margin-top:10px;">
            <a href="${escapeHtml(callUrl)}" target="_blank" class="btn btn-sm btn-success" style="width:100%;">
              🎥 ${en ? 'Join video call' : 'Войти в видеозвонок'}
            </a>
          </div>
        ` : ''}

        <div class="btn-row" style="margin-top:10px;">
          <a href="${trainerUrl}" target="_blank" class="btn btn-sm btn-primary" style="flex:1;">
            ${t('messageTrainer')}
          </a>
          ${canCancel
            ? `<button class="btn btn-sm btn-secondary" onclick="openClientRescheduleModal('${b.id}', '${b.date}', '${b.start_time}')">${t('rescheduleBtn')}</button>
               <button class="btn btn-sm btn-danger" onclick="cancelClientBooking('${b.id}', '${b.date}', '${b.start_time}')">${t('cancelBtn')}</button>`
            : ''
          }
        </div>
      </div>
    `;
  }).join('');
}

function renderClientSlots() {
  const cfg = getTrainerConfig();
  document.getElementById('client-free-slots-title').textContent = t('freeSlotsTitle')(cfg.workout_duration);

  const allSlots = generateAllSlots();
  const freeSlots = allSlots.filter(slotTime => {
    if (!canBookSlot(selectedDate, slotTime)) return false;
    if (dayBookings.some(b => b.start_time === slotTime && b.is_mine)) return false;
    return !isSlotOverlapping(slotTime, cfg.workout_duration, dayBookings);
  });

  const grid = document.getElementById('client-slots');
  if (!freeSlots.length) {
    grid.innerHTML = `<div style="grid-column:1/-1; color:var(--muted); font-size:14px;">${t('noFreeSlots')}</div>`;
    return;
  }

  grid.innerHTML = freeSlots.map(slotTime => {
    const hasSplit = cfg.allow_split && dayBookings.some(b => b.start_time === slotTime && b.is_split && b.type === 'workout');
    return `
      <button class="slot-btn" style="${hasSplit ? 'border-color: var(--green); color: var(--green);' : ''}" onclick="confirmClientBooking('${slotTime}', ${hasSplit})">
        ${slotTime}${hasSplit ? `<div style="font-size:10px; font-weight:500;">${t('splitBadge')}</div>` : ''}
      </button>`;
  }).join('');
}

function confirmClientBooking(time, isJoiningSplit) {
  const cfg = getTrainerConfig();
  const endTime = minToTime(timeToMin(time) + cfg.workout_duration);
  const onlineMode = activeTrainer?.online_mode || 'offline_only';
  const en = currentLang === 'en';

  const venueSelectorHtml = onlineMode === 'both' ? `
    <div class="field-group" style="margin-bottom:14px;">
      <label class="field-label">${en ? 'Workout location' : 'Место проведения'}</label>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
        <button type="button" id="venue-btn-gym" class="btn btn-sm btn-primary" onclick="selectBookingVenue(false)">🏋️ ${en ? 'In gym' : 'В зале'}</button>
        <button type="button" id="venue-btn-online" class="btn btn-sm btn-secondary" onclick="selectBookingVenue(true)">🎥 ${en ? 'Online video' : 'Онлайн'}</button>
      </div>
    </div>
  ` : '';

  window.__pendingVenueOnline = onlineMode === 'online_only';

  if (isJoiningSplit) {
    openModal(t('modalSplitTitle')(formatDateRu(selectedDate)), `
      <p style="color:var(--muted); margin-bottom:14px;">
        ${t('modalSplitBody')(time, endTime)}
      </p>
      ${venueSelectorHtml}
      <button class="btn btn-success" onclick="createClientBooking('${time}', true, window.__pendingVenueOnline)">${t('btnJoinSplit')}</button>
    `);
  } else if (!cfg.allow_split) {
    openModal(t('modalBookTitle')(formatDateRu(selectedDate)), `
      <p style="color:var(--muted); margin-bottom:14px;">
        ${t('modalBookBody')(time, endTime)}
      </p>
      ${venueSelectorHtml}
      <button class="btn btn-primary" onclick="createClientBooking('${time}', false, window.__pendingVenueOnline)">
        ${t('btnBookSolo')}
      </button>
    `);
  } else {
    openModal(t('modalBookTitle')(formatDateRu(selectedDate)), `
      <p style="color:var(--muted); margin-bottom:14px;">
        ${t('modalBookBody')(time, endTime)}
      </p>
      ${venueSelectorHtml}
      <div style="display:flex; flex-direction:column; gap:10px;">
        <button class="btn btn-primary" onclick="createClientBooking('${time}', false, window.__pendingVenueOnline)">
          ${t('btnBookSolo')}
        </button>
        <button class="btn btn-secondary" style="border-color: var(--green); color: var(--green);" onclick="createClientBooking('${time}', true, window.__pendingVenueOnline)">
          ${t('btnBookSplit')}
        </button>
      </div>
    `);
  }
}

function selectBookingVenue(isOnline) {
  window.__pendingVenueOnline = Boolean(isOnline);
  const gymBtn = document.getElementById('venue-btn-gym');
  const onlineBtn = document.getElementById('venue-btn-online');
  if (gymBtn) {
    gymBtn.classList.toggle('btn-primary', !isOnline);
    gymBtn.classList.toggle('btn-secondary', isOnline);
  }
  if (onlineBtn) {
    onlineBtn.classList.toggle('btn-primary', isOnline);
    onlineBtn.classList.toggle('btn-secondary', !isOnline);
  }
}

async function createClientBooking(time, isSplit, isOnline = false) {
  if (!canBookSlot(selectedDate, time)) {
    closeModal();
    alert(t('alertBookTooLate'));
    return refreshClientScreen();
  }

  try {
    await api('client_book', {
      trainer_tg_id: activeTrainer.tg_id,
      date: selectedDate,
      start_time: time,
      is_split: isSplit,
      is_online: Boolean(isOnline),
      lang: currentLang
    });
    closeModal();
    await refreshClientScreen();
  } catch (err) {
    closeModal();
    if (err.message === 'SLOT_TAKEN') {
      alert(t('alertSlotTaken'));
    } else {
      alert((currentLang === 'en' ? 'Booking error: ' : 'Ошибка записи: ') + err.message);
    }
    await refreshClientScreen();
  }
}

let clientRescheduleTarget = null;

async function openClientRescheduleModal(bookingId, oldDate, oldTime) {
  const cfg = getTrainerConfig();
  if (!canCancelBooking(oldDate, oldTime)) {
    alert(t('alertCancelTooLate')(cfg.min_cancel_hours));
    return refreshClientScreen();
  }

  clientRescheduleTarget = { bookingId, oldDate, oldTime };
  const dates = getDatesWindow();
  const initialDate = dates.some(d => d.iso === oldDate) ? oldDate : dates[0].iso;

  openModal(t('rescheduleModalTitle'), `
    <p style="color:var(--muted); font-size:13px; margin-bottom:12px;">
      ${t('rescheduleFromLabel')(formatDateRu(oldDate), oldTime)}
    </p>
    <div class="field-group">
      <label class="field-label">${t('chooseDate')}</label>
      <select id="cl-resched-date" onchange="loadClientRescheduleSlots()">
        ${dates.map(d => `<option value="${d.iso}" ${d.iso === initialDate ? 'selected' : ''}>${formatDateRu(d.iso)} (${t('dow')[d.date.getDay()]})</option>`).join('')}
      </select>
    </div>
    <div class="field-group">
      <div id="cl-resched-slots" class="slots-grid"></div>
    </div>
  `);

  await loadClientRescheduleSlots();
}

async function loadClientRescheduleSlots() {
  if (!clientRescheduleTarget) return;
  const targetDate = document.getElementById('cl-resched-date').value;
  const container = document.getElementById('cl-resched-slots');
  const cfg = getTrainerConfig();
  container.innerHTML = `<div style="grid-column:1/-1; color:var(--muted); font-size:13px;">${t('loading')}</div>`;

  try {
    const res = await api('get_client_data', {
      trainer_tg_id: activeTrainer.tg_id,
      date: targetDate,
      start_date: targetDate,
      end_date: targetDate,
      today: formatDateLocal(new Date())
    });

    const bookingsForDay = res.dayBookings || [];
    const allSlots = generateAllSlots();
    const freeSlots = allSlots.filter(slotTime => {
      if (targetDate === clientRescheduleTarget.oldDate && slotTime === clientRescheduleTarget.oldTime) return false;
      if (!canBookSlot(targetDate, slotTime)) return false;
      if (bookingsForDay.some(b => b.start_time === slotTime && b.is_mine)) return false;
      return !isSlotOverlapping(slotTime, cfg.workout_duration, bookingsForDay);
    });

    if (!freeSlots.length) {
      container.innerHTML = `<div style="grid-column:1/-1; color:var(--muted); font-size:13px;">${t('noFreeSlots')}</div>`;
      return;
    }

    container.innerHTML = freeSlots.map(time => `
      <button type="button" class="slot-btn" onclick="submitClientReschedule('${targetDate}', '${time}')">${time}</button>
    `).join('');
  } catch (err) {
    container.innerHTML = `<div style="grid-column:1/-1; color:var(--red); font-size:13px;">${escapeHtml(err.message)}</div>`;
  }
}

async function submitClientReschedule(newDate, newTime) {
  if (!clientRescheduleTarget) return;
  const cfg = getTrainerConfig();
  if (!canBookSlot(newDate, newTime)) {
    alert(t('alertBookTooLate'));
    return;
  }

  try {
    await api('client_reschedule', {
      trainer_tg_id: activeTrainer.tg_id,
      booking_id: clientRescheduleTarget.bookingId,
      new_date: newDate,
      new_time: newTime
    });
    clientRescheduleTarget = null;
    selectedDate = newDate;
    closeModal();
    await refreshClientScreen();
  } catch (err) {
    if (err.message === 'CANCEL_TOO_LATE') {
      alert(t('alertCancelTooLate')(cfg.min_cancel_hours));
    } else if (err.message === 'SLOT_TAKEN') {
      alert(t('alertSlotTaken'));
    } else {
      alert((currentLang === 'en' ? 'Reschedule error: ' : 'Ошибка переноса: ') + err.message);
    }
    await loadClientRescheduleSlots();
  }
}

async function renderClientGroupsSection() {
  const sectionEl = document.getElementById('client-groups-section');
  const listEl = document.getElementById('client-groups-list');
  if (!sectionEl || !listEl || !activeTrainer) return;
  const en = currentLang === 'en';
  const callUrl = getOnlineCallUrl();

  try {
    const res = await api('get_client_groups', {
      trainer_tg_id: activeTrainer.tg_id,
      today: selectedDate,
      end_date: selectedDate
    });

    const dayGroups = res.occurrences || [];
    if (!dayGroups.length) {
      sectionEl.classList.add('hidden');
      listEl.innerHTML = '';
      return;
    }

    sectionEl.classList.remove('hidden');
    listEl.innerHTML = dayGroups.map(g => {
      const statusText = g.is_joined
        ? `<span style="color:var(--green); font-size:12px; font-weight:700;">✓ ${t('groupJoinedBadge')}</span>`
        : (g.spots_left <= 0
          ? `<span style="color:var(--red); font-size:12px; font-weight:700;">${t('groupFullBadge')}</span>`
          : `<span style="color:var(--muted); font-size:12px;">${t('groupSpotsLeft')(g.spots_left, g.max_participants)}</span>`);

      const onlineTag = g.is_online
        ? ` • <span style="color:var(--green); font-weight:700;">🎥 ${en ? 'Online' : 'Онлайн'}</span>`
        : '';

      const callBtn = (g.is_joined && g.is_online)
        ? `<a href="${escapeHtml(callUrl)}" target="_blank" class="btn btn-sm btn-success" style="margin-top:10px; margin-right:6px;">🎥 ${en ? 'Join call' : 'В звонок'}</a>`
        : '';

      const actionBtn = g.is_joined
        ? `${callBtn}<button type="button" class="btn btn-sm btn-danger" style="margin-top:10px;" onclick="leaveClientGroup('${g.my_booking_id}', '${escapeHtml(g.title)}', '${g.session_date}')">${t('groupLeaveBtn')}</button>`
        : (g.spots_left > 0
          ? `<button type="button" class="btn btn-sm btn-success" style="margin-top:10px;" onclick="joinClientGroup('${g.group_session_id}', '${g.session_date}')">${t('groupJoinBtn')}</button>`
          : '');

      return `
        <div class="card" style="border-left:4px solid var(--green);">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div style="font-weight:700; font-size:14px;">${escapeHtml(g.title)} · ${escapeHtml(g.start_time)}</div>
            ${statusText}
          </div>
          <div style="font-size:12px; color:var(--muted); margin-top:2px;">
            ${formatDateRu(g.session_date)} • ${g.duration} ${t('minShort')}${onlineTag}
          </div>
          ${actionBtn}
        </div>
      `;
    }).join('');
  } catch {
    sectionEl.classList.add('hidden');
  }
}

async function joinClientGroup(groupSessionId, sessionDate) {
  try {
    await api('client_book_group', {
      trainer_tg_id: activeTrainer.tg_id,
      group_session_id: groupSessionId,
      session_date: sessionDate
    });
    await refreshClientScreen();
  } catch (err) {
    alert((currentLang === 'en' ? 'Group booking error: ' : 'Ошибка записи в группу: ') + err.message);
    await refreshClientScreen();
  }
}

async function leaveClientGroup(bookingId, title, sessionDate) {
  if (!confirm(t('groupConfirmLeave')(title, formatDateRu(sessionDate)))) return;
  try {
    await api('client_cancel_group', {
      trainer_tg_id: activeTrainer.tg_id,
      booking_id: bookingId
    });
    await refreshClientScreen();
  } catch (err) {
    alert((currentLang === 'en' ? 'Cancel error: ' : 'Ошибка отмены: ') + err.message);
    await refreshClientScreen();
  }
}
