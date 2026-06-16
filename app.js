// =============================================
// STATE & STORAGE
// =============================================
const STORAGE_KEY_EVENTS     = 'myplanner_events';
const STORAGE_KEY_CATEGORIES = 'myplanner_categories';

const PALETTE = [
  '#7c6cff','#5b4ef5','#ff6b9d','#ff4f6d',
  '#ffb347','#f7c94b','#4cd964','#30d5c8',
  '#5ac8fa','#007aff','#d17fff','#ff6868',
];

const DEFAULT_CATEGORIES = [
  { id: 'study',    name: 'Study',    color: '#7c6cff' },
  { id: 'work',     name: 'Work',     color: '#5ac8fa' },
  { id: 'gym',      name: 'Gym',      color: '#4cd964' },
  { id: 'personal', name: 'Personal', color: '#ffb347' },
];

let state = {
  view: 'day',
  selectedDate: todayStr(),
  monthYear: { year: new Date().getFullYear(), month: new Date().getMonth() },
  panelDate: null,
  events: loadJSON(STORAGE_KEY_EVENTS, {}),
  categories: loadJSON(STORAGE_KEY_CATEGORIES, DEFAULT_CATEGORIES),
  editingEventId: null,
  editingDate: null,
  editingCatId: null,
  selectedCatColor: PALETTE[0],
};

