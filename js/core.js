const CONFIG = {
  BOT_USERNAME: 'Profitness_bot',
  API_URL: 'https://profitness.artem19890103.workers.dev'
};

const DEFAULT_TRAINER_SETTINGS = {
  work_start: '08:00',
  work_end: '22:00',
  step_min: 30,
  workout_duration: 60,
  min_booking_hours: 12,
  min_cancel_hours: 12,
  allow_same_day: false,
  allow_split: true
};

const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
  tg.setHeaderColor('#0d1017');
  tg.setBackgroundColor('#0d1017');
}

async function api(action, payload = {}) {
  const res = await fetch(CONFIG.API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action,
      initData: tg?.initData || '',
      ...payload
    })
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data;
}

const I18N = {
  ru: {
    loading: 'Загрузка...',
    onbSubtitle: 'Создайте свой кабинет тренера и получите личную ссылку для записи клиентов или откройте приложение по приглашению вашего тренера.',
    onbCreateTitle: 'Создать кабинет тренера',
    lblTrName: 'Ваше имя *',
    phTrName: 'Например: Артём Соколов',
    btnCreateTrainer: 'Создать кабинет и получить ссылку',
    onbClientHintTitle: 'Вы клиент тренера?',
    onbClientHintDesc: 'Чтобы записаться на тренировку, перейдите по персональной ссылке, которую отправил вам ваш тренер.',
    regTitle: 'Запись на тренировки',
    regTrainerPrefix: 'Тренер:',
    regSubtitle: 'Заполните короткую анкету, чтобы тренер одобрил доступ и учёл ваши особенности.',
    lblName: 'Имя и фамилия *',
    phName: 'Например: Алексей Иванов',
    lblGoals: 'Цели тренировок',
    phGoals: 'Похудение, набор массы, выносливость, спина...',
    lblContra: 'Особенности здоровья',
    phContra: 'Давление, сердце, грыжи, беременность или «нет»',
    lblInjuries: 'Травмы и операции',
    phInjuries: 'Колени, плечо, поясница (когда были) или «нет»',
    lblExperience: 'Спортивный опыт',
    phExperience: 'Чем занимались раньше, как давно тренировались в последний раз',
    btnSubmitReg: 'Отправить анкету и заявку',
    alertEnterName: 'Введите имя',
    pendingTitle: 'Заявка на рассмотрении',
    pendingDesc: 'Тренер скоро подтвердит ваш доступ. После этого здесь откроется расписание.',
    btnCheckStatus: 'Проверить статус',
    deletedTitle: 'Доступ ограничен',
    deletedDesc: 'Ваш доступ был закрыт тренером. Вы можете отправить повторный запрос на доступ.',
    btnReapply: 'Подать заявку повторно',
    clientHeader: 'Запись на тренировку',
    chooseDate: 'Выберите дату',
    freeSlotsTitle: (min) => `Свободное время (${min} мин)`,
    noFreeSlots: 'На этот день свободных окон нет.',
    splitBadge: 'сплит (1/2)',
    yourBookings: 'Ваши записи',
    splitWorkout: 'Сплит-тренировка',
    personalWorkout: 'Персональная',
    minShort: 'мин',
    cancelLessHours: (h) => `Отмена &lt;${h}ч<br>через тренера`,
    messageTrainer: 'Написать тренеру',
    cancelBtn: 'Отменить',
    rescheduleBtn: 'Перенести',
    rescheduleModalTitle: 'Перенос тренировки',
    rescheduleFromLabel: (dateRu, time) => `Текущее время: <b>${dateRu} в ${time}</b>. Выберите новую дату и свободное окно:`,
    rescheduleConfirmBtn: 'Подтвердить перенос',
    groupsSectionTitle: 'Групповые тренировки',
    groupSpotsLeft: (left, max) => `Свободно мест: ${left} из ${max}`,
    groupFullBadge: 'Мест нет',
    groupJoinedBadge: 'Вы записаны',
    groupJoinBtn: 'Записаться в группу',
    groupLeaveBtn: 'Отменить запись',
    groupConfirmLeave: (title, dateRu) => `Отменить запись в группе «${title}» на ${dateRu}?`,
    alertCancelTooLate: (h) => `Отменить тренировку можно не позднее чем за ${h} ч. Напишите тренеру напрямую.`,
    alertBookTooLate: 'Это время уже недоступно для записи по правилам расписания тренера.',
    confirmCancel: (dateRu, time) => `Отменить тренировку ${dateRu} в ${time}?`,
    modalSplitTitle: (dateRu) => `Сплит на ${dateRu}`,
    modalSplitBody: (time, endTime) => `На время <b>${time} – ${endTime}</b> уже записан один человек, готовый заниматься в паре.<br><br>Присоединиться к сплит-тренировке?`,
    btnJoinSplit: 'Записаться на сплит',
    modalBookTitle: (dateRu) => `Запись на ${dateRu}`,
    modalBookBody: (time, endTime) => `Время: <b>${time} – ${endTime}</b>. Выберите формат тренировки:`,
    btnBookSolo: 'Персональная (только я)',
    btnBookSplit: 'Готов на сплит (можно вдвоём)',
    alertSlotTaken: 'Это время только что заняли. Выберите другое.',
    defaultClientName: 'Клиент',
    remModalTitle: 'Напоминания о тренировках',
    remModalDesc: 'Бот заранее пришлёт сообщение в чат перед началом вашей тренировки.',
    remOff: 'Выключены',
    rem1h: 'За 1 час до тренировки',
    rem2h: 'За 2 часа до тренировки',
    rem3h: 'За 3 часа до тренировки',
    rem24h: 'За 24 часа (за сутки)',
    remBadgeOff: '🔕 Выкл',
    remBadgeHours: (h) => `🔔 ${h} ч`,
    passTitle: 'Ваш абонемент',
    passLeft: (n) => `Осталось занятий: ${n}`,
    passZero: 'Осталось 0 занятий',
    passPayBtn: 'Оплата и реквизиты',
    passPayModalTitle: 'Оплата тренировок',
    trHeader: 'Кабинет тренера',
    trTabSchedule: 'График',
    trTabBookings: 'Записи',
    trTabGroups: 'Группы',
    trTabReport: 'Отчёт',
    trTabClients: 'Клиенты',
    trTabSettings: 'Настройки',
    trCloseFullDay: 'Закрыть весь день',
    trPendingTitle: 'Новые заявки',
    trApprovedTitle: 'Активные клиенты',
    trGroupFormNew: 'Новая групповая тренировка',
    trGroupFormEdit: 'Редактировать группу',
    trGroupTitleLbl: 'Название группы',
    trGroupTitlePh: 'Например: Группа ОФП / Вечерняя',
    trGroupDaysLbl: 'Дни недели',
    trGroupTimeLbl: 'Время начала',
    trGroupDurationLbl: 'Длительность (мин)',
    trGroupMaxLbl: 'Макс. участников',
    trGroupStatusLbl: 'Статус расписания',
    trGroupActiveOpt: 'Активна (видна в нужные дни)',
    trGroupPausedOpt: 'На паузе',
    trGroupSaveBtn: 'Сохранить группу',
    trGroupResetBtn: 'Сброс',
    trGroupsListTitle: 'Настроенные группы',
    trGroupsOccTitle: 'Ближайшие групповые занятия и участники',
    trReportPeriodLbl: 'Период',
    trPeriodWeek: 'Текущая неделя',
    trPeriodMonth: 'Текущий месяц',
    trPeriodPrevMonth: 'Прошлый месяц',
    trReportByClient: 'По клиентам',
    trInviteTitle: 'Ссылка для записи ваших клиентов',
    trInviteDesc: 'Отправьте эту ссылку клиентам — они попадут сразу к вам на анкету и в ваше расписание.',
    trCopyInviteBtn: 'Скопировать ссылку',
    trParamsTitle: 'Параметры расписания',
    trSetNameLbl: 'Имя в профиле тренера',
    trSetStartLbl: 'Начало дня',
    trSetEndLbl: 'Конец дня',
    trSetStepLbl: 'Шаг сетки (мин)',
    trSetDurLbl: 'Длительность (мин)',
    trSetMinBookLbl: 'Запись минимум за (ч)',
    trSetMinCancelLbl: 'Отмена минимум за (ч)',
    trSetSplitLbl: 'Сплит-тренировки',
    trSplitYes: 'Разрешены',
    trSplitNo: 'Только персональные',
    trSetSameDayLbl: 'Запись день в день',
    trSameDayNo: 'Запрещена',
    trSameDayYes: 'Разрешена',
    trSetPaymentLbl: 'Реквизиты или ссылка для оплаты (видят клиенты)',
    trSetPaymentPh: 'Например: Перевод по СБП +7 999 000-00-00 или ссылка на оплату',
    trSaveSettingsBtn: 'Сохранить настройки',
    trSettingsSavedAlert: 'Настройки сохранены',
    dow: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
  },
  en: {
    loading: 'Loading...',
    onbSubtitle: 'Create your coach workspace and get a personal client invite link, or open the app via your coach invite link.',
    onbCreateTitle: 'Create coach workspace',
    lblTrName: 'Your name *',
    phTrName: 'For example: Alex Coach',
    btnCreateTrainer: 'Create workspace and get link',
    onbClientHintTitle: 'Are you a client?',
    onbClientHintDesc: 'To book workouts, open the personal invite link shared by your coach.',
    regTitle: 'Workout booking',
    regTrainerPrefix: 'Coach:',
    regSubtitle: 'Fill out a short form so the coach can approve your access and keep your needs in mind.',
    lblName: 'Full name *',
    phName: 'For example: Alex Smith',
    lblGoals: 'Training goals',
    phGoals: 'Weight loss, muscle gain, endurance, back health...',
    lblContra: 'Health conditions',
    phContra: 'Blood pressure, heart, herniated disc, pregnancy, or "none"',
    lblInjuries: 'Injuries and surgeries',
    phInjuries: 'Knees, shoulder, lower back (when they occurred), or "none"',
    lblExperience: 'Sports experience',
    phExperience: 'What you did before and when you last trained',
    btnSubmitReg: 'Submit form and request',
    alertEnterName: 'Please enter your name',
    pendingTitle: 'Request under review',
    pendingDesc: 'The coach will approve your access soon. Once approved, the schedule will appear here.',
    btnCheckStatus: 'Check status',
    deletedTitle: 'Access restricted',
    deletedDesc: 'Your access was closed by the coach. You can submit a new access request.',
    btnReapply: 'Request access again',
    clientHeader: 'Book a workout',
    chooseDate: 'Select a date',
    freeSlotsTitle: (min) => `Available slots (${min} min)`,
    noFreeSlots: 'No available slots for this day.',
    splitBadge: 'split (1/2)',
    yourBookings: 'Your bookings',
    splitWorkout: 'Split workout',
    personalWorkout: 'Personal',
    minShort: 'min',
    cancelLessHours: (h) => `Cancel &lt;${h}h<br>via coach`,
    messageTrainer: 'Message coach',
    cancelBtn: 'Cancel',
    rescheduleBtn: 'Reschedule',
    rescheduleModalTitle: 'Reschedule workout',
    rescheduleFromLabel: (dateRu, time) => `Current time: <b>${dateRu} at ${time}</b>. Select a new date and open slot:`,
    rescheduleConfirmBtn: 'Confirm reschedule',
    groupsSectionTitle: 'Group workouts',
    groupSpotsLeft: (left, max) => `Spots left: ${left} of ${max}`,
    groupFullBadge: 'Full',
    groupJoinedBadge: 'You are in',
    groupJoinBtn: 'Join group',
    groupLeaveBtn: 'Leave group',
    groupConfirmLeave: (title, dateRu) => `Leave group "${title}" on ${dateRu}?`,
    alertCancelTooLate: (h) => `Workouts can only be cancelled at least ${h}h in advance. Please message the coach directly.`,
    alertBookTooLate: 'This time slot is no longer bookable according to the coach schedule rules.',
    confirmCancel: (dateRu, time) => `Cancel workout on ${dateRu} at ${time}?`,
    modalSplitTitle: (dateRu) => `Split on ${dateRu}`,
    modalSplitBody: (time, endTime) => `One person is already booked for <b>${time} – ${endTime}</b> and is open to training together.<br><br>Join the split workout?`,
    btnJoinSplit: 'Join split workout',
    modalBookTitle: (dateRu) => `Book for ${dateRu}`,
    modalBookBody: (time, endTime) => `Time: <b>${time} – ${endTime}</b>. Choose a workout format:`,
    btnBookSolo: 'Personal (just me)',
    btnBookSplit: 'Open to split (up to 2 people)',
    alertSlotTaken: 'This slot was just booked. Please choose another time.',
    defaultClientName: 'Client',
    remModalTitle: 'Workout reminders',
    remModalDesc: 'The bot will send you a message before your scheduled workout starts.',
    remOff: 'Off',
    rem1h: '1 hour before',
    rem2h: '2 hours before',
    rem3h: '3 hours before',
    rem24h: '24 hours before',
    remBadgeOff: '🔕 Off',
    remBadgeHours: (h) => `🔔 ${h}h`,
    passTitle: 'Your workout pass',
    passLeft: (n) => `Sessions remaining: ${n}`,
    passZero: '0 sessions remaining',
    passPayBtn: 'Payment details',
    passPayModalTitle: 'Workout payment',
    trHeader: 'Coach workspace',
    trTabSchedule: 'Schedule',
    trTabBookings: 'Bookings',
    trTabGroups: 'Groups',
    trTabReport: 'Report',
    trTabClients: 'Clients',
    trTabSettings: 'Settings',
    trCloseFullDay: 'Close full day',
    trPendingTitle: 'Pending requests',
    trApprovedTitle: 'Active clients',
    trGroupFormNew: 'New group workout',
    trGroupFormEdit: 'Edit group',
    trGroupTitleLbl: 'Group title',
    trGroupTitlePh: 'For example: Conditioning / Evening group',
    trGroupDaysLbl: 'Days of week',
    trGroupTimeLbl: 'Start time',
    trGroupDurationLbl: 'Duration (min)',
    trGroupMaxLbl: 'Max participants',
    trGroupStatusLbl: 'Schedule status',
    trGroupActiveOpt: 'Active (shown on allowed days)',
    trGroupPausedOpt: 'Paused',
    trGroupSaveBtn: 'Save group',
    trGroupResetBtn: 'Reset',
    trGroupsListTitle: 'Configured groups',
    trGroupsOccTitle: 'Upcoming group sessions & roster',
    trReportPeriodLbl: 'Period',
    trPeriodWeek: 'Current week',
    trPeriodMonth: 'Current month',
    trPeriodPrevMonth: 'Previous month',
    trReportByClient: 'By client',
    trInviteTitle: 'Client invite link',
    trInviteDesc: 'Share this link with clients so they can submit their intake form and access your schedule.',
    trCopyInviteBtn: 'Copy link',
    trParamsTitle: 'Schedule settings',
    trSetNameLbl: 'Coach profile name',
    trSetStartLbl: 'Day start',
    trSetEndLbl: 'Day end',
    trSetStepLbl: 'Grid step (min)',
    trSetDurLbl: 'Duration (min)',
    trSetMinBookLbl: 'Min booking notice (h)',
    trSetMinCancelLbl: 'Min cancel notice (h)',
    trSetSplitLbl: 'Split workouts',
    trSplitYes: 'Allowed',
    trSplitNo: 'Personal only',
    trSetSameDayLbl: 'Same-day booking',
    trSameDayNo: 'Disabled',
    trSameDayYes: 'Allowed',
    trSetPaymentLbl: 'Payment details or link (shown to clients)',
    trSetPaymentPh: 'For example: bank transfer details or payment link',
    trSaveSettingsBtn: 'Save settings',
    trSettingsSavedAlert: 'Settings saved',
    dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  }
};

