const API = 'https://lyceum.nstu.ru/info/api/schedule/class/';
const CLASS_NAME = /^[\d]{1,2}(?:-[\d]|[а-яё])$/i;

const cache = new Map();
const TTL_MS = 5 * 60 * 1000;

export function isClassName(value) {
  return typeof value === 'string' && CLASS_NAME.test(value.trim());
}

function padTime(value) {
  const [hours, minutes] = value.split(':');
  if (!hours || !minutes) return '00:00';
  return `${hours.padStart(2, '0')}:${minutes.padStart(2, '0')}`;
}

function splitTime(time) {
  const parts = String(time || '').split(/[–—-]/).map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2) return ['00:00', '00:00'];
  return [padTime(parts[0]), padTime(parts[1])];
}

function dateParts(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return { year, month, day, date };
}

export function weekdayFromIso(iso) {
  const parts = dateParts(iso);
  if (!parts) return null;
  const day = parts.date.getDay();
  return day === 0 ? 7 : day;
}

function dotted(iso) {
  const parts = dateParts(iso);
  if (!parts) return '';
  return `${String(parts.day).padStart(2, '0')}.${String(parts.month).padStart(2, '0')}.${parts.year}`;
}

function isCancelled(change) {
  const subject = (change?.subject || '').trim();
  return (
    Boolean(change?.isCancelled) ||
    subject === 'F' ||
    subject === '$' ||
    subject.startsWith('$') ||
    subject.toLowerCase() === 'урок отменен' ||
    subject.toLowerCase() === 'урок отменён'
  );
}

function dottedToIso(value) {
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(String(value || '').trim());
  if (!match) return null;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

export function periodOf(schedule) {
  return {
    start: dottedToIso(schedule?.periodStart),
    end: dottedToIso(schedule?.periodEnd),
  };
}

export function dateInPeriod(schedule, iso) {
  const { start, end } = periodOf(schedule);
  if (!start || !end) return true;
  return iso >= start && iso <= end;
}

function subjectKey(subject) {
  const name = subject.toLowerCase();
  if (/геометр|алгебр|математ/.test(name)) return 'math';
  if (/физик/.test(name)) return 'physics';
  if (/информат/.test(name)) return 'cs';
  if (/ин\.?\s*яз|англ|иностран|немец|француз/.test(name)) return 'english';
  if (/русск/.test(name)) return 'russian';
  if (/литерат/.test(name)) return 'literature';
  if (/истори/.test(name)) return 'history';
  if (/хими/.test(name)) return 'chemistry';
  if (/обществ/.test(name)) return 'social';
  if (/проект|черчен|технолог/.test(name)) return 'cad';
  return 'social';
}

function changesFor(schedule, className, dateStr, num) {
  const map = schedule.changes?.class;
  if (!map) return [];
  const found = [];
  for (const [key, item] of Object.entries(map)) {
    const [who, date, lesson] = key.split('|');
    if (who === className && date === dateStr && Number(lesson) === num) found.push(item);
  }
  return found;
}

function slot(className, weekday, num, index, start, end, subject, teacher, room, group, cancelled) {
  return {
    id: `lyceum:${className}:${weekday}:${num}:${index}`,
    weekday,
    pair: num,
    start,
    end,
    subject: subject || 'Урок',
    subjectKey: subjectKey(subject || ''),
    teacher: teacher || '',
    room: room || '',
    group: group || '',
    cancelled,
  };
}

export function lessonsForDate(schedule, className, iso) {
  const weekday = weekdayFromIso(iso);
  if (!weekday || weekday === 7) return [];
  const dayIndex = weekday - 1;
  const day = (schedule.days || []).find((item) => item.dayIndex === dayIndex);
  const dateStr = dotted(iso);
  const base = new Map((day?.lessons || []).map((lesson) => [lesson.num, lesson]));
  const numbers = new Set(base.keys());
  const map = schedule.changes?.class || {};
  for (const key of Object.keys(map)) {
    const [who, date, lesson] = key.split('|');
    if (who === className && date === dateStr) numbers.add(Number(lesson));
  }

  const lessons = [];
  for (const num of [...numbers].sort((a, b) => a - b)) {
    if (!Number.isInteger(num)) continue;
    const lesson = base.get(num);
    const [start, end] = splitTime(lesson?.time);
    const overrides = changesFor(schedule, className, dateStr, num);
    if (overrides.length > 0) {
      overrides.forEach((change, index) => {
        const cancelled = isCancelled(change);
        const baseGroup = lesson?.subgroups?.[index] || lesson?.subgroups?.[0];
        lessons.push(
          slot(
            className,
            weekday,
            num,
            index,
            start,
            end,
            cancelled ? baseGroup?.subject || 'Урок отменён' : change.subject || baseGroup?.subject || '',
            change.teacher || baseGroup?.teacher || '',
            change.room || baseGroup?.room || '',
            change.group || change.label || baseGroup?.label || '',
            cancelled,
          ),
        );
      });
      continue;
    }
    const groups = lesson?.subgroups?.length ? lesson.subgroups : [];
    groups.forEach((group, index) => {
      if (!group.subject && !group.teacher) return;
      lessons.push(
        slot(
          className,
          weekday,
          num,
          index,
          start,
          end,
          group.subject || '',
          group.teacher || '',
          group.room || '',
          group.label || '',
          false,
        ),
      );
    });
  }
  return lessons;
}

export async function loadClassSchedule(className) {
  const key = className.trim();
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < TTL_MS) return cached.data;
  const response = await fetch(`${API}${encodeURIComponent(key)}?week=0`);
  if (!response.ok) throw new Error(`Лицей ответил ${response.status}`);
  const data = await response.json();
  cache.set(key, { at: Date.now(), data });
  return data;
}

export function clearScheduleCache() {
  cache.clear();
}