function todayStr() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`;
}
function loadJSON(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
}
function saveJSON(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}
function uuid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// =============================================
// UTILITIES
// =============================================
function parseDate(str) {
  const [y,m,d] = str.split('-').map(Number);
  return new Date(y, m-1, d);
}
function toDateStr(y, m, d) {
  return `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
}
function formatDate(str) {
  const d = parseDate(str);
  return d.toLocaleDateString('en-GB', { day:'numeric', month:'long', year:'numeric' });
}
function formatWeekday(str) {
  const d = parseDate(str);
  return d.toLocaleDateString('en-GB', { weekday:'long' });
}
function formatMonthYear(year, month) {
  return new Date(year, month, 1).toLocaleDateString('en-GB', { month:'long', year:'numeric' });
}
function timeToMinutes(t) {
  const [h,m] = t.split(':').map(Number);
  return h * 60 + m;
}
function minutesToTime(m) {
  const h = Math.floor(m/60), mm = m%60;
  return `${String(h).padStart(2,'0')}:${String(mm).padStart(2,'0')}`;
}
function formatTime12(t) {
  let [h, m] = t.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2,'0')} ${ampm}`;
}
function hexToRgba(hex, a) {
  const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
  return `rgba(${r},${g},${b},${a})`;
}
function getCategoryById(id) {
  return state.categories.find(c => c.id === id) || { name: 'Other', color: '#9ea4c4' };
}
function getEventsForDate(date) {
  return (state.events[date] || []).slice().sort((a,b) => timeToMinutes(a.start) - timeToMinutes(b.start));
}

// =============================================
// DOM ELEMENTS
// =============================================
const $ = id => document.getElementById(id);
const sidebar         = $('sidebar');
const hamburger       = $('hamburger');
const miniWeek        = $('miniWeek');
const categoryList    = $('categoryList');
const addCatBtn       = $('addCategoryBtn');
const statTotal       = $('statTotal');
const statHours       = $('statHours');
const topbarDate      = $('topbarDate');
const topbarWeekday   = $('topbarWeekday');
const prevDay         = $('prevDay');
const nextDay         = $('nextDay');
const todayBtn        = $('todayBtn');
const addEventBtn     = $('addEventBtn');
const timeline        = $('timeline');
const timeLine        = $('currentTimeLine');
const dayView         = $('dayView');
const monthView       = $('monthView');
const monthTitle      = $('monthTitle');
const monthWeekdays   = $('monthWeekdays');
const monthGrid       = $('monthGrid');
const dayDetailPanel  = $('dayDetailPanel');
const dayDetailDate   = $('dayDetailDate');
const dayDetailCount  = $('dayDetailCount');
const dayDetailEvents = $('dayDetailEvents');
const dayDetailAddBtn = $('dayDetailAddBtn');
const switchToDayBtn  = $('switchToDayBtn');
const viewDayBtn      = $('viewDay');
const viewMonthBtn    = $('viewMonth');

// Event modal
const modalOverlay  = $('modalOverlay');
const modalTitle    = $('modalTitle');
const modalForm     = $('modalForm');
const modalClose    = $('modalClose');
const eventTitle    = $('eventTitle');
const eventStart    = $('eventStart');
const eventEnd      = $('eventEnd');
const eventCategory = $('eventCategory');
const eventNote     = $('eventNote');
const deleteBtn     = $('deleteEventBtn');
const cancelBtn     = $('cancelBtn');

// Category modal
const catModalOverlay = $('catModalOverlay');
const catModalClose   = $('catModalClose');
const catForm         = $('catForm');
const catName         = $('catName');
const catCancelBtn    = $('catCancelBtn');
const colorPicker     = $('colorPicker');

// =============================================
// VIEW SWITCHING
// =============================================
function setView(view) {
  state.view = view;
  if (view === 'day') {
    dayView.classList.remove('hidden');
    monthView.classList.add('hidden');
    viewDayBtn.classList.add('active');
    viewMonthBtn.classList.remove('active');
    const d = parseDate(state.selectedDate);
    state.monthYear = { year: d.getFullYear(), month: d.getMonth() };
  } else {
    dayView.classList.add('hidden');
    monthView.classList.remove('hidden');
    viewMonthBtn.classList.add('active');
    viewDayBtn.classList.remove('active');
    const d = parseDate(state.selectedDate);
    state.monthYear = { year: d.getFullYear(), month: d.getMonth() };
    state.panelDate = state.selectedDate;
  }
  renderAll();
}

viewDayBtn.addEventListener('click',   () => setView('day'));
viewMonthBtn.addEventListener('click', () => setView('month'));

// =============================================
// RENDER SIDEBAR
// =============================================
function renderMiniWeek() {
  const today    = todayStr();
  const selected = parseDate(state.selectedDate);
  const startOfWeek = new Date(selected);
  startOfWeek.setDate(selected.getDate() - selected.getDay());

  miniWeek.innerHTML = '';
  const dayLabels = ['S','M','T','W','T','F','S'];
  for (let i = 0; i < 7; i++) {
    const d  = new Date(startOfWeek);
    d.setDate(startOfWeek.getDate() + i);
    const ds = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const hasEvents = (state.events[ds] || []).length > 0;
    const isToday   = ds === today;
    const isSelected= ds === state.selectedDate;

    const el = document.createElement('div');
    el.className = 'mini-day'
      + (isSelected  ? ' active'     : '')
      + (isToday     ? ' today'      : '')
      + (hasEvents   ? ' has-events' : '');
    el.innerHTML = `
      <span class="mini-day-label">${dayLabels[d.getDay()]}</span>
      <span class="mini-day-num">${d.getDate()}</span>
      <div class="mini-day-dot"></div>
    `;
    el.addEventListener('click', () => {
      state.selectedDate = ds;
      if (state.view === 'month') {
        state.panelDate = ds;
        const pd = parseDate(ds);
        state.monthYear = { year: pd.getFullYear(), month: pd.getMonth() };
        renderAll();
        renderDayDetailPanel(ds);
      } else {
        renderAll();
      }
    });
    miniWeek.appendChild(el);
  }
}

function renderCategories() {
  categoryList.innerHTML = '';
  state.categories.forEach(cat => {
    const count = Object.values(state.events).flat().filter(e => e.category === cat.id).length;
    const li = document.createElement('li');
    li.className = 'category-item';
    li.innerHTML = `
      <div class="category-dot" style="background:${cat.color}"></div>
      <span class="category-name">${cat.name}</span>
      <span class="category-count">${count}</span>
      <div class="cat-actions">
        <button class="cat-action-btn edit" title="Edit category" data-id="${cat.id}">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
        </button>
        <button class="cat-action-btn delete" title="Delete category" data-id="${cat.id}">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
            <path d="M10 11v6M14 11v6"/>
            <path d="M9 6V4h6v2"/>
          </svg>
        </button>
      </div>
    `;
    li.querySelector('.cat-action-btn.edit').addEventListener('click', e => {
      e.stopPropagation();
      openEditCatModal(cat.id);
    });
    li.querySelector('.cat-action-btn.delete').addEventListener('click', e => {
      e.stopPropagation();
      openDeleteCatConfirm(cat.id);
    });
    categoryList.appendChild(li);
  });
}

function renderStats() {
  const events = getEventsForDate(state.selectedDate);
  statTotal.textContent = events.length;
  const mins = events.reduce((acc, e) => acc + Math.max(0, timeToMinutes(e.end) - timeToMinutes(e.start)), 0);
  const h = Math.floor(mins / 60), m = mins % 60;
  statHours.textContent = m > 0 ? `${h}h ${m}m` : `${h}h`;
}

// =============================================
// RENDER TIMELINE (DAY VIEW)
// =============================================
function renderTimeline() {
  const HOUR_H = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--hour-h')) || 72;

  let html = '';
  for (let h = 0; h < 24; h++) {
    const label = h === 0 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h-12} PM`;
    html += `
      <div class="hour-row" id="hour-${h}">
        <div class="hour-label">${label}</div>
        <div class="hour-line" data-hour="${h}">
          <div class="half-line"></div>
        </div>
      </div>`;
  }
  html += `<div class="events-layer" id="eventsLayer"></div>`;
  timeline.innerHTML = html;

  const eventsLayer = $('eventsLayer');
  const events      = getEventsForDate(state.selectedDate);

  if (events.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = `
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
        <line x1="16" y1="2" x2="16" y2="6"/>
        <line x1="8" y1="2" x2="8" y2="6"/>
        <line x1="3" y1="10" x2="21" y2="10"/>
      </svg>
      <p>No events — click a time slot or "+ New Event"</p>`;
    eventsLayer.appendChild(empty);
  }

  events.forEach(event => {
    const cat      = getCategoryById(event.category);
    const startMin = timeToMinutes(event.start);
    const endMin   = timeToMinutes(event.end);
    const duration = Math.max(30, endMin - startMin);
    const top      = (startMin / 60) * HOUR_H;
    const height   = (duration / 60) * HOUR_H - 4;

    const el = document.createElement('div');
    el.className = 'event-block';
    el.style.cssText = `
      top: ${top}px;
      height: ${height}px;
      background: ${hexToRgba(cat.color, 0.18)};
      border-left-color: ${cat.color};
      color: ${cat.color};
    `;
    el.innerHTML = `
      <div class="event-time-label">${formatTime12(event.start)} – ${formatTime12(event.end)}</div>
      <div class="event-title-label">${event.title}</div>
      ${event.note ? `<div class="event-note-label">${event.note}</div>` : ''}
      <span class="event-cat-badge" style="color:${cat.color};background:${hexToRgba(cat.color,0.15)}">${cat.name}</span>
    `;
    el.addEventListener('click', () => openEditModal(event));
    eventsLayer.appendChild(el);
  });

  timeline.querySelectorAll('.hour-line').forEach(row => {
    row.addEventListener('click', e => {
      if (e.target.closest('.event-block')) return;
      const h = Number(row.dataset.hour);
      state.editingDate = state.selectedDate;
      openNewModal(minutesToTime(h * 60), minutesToTime((h + 1) * 60));
    });
  });
}