function getInitialLang() {
  const saved = localStorage.getItem('profitness_lang');
  if (saved === 'ru' || saved === 'en') return saved;
  const tgLang = tg?.initDataUnsafe?.user?.language_code || navigator.language || '';
  return String(tgLang).toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

let currentLang = getInitialLang();
const t = (key) => (I18N[currentLang] && I18N[currentLang][key]) || I18N.ru[key] || key;

let currentUser = null;
let activeTrainer = null;
let isTrainerMode = false;
let isAdminUserFlag = false;
let proStarsPrice = 350;
let clientRemindBeforeMin = 120;
let clientSessionsLeft = 0;
let selectedDate = formatDateLocal(new Date());
let dayBookings = [];
let allClients = [];

function getClientTzOffsetMin() {
  return -new Date().getTimezoneOffset();
}

function getTrainerConfig() {
  return {
    ...DEFAULT_TRAINER_SETTINGS,
    ...(activeTrainer || {}),
    step_min: Number(activeTrainer?.step_min) || DEFAULT_TRAINER_SETTINGS.step_min,
    workout_duration: Number(activeTrainer?.workout_duration) || DEFAULT_TRAINER_SETTINGS.workout_duration,
    min_booking_hours: Number(activeTrainer?.min_booking_hours ?? DEFAULT_TRAINER_SETTINGS.min_booking_hours),
    min_cancel_hours: Number(activeTrainer?.min_cancel_hours ?? DEFAULT_TRAINER_SETTINGS.min_cancel_hours),
    allow_same_day: Boolean(activeTrainer?.allow_same_day),
    allow_split: activeTrainer?.allow_split !== undefined ? Boolean(activeTrainer.allow_split) : DEFAULT_TRAINER_SETTINGS.allow_split
  };
}

function setTextIfExists(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function setPlaceholderIfExists(id, text) {
  const el = document.getElementById(id);
  if (el) el.placeholder = text;
}

function applyTranslations() {
  document.documentElement.lang = currentLang;
  const nextLabel = currentLang === 'ru' ? 'EN' : 'RU';
  document.querySelectorAll('.lang-toggle-btn').forEach(btn => { btn.textContent = nextLabel; });
const unitMin = currentLang === 'en' ? 'min' : 'мин';
const dayBtnsMap = {
  0: t('dow')[0],
  1: t('dow')[1],
  2: t('dow')[2],
  3: t('dow')[3],
  4: t('dow')[4],
  5: t('dow')[5],
  6: t('dow')[6]
};
  setTextIfExists('tr-danger-title', currentLang === 'en' ? 'Delete coach workspace' : 'Удаление кабинета тренера');
  setTextIfExists(
    'tr-danger-desc',
    currentLang === 'en'
      ? 'All your settings, clients, schedule, and groups will be permanently deleted. After that, you can open the app as a client via another coach invite link.'
      : 'Все ваши настройки, клиенты, расписание и группы будут удалены без возможности восстановления. После этого вы сможете зайти в приложение как клиент по ссылке другого тренера.'
  );
  setTextIfExists('btn-delete-trainer-account', currentLang === 'en' ? 'Delete coach workspace' : 'Удалить кабинет тренера');
  setTextIfExists('lbl-group-format', currentLang === 'en' ? 'Format' : 'Формат проведения');
setTextIfExists('opt-group-offline', currentLang === 'en' ? 'In gym' : 'В зале');
setTextIfExists('opt-group-online', currentLang === 'en' ? 'Online video' : 'Онлайн-видео');
setTextIfExists('lbl-set-online-mode', currentLang === 'en' ? 'Workout format' : 'Формат тренировок');
setTextIfExists('opt-mode-offline', currentLang === 'en' ? 'Gym only' : 'Только в зале');
setTextIfExists('opt-mode-online', currentLang === 'en' ? 'Online video only' : 'Только онлайн-видео');
setTextIfExists('opt-mode-both', currentLang === 'en' ? 'Gym or online (client choice)' : 'Зал и онлайн на выбор клиента');
setTextIfExists('lbl-set-meeting-url', currentLang === 'en' ? 'Video room link (optional)' : 'Ссылка на видеокомнату (необязательно)');
setPlaceholderIfExists(
  'set-online-meeting-url',
  currentLang === 'en'
    ? 'Zoom / Google Meet — if empty, call in Telegram chat'
    : 'Zoom / Google Meet / Телемост — если пусто, звонок в чате Telegram'
);
Object.entries(dayBtnsMap).forEach(([d, label]) => setTextIfExists(`grp-day-${d}`, label));

[45, 60, 75, 90].forEach(m => setTextIfExists(`opt-grp-dur-${m}`, `${m} ${unitMin}`));
[15, 30, 60].forEach(m => setTextIfExists(`opt-step-${m}`, `${m} ${unitMin}`));
[30, 45, 60, 90].forEach(m => setTextIfExists(`opt-dur-${m}`, `${m} ${unitMin}`));
  setTextIfExists('loading-text', t('loading'));
  setTextIfExists('onb-subtitle', t('onbSubtitle'));
  setTextIfExists('onb-create-title', t('onbCreateTitle'));
  setTextIfExists('lbl-tr-name', t('lblTrName'));
  setPlaceholderIfExists('onb-trainer-name', t('phTrName'));
  setTextIfExists('btn-create-trainer', t('btnCreateTrainer'));
  setTextIfExists('onb-client-hint-title', t('onbClientHintTitle'));
  setTextIfExists('onb-client-hint-desc', t('onbClientHintDesc'));

  setTextIfExists('reg-title', t('regTitle'));
  setTextIfExists('reg-subtitle', t('regSubtitle'));
  setTextIfExists('lbl-reg-name', t('lblName'));
  setPlaceholderIfExists('reg-name', t('phName'));
  setTextIfExists('lbl-reg-goals', t('lblGoals'));
  setPlaceholderIfExists('reg-goals', t('phGoals'));
  setTextIfExists('lbl-reg-contra', t('lblContra'));
  setPlaceholderIfExists('reg-contra', t('phContra'));
  setTextIfExists('lbl-reg-injuries', t('lblInjuries'));
  setPlaceholderIfExists('reg-injuries', t('phInjuries'));
  setTextIfExists('lbl-reg-experience', t('lblExperience'));
  setPlaceholderIfExists('reg-experience', t('phExperience'));
  setTextIfExists('btn-submit-reg', t('btnSubmitReg'));

  if (activeTrainer) {
    setTextIfExists('reg-trainer-caption', `${t('regTrainerPrefix')} ${activeTrainer.name}`);
    setTextIfExists('client-trainer-sub', `${t('regTrainerPrefix')} ${activeTrainer.name}`);
  }

  setTextIfExists('pending-title', t('pendingTitle'));
  setTextIfExists('pending-desc', t('pendingDesc'));
  setTextIfExists('btn-check-status', t('btnCheckStatus'));

  setTextIfExists('deleted-title', t('deletedTitle'));
  setTextIfExists('deleted-desc', t('deletedDesc'));
  setTextIfExists('btn-reapply', t('btnReapply'));

  setTextIfExists('client-header-title', t('clientHeader'));
  setTextIfExists('client-choose-date-title', t('chooseDate'));
  setTextIfExists('client-free-slots-title', t('freeSlotsTitle')(getTrainerConfig().workout_duration));
  setTextIfExists('client-groups-title', t('groupsSectionTitle'));

  setTextIfExists('trainer-header-title', t('trHeader'));
  setTextIfExists('tab-schedule', t('trTabSchedule'));
  setTextIfExists('tab-all-bookings', t('trTabBookings'));
  setTextIfExists('tab-groups', t('trTabGroups'));
  setTextIfExists('tab-report', t('trTabReport'));
  setTextIfExists('tab-clients-label', t('trTabClients'));
  setTextIfExists('tab-settings', t('trTabSettings'));
  setTextIfExists('btn-close-full-day', t('trCloseFullDay'));
  setTextIfExists('tr-pending-title', t('trPendingTitle'));
  setTextIfExists('tr-approved-title', t('trApprovedTitle'));

  const editIdVal = document.getElementById('group-edit-id')?.value?.trim();
  setTextIfExists('group-form-title', editIdVal ? t('trGroupFormEdit') : t('trGroupFormNew'));
  setTextIfExists('lbl-group-title', t('trGroupTitleLbl'));
  setPlaceholderIfExists('group-title', t('trGroupTitlePh'));
  setTextIfExists('lbl-group-days', t('trGroupDaysLbl'));
  setTextIfExists('lbl-group-time', t('trGroupTimeLbl'));
  setTextIfExists('lbl-group-duration', t('trGroupDurationLbl'));
  setTextIfExists('lbl-group-max', t('trGroupMaxLbl'));
  setTextIfExists('lbl-group-status', t('trGroupStatusLbl'));
  setTextIfExists('opt-group-active', t('trGroupActiveOpt'));
  setTextIfExists('opt-group-paused', t('trGroupPausedOpt'));
  setTextIfExists('btn-save-group', t('trGroupSaveBtn'));
  setTextIfExists('btn-reset-group', t('trGroupResetBtn'));
  setTextIfExists('tr-groups-list-title', t('trGroupsListTitle'));
  setTextIfExists('tr-groups-occ-title', t('trGroupsOccTitle'));

  setTextIfExists('lbl-report-period', t('trReportPeriodLbl'));
  setTextIfExists('opt-period-week', t('trPeriodWeek'));
  setTextIfExists('opt-period-month', t('trPeriodMonth'));
  setTextIfExists('opt-period-prev-month', t('trPeriodPrevMonth'));
  setTextIfExists('tr-report-clients-title', t('trReportByClient'));

  setTextIfExists('tr-invite-title', t('trInviteTitle'));
  setTextIfExists('tr-invite-desc', t('trInviteDesc'));
  setTextIfExists('btn-copy-invite', t('trCopyInviteBtn'));
  setTextIfExists('tr-params-title', t('trParamsTitle'));
  setTextIfExists('lbl-set-name', t('trSetNameLbl'));
  setTextIfExists('lbl-set-start', t('trSetStartLbl'));
  setTextIfExists('lbl-set-end', t('trSetEndLbl'));
  setTextIfExists('lbl-set-step', t('trSetStepLbl'));
  setTextIfExists('lbl-set-dur', t('trSetDurLbl'));
  setTextIfExists('lbl-set-min-book', t('trSetMinBookLbl'));
  setTextIfExists('lbl-set-min-cancel', t('trSetMinCancelLbl'));
  setTextIfExists('lbl-set-split', t('trSetSplitLbl'));
  setTextIfExists('opt-split-yes', t('trSplitYes'));
  setTextIfExists('opt-split-no', t('trSplitNo'));
  setTextIfExists('lbl-set-sameday', t('trSetSameDayLbl'));
  setTextIfExists('opt-sameday-no', t('trSameDayNo'));
  setTextIfExists('opt-sameday-yes', t('trSameDayYes'));
  setTextIfExists('lbl-set-payment', t('trSetPaymentLbl'));
  setPlaceholderIfExists('set-payment-info', t('trSetPaymentPh'));
  setTextIfExists('btn-save-settings', t('trSaveSettingsBtn'));

  if (typeof updateReminderButtonLabel === 'function') updateReminderButtonLabel();
  if (typeof renderClientPassCard === 'function') renderClientPassCard();
}

async function toggleLang() {
  currentLang = currentLang === 'ru' ? 'en' : 'ru';
  localStorage.setItem('profitness_lang', currentLang);
  applyTranslations();

  if (isTrainerMode && activeTrainer) {
    activeTrainer.lang = currentLang;
    const nameVal = document.getElementById('set-trainer-name')?.value?.trim() || activeTrainer.name;
    const cfg = getTrainerConfig();
    api('update_trainer_settings', {
      online_mode: document.getElementById('set-online-mode')?.value || activeTrainer.online_mode || 'offline_only',
      online_meeting_url: (document.getElementById('set-online-meeting-url')?.value ?? activeTrainer.online_meeting_url ?? '').trim(),
      name: nameVal,
      work_start: document.getElementById('set-work-start')?.value || cfg.work_start,
      work_end: document.getElementById('set-work-end')?.value || cfg.work_end,
      step_min: Number(document.getElementById('set-step-min')?.value) || cfg.step_min,
      workout_duration: Number(document.getElementById('set-workout-duration')?.value) || cfg.workout_duration,
      min_booking_hours: Math.max(0, Number(document.getElementById('set-min-hours')?.value) ?? cfg.min_booking_hours),
      min_cancel_hours: Math.max(0, Number(document.getElementById('set-min-cancel-hours')?.value) ?? cfg.min_cancel_hours),
      allow_split: document.getElementById('set-allow-split')?.value ? document.getElementById('set-allow-split').value === 'true' : cfg.allow_split,
      allow_same_day: document.getElementById('set-allow-same-day')?.value ? document.getElementById('set-allow-same-day').value === 'true' : cfg.allow_same_day,
      payment_info: (document.getElementById('set-payment-info')?.value ?? activeTrainer.payment_info ?? '').trim(),
      tz_offset_min: getClientTzOffsetMin(),
      lang: currentLang
    }).catch(() => {});

    if (!document.getElementById('view-trainer').classList.contains('hidden')) {
      if (typeof refreshTrainerScreen === 'function') await refreshTrainerScreen();
      if (!document.getElementById('trainer-groups-tab').classList.contains('hidden') && typeof loadTrainerGroupsTab === 'function') {
        await loadTrainerGroupsTab();
      }
      if (!document.getElementById('trainer-report-tab').classList.contains('hidden') && typeof loadTrainerReport === 'function') {
        await loadTrainerReport();
      }
    }
    return;
  }

  if (!isTrainerMode && activeTrainer) {
    await api('update_client_lang', { trainer_tg_id: activeTrainer.tg_id, lang: currentLang }).catch(() => {});
  }

  if (!document.getElementById('view-client').classList.contains('hidden') && typeof refreshClientScreen === 'function') {
    await refreshClientScreen();
  }
}

function extractStartParam() {
  const raw = tg?.initDataUnsafe?.start_param
    || new URLSearchParams(window.location.search).get('tgWebAppStartParam')
    || new URLSearchParams(window.location.search).get('startapp')
    || '';
  const match = String(raw).match(/tr_(\d+)/);
  return match ? Number(match[1]) : null;
}

function formatDateLocal(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDateRu(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-');
  return `${d}.${m}.${y}`;
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getContactLink(user) {
  if (!user) return '#';
  if (user.username) return `https://t.me/${String(user.username).replace(/^@/, '')}`;
  return `tg://user?id=${user.tg_id}`;
}

function timeToMin(t) {
  const [h, m] = String(t).split(':').map(Number);
  return h * 60 + m;
}

function minToTime(min) {
  const h = String(Math.floor(min / 60)).padStart(2, '0');
  const m = String(min % 60).padStart(2, '0');
  return `${h}:${m}`;
}

function generateAllSlots() {
  const cfg = getTrainerConfig();
  const slots = [];
  const start = timeToMin(cfg.work_start);
  const end = timeToMin(cfg.work_end);
  for (let m = start; m < end; m += cfg.step_min) {
    slots.push(minToTime(m));
  }
  return slots;
}

function isSlotOverlapping(slotTime, durationMin, bookings) {
  const cfg = getTrainerConfig();
  const candStart = timeToMin(slotTime);
  const candEnd = candStart + durationMin;
  const workEnd = timeToMin(cfg.work_end);

  if (candEnd > workEnd) return true;

  const exactBookings = bookings.filter(b => b.start_time === slotTime);
  if (cfg.allow_split && exactBookings.length === 1 && exactBookings[0].is_split && exactBookings[0].type === 'workout') {
    return false;
  }

  return bookings.some(b => {
    const bStart = timeToMin(b.start_time);
    const bEnd = bStart + b.duration;
    return candStart < bEnd && candEnd > bStart;
  });
}

function showView(id) {
  ['view-loading', 'view-auth-error', 'view-onboarding', 'view-register', 'view-pending', 'view-deleted', 'view-client', 'view-trainer', 'view-admin']
    .forEach(v => document.getElementById(v)?.classList.add('hidden'));
  document.getElementById(id).classList.remove('hidden');
}

async function initApp() {
  currentUser = tg?.initDataUnsafe?.user || null;
  applyTranslations();

  if (!tg?.initData) {
    showView('view-auth-error');
    return;
  }

  showView('view-loading');
  const startTrainerId = extractStartParam();

  try {
    const res = await api('bootstrap', { start_trainer_id: startTrainerId });

    if (res.mode === 'not_found') {
      alert('Тренер по этой ссылке не найден или неактивен.');
      showView('view-onboarding');
      return;
    }

    if (res.mode === 'client') {
      activeTrainer = res.trainer;
      isTrainerMode = false;
      applyTranslations();

      const clientRow = res.client;
      if (!clientRow) {
        document.getElementById('reg-name').value = [currentUser?.first_name, currentUser?.last_name].filter(Boolean).join(' ');
        showView('view-register');
        return;
      }
      if (clientRow.status === 'pending') return showView('view-pending');
      if (clientRow.status === 'deleted') return showView('view-deleted');

      clientRemindBeforeMin = clientRow.remind_before_min ?? 120;
      clientSessionsLeft = Number(clientRow.sessions_left || 0);
      updateReminderButtonLabel();
      renderClientPassCard();

      if (clientRow.lang !== currentLang) {
        api('update_client_lang', { trainer_tg_id: activeTrainer.tg_id, lang: currentLang }).catch(() => {});
      }
      if (Number(clientRow.tz_offset_min) !== getClientTzOffsetMin()) {
        api('update_reminder_settings', {
          trainer_tg_id: activeTrainer.tg_id,
          remind_before_min: clientRemindBeforeMin,
          tz_offset_min: getClientTzOffsetMin()
        }).catch(() => {});
      }

      const cfg = getTrainerConfig();
      const startDateObj = new Date();
      if (!cfg.allow_same_day) startDateObj.setDate(startDateObj.getDate() + 1);
      selectedDate = formatDateLocal(startDateObj);

      document.getElementById('client-name-badge').textContent = clientRow.name;
      showView('view-client');
      await refreshClientScreen();
      return;
    }

    if (res.mode === 'trainer') {
      isAdminUserFlag = Boolean(res.is_admin);
      if (res.stars_price) proStarsPrice = Number(res.stars_price);
      document.getElementById('btn-open-admin')?.classList.toggle('hidden', !isAdminUserFlag);
      activeTrainer = res.trainer;
      isTrainerMode = true;
      if (!localStorage.getItem('profitness_lang') && (res.trainer.lang === 'ru' || res.trainer.lang === 'en')) {
        currentLang = res.trainer.lang;
        localStorage.setItem('profitness_lang', currentLang);
      }
      applyTranslations();
      selectedDate = formatDateLocal(new Date());
      document.getElementById('trainer-header-badge').textContent = res.trainer.name;
      fillTrainerSettingsForm();
      showView('view-trainer');
      await refreshTrainerScreen();
      return;
    }

    document.getElementById('onb-trainer-name').value = [currentUser?.first_name, currentUser?.last_name].filter(Boolean).join(' ');
    showView('view-onboarding');
  } catch (err) {
    alert('Ошибка загрузки: ' + err.message);
  }
}

async function createTrainerAccount() {
  const name = document.getElementById('onb-trainer-name').value.trim();
  if (!name) return alert(t('alertEnterName'));

  try {
    const res = await api('create_trainer', {
      name,
      lang: currentLang,
      tz_offset_min: getClientTzOffsetMin()
    });
    isAdminUserFlag = Boolean(res.is_admin);
    if (res.stars_price) proStarsPrice = Number(res.stars_price);
    document.getElementById('btn-open-admin')?.classList.toggle('hidden', !isAdminUserFlag);
    activeTrainer = res.trainer;
    isTrainerMode = true;
    applyTranslations();
    selectedDate = formatDateLocal(new Date());
    document.getElementById('trainer-header-badge').textContent = res.trainer.name;
    fillTrainerSettingsForm();
    showView('view-trainer');
    switchTrainerTab('settings');
    await refreshTrainerScreen();
  } catch (err) {
    alert('Ошибка создания кабинета: ' + err.message);
  }
}

async function submitRegistration() {
  const name = document.getElementById('reg-name').value.trim();
  if (!name) return alert(t('alertEnterName'));

  try {
    await api('register_client', {
      trainer_tg_id: activeTrainer.tg_id,
      lang: currentLang,
      tz_offset_min: getClientTzOffsetMin(),
      name,
      goals: document.getElementById('reg-goals').value.trim(),
      contraindications: document.getElementById('reg-contra').value.trim(),
      injuries: document.getElementById('reg-injuries').value.trim(),
      experience: document.getElementById('reg-experience').value.trim()
    });
    showView('view-pending');
  } catch (err) {
    alert('Ошибка отправки заявки: ' + err.message);
  }
}

async function reapplyRegistration() {
  const name = [currentUser?.first_name, currentUser?.last_name].filter(Boolean).join(' ') || t('defaultClientName');
  try {
    await api('register_client', {
      trainer_tg_id: activeTrainer.tg_id,
      lang: currentLang,
      tz_offset_min: getClientTzOffsetMin(),
      name
    });
    showView('view-pending');
  } catch (err) {
    alert('Ошибка: ' + err.message);
  }
}

function getDatesWindow() {
  const cfg = getTrainerConfig();
  const dates = [];
  const today = new Date();
  const startOffset = isTrainerMode ? 0 : (cfg.allow_same_day ? 0 : 1);
  for (let i = startOffset; i < startOffset + 14; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    dates.push({ date: d, iso: formatDateLocal(d) });
  }
  return dates;
}

function renderDatesHtml(containerId, dates, rangeBookings, onSelectCallback) {
  const el = document.getElementById(containerId);
  const cfg = getTrainerConfig();
  const daysNames = t('dow');
  const allSlots = generateAllSlots();

  el.innerHTML = dates.map(({ date: d, iso }) => {
    const active = iso === selectedDate ? 'active' : '';
    const dayItems = rangeBookings.filter(b => b.date === iso);
    let extraClass = '';
    let dotsHtml = '<div class="date-dots"></div>';

    if (isTrainerMode) {
      const workoutTimes = new Set(dayItems.filter(b => b.type === 'workout').map(b => b.start_time));
      const hasFree = allSlots.some(slotTime => !isSlotOverlapping(slotTime, cfg.step_min, dayItems));

      if (workoutTimes.size > 0) {
        const dots = Array.from(workoutTimes).slice(0, 5).map(slotTime => {
          const isSp = dayItems.some(b => b.start_time === slotTime && b.is_split);
          return `<span class="date-dot ${isSp ? 'split' : ''}"></span>`;
        }).join('');
        dotsHtml = `<div class="date-dots">${dots}</div>`;
      } else if (!hasFree && dayItems.length > 0) {
        dotsHtml = `<div class="date-dots"><span class="date-dot off"></span></div>`;
      }
    } else {
      const freeSlots = allSlots.filter(slotTime => {
        if (!canBookSlot(iso, slotTime)) return false;
        if (dayItems.some(b => b.start_time === slotTime && b.is_mine)) return false;
        return !isSlotOverlapping(slotTime, cfg.workout_duration, dayItems);
      });
      if (freeSlots.length === 0) extraClass = 'no-slots';
    }

    return `
      <div class="date-chip ${active} ${extraClass}" data-date="${iso}">
        <div class="dow">${daysNames[d.getDay()]}</div>
        <div class="day">${d.getDate()}</div>
        ${dotsHtml}
      </div>`;
  }).join('');

  el.querySelectorAll('.date-chip').forEach(chip => {
    chip.onclick = () => {
      selectedDate = chip.dataset.date;
      el.querySelectorAll('.date-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      onSelectCallback();
    };
  });
}

function openModal(title, html) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = html;
  document.getElementById('modal-overlay').classList.add('open');
}

function closeModal(e) {
  if (!e || e.target.id === 'modal-overlay') {
    document.getElementById('modal-overlay').classList.remove('open');
  }
}

function refreshCurrentView() {
  if (document.getElementById('modal-overlay').classList.contains('open')) return;
  if (!activeTrainer) return;

  if (isTrainerMode && !document.getElementById('view-trainer').classList.contains('hidden')) {
    refreshTrainerScreen();
    if (!document.getElementById('trainer-all-bookings-tab').classList.contains('hidden')) {
      loadAllUpcomingBookings();
    }
  } else if (!isTrainerMode && !document.getElementById('view-client').classList.contains('hidden')) {
    refreshClientScreen();
  } else if (!isTrainerMode && !document.getElementById('view-pending').classList.contains('hidden')) {
    initApp();
  }
}

setInterval(refreshCurrentView, 25000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshCurrentView();
});

initApp();