// =============================================
// RENDER MONTH VIEW
// =============================================
function renderMonthView() {
  const { year, month } = state.monthYear;
  const today = todayStr();

  monthTitle.textContent = formatMonthYear(year, month);

  // Weekday headers
  monthWeekdays.innerHTML = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
    .map(l => `<div class="month-weekday-label">${l}</div>`).join('');

  // Build grid cells (always 6 rows = 42 cells)
  const firstDow     = new Date(year, month, 1).getDay();
  const totalDays    = new Date(year, month + 1, 0).getDate();
  const prevMonthEnd = new Date(year, month, 0).getDate();
  const cells        = [];

  for (let i = firstDow - 1; i >= 0; i--) {
    const day = prevMonthEnd - i;
    cells.push({ day, curMonth: false,
      date: toDateStr(month === 0 ? year-1 : year, month === 0 ? 11 : month-1, day) });
  }
  for (let d = 1; d <= totalDays; d++) {
    cells.push({ day: d, curMonth: true, date: toDateStr(year, month, d) });
  }
  const remaining = 42 - cells.length;
  for (let d = 1; d <= remaining; d++) {
    cells.push({ day: d, curMonth: false,
      date: toDateStr(month === 11 ? year+1 : year, month === 11 ? 0 : month+1, d) });
  }

  monthGrid.innerHTML = '';
  cells.forEach(cell => {
    const events     = getEventsForDate(cell.date);
    const isToday    = cell.date === today;
    const isSelected = cell.date === state.selectedDate;
    const MAX_PILLS  = 3;

    const div = document.createElement('div');
    div.className = [
      'month-cell',
      !cell.curMonth ? 'other-month' : '',
      isToday        ? 'today'       : '',
      isSelected     ? 'selected'    : '',
    ].filter(Boolean).join(' ');

    const pillsHtml = events.slice(0, MAX_PILLS).map(ev => {
      const cat = getCategoryById(ev.category);
      return `<div class="cell-pill" style="background:${hexToRgba(cat.color,0.22)};color:${cat.color}">${ev.title}</div>`;
    }).join('');
    const moreHtml = events.length > MAX_PILLS
      ? `<div class="cell-more">+${events.length - MAX_PILLS} more</div>` : '';

    div.innerHTML = `
      <div class="cell-num">${cell.day}</div>
      <div class="cell-events">${pillsHtml}${moreHtml}</div>
    `;

    div.addEventListener('click', () => {
      state.selectedDate = cell.date;
      state.panelDate    = cell.date;
      if (!cell.curMonth) {
        const pd = parseDate(cell.date);
        state.monthYear = { year: pd.getFullYear(), month: pd.getMonth() };
      }
      renderAll();
      renderDayDetailPanel(cell.date);
    });

    monthGrid.appendChild(div);
  });

  // Show/update detail panel
  if (state.panelDate) {
    renderDayDetailPanel(state.panelDate);
  } else {
    dayDetailPanel.classList.remove('open');
  }
}

function renderDayDetailPanel(dateStr) {
  const events   = getEventsForDate(dateStr);
  const d        = parseDate(dateStr);
  const dayLabel = d.toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long' });

  dayDetailDate.textContent  = dayLabel;
  dayDetailCount.textContent = events.length === 0 ? 'No events'
    : events.length === 1 ? '1 event' : `${events.length} events`;

  dayDetailEvents.innerHTML = '';

  if (events.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'detail-empty';
    empty.innerHTML = `
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2"/>
        <line x1="16" y1="2" x2="16" y2="6"/>
        <line x1="8" y1="2" x2="8" y2="6"/>
        <line x1="3" y1="10" x2="21" y2="10"/>
      </svg>
      <p>No events this day</p>`;
    dayDetailEvents.appendChild(empty);
  } else {
    events.forEach(ev => {
      const cat  = getCategoryById(ev.category);
      const card = document.createElement('div');
      card.className = 'detail-event-card';
      card.style.borderLeftColor = cat.color;
      card.innerHTML = `
        <div class="detail-event-time">${formatTime12(ev.start)} – ${formatTime12(ev.end)}</div>
        <div class="detail-event-title">${ev.title}</div>
        ${ev.note ? `<div class="detail-event-note">${ev.note}</div>` : ''}
      `;
      card.addEventListener('click', () => {
        state.editingDate = dateStr;
        openEditModal(ev);
      });
      dayDetailEvents.appendChild(card);
    });
  }

  dayDetailPanel.classList.add('open');
}

// =============================================
// CURRENT TIME LINE
// =============================================
function updateCurrentTimeLine() {
  const now    = new Date();
  const todayD = now.toISOString().split('T')[0];
  if (state.selectedDate !== todayD || state.view !== 'day') {
    timeLine.style.display = 'none';
    return;
  }
  const HOUR_H = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--hour-h')) || 72;
  const mins   = now.getHours() * 60 + now.getMinutes();
  timeLine.style.display = 'flex';
  timeLine.style.top     = `${(mins / 60) * HOUR_H + 16}px`;
}

// =============================================
// TOPBAR & NAVIGATION
// =============================================
function renderTopbar() {
  if (state.view === 'day') {
    topbarDate.textContent    = formatDate(state.selectedDate);
    topbarWeekday.textContent = formatWeekday(state.selectedDate);
  } else {
    topbarDate.textContent    = formatMonthYear(state.monthYear.year, state.monthYear.month);
    topbarWeekday.textContent = 'Monthly Overview';
  }
}

function offsetDate(ds, delta) {
  const d = parseDate(ds);
  d.setDate(d.getDate() + delta);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

prevDay.addEventListener('click', () => {
  if (state.view === 'day') {
    state.selectedDate = offsetDate(state.selectedDate, -1);
    const d = parseDate(state.selectedDate);
    state.monthYear = { year: d.getFullYear(), month: d.getMonth() };
  } else {
    let { year, month } = state.monthYear;
    if (--month < 0) { month = 11; year--; }
    state.monthYear = { year, month };
    state.panelDate = null;
  }
  renderAll();
});

nextDay.addEventListener('click', () => {
  if (state.view === 'day') {
    state.selectedDate = offsetDate(state.selectedDate, +1);
    const d = parseDate(state.selectedDate);
    state.monthYear = { year: d.getFullYear(), month: d.getMonth() };
  } else {
    let { year, month } = state.monthYear;
    if (++month > 11) { month = 0; year++; }
    state.monthYear = { year, month };
    state.panelDate = null;
  }
  renderAll();
});

todayBtn.addEventListener('click', () => {
  state.selectedDate = todayStr();
  const d = new Date();
  state.monthYear = { year: d.getFullYear(), month: d.getMonth() };
  if (state.view === 'month') {
    state.panelDate = state.selectedDate;
    renderAll();
    renderDayDetailPanel(state.selectedDate);
  } else {
    renderAll();
  }
});

// =============================================
// DAY DETAIL PANEL BUTTONS
// =============================================
dayDetailAddBtn.addEventListener('click', () => {
  if (state.panelDate) {
    state.editingDate = state.panelDate;
    openNewModal();
  }
});

switchToDayBtn.addEventListener('click', () => {
  if (state.panelDate) state.selectedDate = state.panelDate;
  setView('day');
});

// =============================================
// HAMBURGER / SIDEBAR
// =============================================
hamburger.addEventListener('click', () => {
  sidebar.classList.toggle('open');
  sidebar.classList.toggle('collapsed');
});

// =============================================
// RENDER ALL
// =============================================
function renderAll() {
  renderTopbar();
  renderMiniWeek();
  renderCategories();
  renderStats();
  if (state.view === 'day') {
    renderTimeline();
    updateCurrentTimeLine();
    scrollToCurrentTime();
  } else {
    renderMonthView();
  }
}

function scrollToCurrentTime() {
  const HOUR_H    = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--hour-h')) || 72;
  const now       = new Date();
  const targetHour= state.selectedDate === todayStr() ? now.getHours() : 7;
  const tw        = document.querySelector('.timeline-wrapper');
  if (tw) tw.scrollTop = Math.max(0, targetHour * HOUR_H - 100);
}

// =============================================
// EVENT MODAL — CATEGORY OPTIONS
// =============================================
function populateCategorySelect() {
  eventCategory.innerHTML = '';
  state.categories.forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat.id;
    opt.textContent = cat.name;
    eventCategory.appendChild(opt);
  });
}

// =============================================
// OPEN MODAL
// =============================================
function openNewModal(start = '09:00', end = '10:00') {
  state.editingEventId = null;
  if (!state.editingDate) state.editingDate = state.selectedDate;
  modalTitle.textContent = 'New Event';
  eventTitle.value = '';
  eventStart.value = start;
  eventEnd.value   = end;
  eventNote.value  = '';
  deleteBtn.classList.add('hidden');
  populateCategorySelect();
  modalOverlay.classList.add('open');
  setTimeout(() => eventTitle.focus(), 100);
}

function openEditModal(event) {
  state.editingEventId = event.id;
  if (!state.editingDate) state.editingDate = state.selectedDate;
  modalTitle.textContent  = 'Edit Event';
  eventTitle.value  = event.title;
  eventStart.value  = event.start;
  eventEnd.value    = event.end;
  eventNote.value   = event.note || '';
  deleteBtn.classList.remove('hidden');
  populateCategorySelect();
  eventCategory.value = event.category;
  modalOverlay.classList.add('open');
  setTimeout(() => eventTitle.focus(), 100);
}

function closeModal() {
  modalOverlay.classList.remove('open');
  state.editingDate = null;
}

addEventBtn.addEventListener('click', () => {
  state.editingDate = (state.view === 'month' ? state.panelDate : null) || state.selectedDate;
  openNewModal();
});
modalClose.addEventListener('click', closeModal);
cancelBtn.addEventListener('click',  closeModal);
modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeModal(); });

// =============================================
// SAVE EVENT
// =============================================
modalForm.addEventListener('submit', e => {
  e.preventDefault();
  const title = eventTitle.value.trim();
  const start = eventStart.value;
  const end   = eventEnd.value;
  const cat   = eventCategory.value;
  const note  = eventNote.value.trim();

  if (!title) { showToast('Please enter a title.', 'error'); eventTitle.focus(); return; }
  if (!start || !end) { showToast('Please set start and end time.', 'error'); return; }
  if (timeToMinutes(end) <= timeToMinutes(start)) { showToast('End time must be after start time.', 'error'); return; }

  const date = state.editingDate || state.selectedDate;
  if (!state.events[date]) state.events[date] = [];

  if (state.editingEventId) {
    const idx = state.events[date].findIndex(ev => ev.id === state.editingEventId);
    if (idx !== -1) state.events[date][idx] = { ...state.events[date][idx], title, start, end, category: cat, note };
    showToast('Event updated!', 'success');
  } else {
    state.events[date].push({ id: uuid(), title, start, end, category: cat, note });
    showToast('Event added!', 'success');
  }

  saveJSON(STORAGE_KEY_EVENTS, state.events);
  const panelRefresh = state.view === 'month' && state.panelDate;
  closeModal();
  renderAll();
  if (panelRefresh) renderDayDetailPanel(state.panelDate);
});

// =============================================
// DELETE EVENT
// =============================================
deleteBtn.addEventListener('click', () => {
  const date = state.editingDate || state.selectedDate;
  if (!state.editingEventId) return;
  state.events[date] = (state.events[date] || []).filter(e => e.id !== state.editingEventId);
  saveJSON(STORAGE_KEY_EVENTS, state.events);
  const panelRefresh = state.view === 'month' && state.panelDate;
  closeModal();
  renderAll();
  if (panelRefresh) renderDayDetailPanel(state.panelDate);
  showToast('Event deleted.', 'info');
});

// =============================================
// CATEGORY MODAL
// =============================================
function renderColorPicker() {
  colorPicker.innerHTML = '';
  PALETTE.forEach(color => {
    const sw = document.createElement('div');
    sw.className = 'color-swatch' + (color === state.selectedCatColor ? ' selected' : '');
    sw.style.background = color;
    sw.addEventListener('click', () => { state.selectedCatColor = color; renderColorPicker(); });
    colorPicker.appendChild(sw);
  });
}

// =============================================
// CATEGORY MODAL — open helpers
// =============================================
const catModalTitle  = $('catModalTitle');
const catSubmitBtn   = $('catSubmitBtn');
const deleteCatBtn   = $('deleteCatBtn');

function openNewCatModal() {
  state.editingCatId       = null;
  catModalTitle.textContent = 'New Category';
  catSubmitBtn.textContent  = 'Create';
  catName.value             = '';
  state.selectedCatColor    = PALETTE[0];
  deleteCatBtn.classList.add('hidden');
  renderColorPicker();
  catModalOverlay.classList.add('open');
  setTimeout(() => catName.focus(), 100);
}

function openEditCatModal(catId) {
  const cat = state.categories.find(c => c.id === catId);
  if (!cat) return;
  state.editingCatId        = catId;
  catModalTitle.textContent  = 'Edit Category';
  catSubmitBtn.textContent   = 'Save Changes';
  catName.value              = cat.name;
  state.selectedCatColor     = cat.color;
  deleteCatBtn.classList.remove('hidden');
  renderColorPicker();
  catModalOverlay.classList.add('open');
  setTimeout(() => catName.focus(), 100);
}

function openDeleteCatConfirm(catId) {
  const cat   = state.categories.find(c => c.id === catId);
  if (!cat) return;
  const count = Object.values(state.events).flat().filter(e => e.category === catId).length;
  const msg   = count > 0
    ? `Delete "${cat.name}"? ${count} event(s) will be moved to Personal.`
    : `Delete category "${cat.name}"?`;
  if (!confirm(msg)) return;
  deleteCategoryById(catId);
}

function deleteCategoryById(catId) {
  const fallback = state.categories.find(c => c.id !== catId)?.id || null;
  // Re-assign events
  Object.keys(state.events).forEach(date => {
    state.events[date].forEach(ev => {
      if (ev.category === catId) ev.category = fallback || 'personal';
    });
  });
  state.categories = state.categories.filter(c => c.id !== catId);
  saveJSON(STORAGE_KEY_EVENTS, state.events);
  saveJSON(STORAGE_KEY_CATEGORIES, state.categories);
  catModalOverlay.classList.remove('open');
  renderAll();
  showToast('Category deleted.', 'info');
}

addCatBtn.addEventListener('click', openNewCatModal);
catModalClose.addEventListener('click', () => catModalOverlay.classList.remove('open'));
catCancelBtn.addEventListener('click',  () => catModalOverlay.classList.remove('open'));
catModalOverlay.addEventListener('click', e => { if (e.target === catModalOverlay) catModalOverlay.classList.remove('open'); });

deleteCatBtn.addEventListener('click', () => {
  if (state.editingCatId) openDeleteCatConfirm(state.editingCatId);
});

catForm.addEventListener('submit', e => {
  e.preventDefault();
  const name = catName.value.trim();
  if (!name) { showToast('Please enter a category name.', 'error'); catName.focus(); return; }

  if (state.editingCatId) {
    // Edit existing
    const cat = state.categories.find(c => c.id === state.editingCatId);
    if (cat) { cat.name = name; cat.color = state.selectedCatColor; }
    saveJSON(STORAGE_KEY_CATEGORIES, state.categories);
    catModalOverlay.classList.remove('open');
    renderAll();
    showToast(`Category updated!`, 'success');
  } else {
    // Create new
    const id = name.toLowerCase().replace(/\s+/g,'-') + '-' + Date.now();
    state.categories.push({ id, name, color: state.selectedCatColor });
    saveJSON(STORAGE_KEY_CATEGORIES, state.categories);
    catModalOverlay.classList.remove('open');
    renderAll();
    showToast(`Category "${name}" created!`, 'success');
  }
});


// =============================================
// TOAST
// =============================================
const toastContainer = $('toastContainer');
function showToast(msg, type = 'info') {
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  toastContainer.appendChild(t);
  setTimeout(() => {
    t.classList.add('fade-out');
    setTimeout(() => t.remove(), 350);
  }, 2500);
}

// =============================================
// KEYBOARD SHORTCUTS
// =============================================
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeModal();
    catModalOverlay.classList.remove('open');
    return;
  }
  const anyOpen = modalOverlay.classList.contains('open') || catModalOverlay.classList.contains('open');
  const typing  = ['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName);
  if (anyOpen || typing) return;

  if (e.key === 'ArrowLeft') {
    if (state.view === 'day') {
      state.selectedDate = offsetDate(state.selectedDate, -1);
      const d = parseDate(state.selectedDate);
      state.monthYear = { year: d.getFullYear(), month: d.getMonth() };
    } else {
      let { year, month } = state.monthYear;
      if (--month < 0) { month = 11; year--; }
      state.monthYear = { year, month };
      state.panelDate = null;
    }
    renderAll();
  }
  if (e.key === 'ArrowRight') {
    if (state.view === 'day') {
      state.selectedDate = offsetDate(state.selectedDate, +1);
      const d = parseDate(state.selectedDate);
      state.monthYear = { year: d.getFullYear(), month: d.getMonth() };
    } else {
      let { year, month } = state.monthYear;
      if (++month > 11) { month = 0; year++; }
      state.monthYear = { year, month };
      state.panelDate = null;
    }
    renderAll();
  }
  if (e.key === 'n' || e.key === 'N') {
    state.editingDate = (state.view === 'month' ? state.panelDate : null) || state.selectedDate;
    openNewModal();
  }
  if (e.key === '1') setView('day');
  if (e.key === '2') setView('month');
});

// =============================================
// LIVE CLOCK
// =============================================
const clockTimeEl = $('clockTime');
const clockDateEl = $('clockDate');
const clockAmpmEl = $('clockAmpm');

function tickClock() {
  const now  = new Date();
  let   h    = now.getHours();
  const m    = now.getMinutes();
  const s    = now.getSeconds();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  clockTimeEl.textContent = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  clockAmpmEl.textContent = ampm;
  clockDateEl.textContent = now.toLocaleDateString('en-GB', { weekday:'short', day:'numeric', month:'short', year:'numeric' });
}

tickClock();
setInterval(tickClock, 1000);

// =============================================
// AUTO-REFRESH TIME LINE
// =============================================
setInterval(updateCurrentTimeLine, 30000);

// =============================================
// INIT
// =============================================
renderAll();
