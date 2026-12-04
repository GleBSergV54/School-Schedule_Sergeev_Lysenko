export type LessonSlot = {
  id: string;
  weekday: number;
  pair: number;
  start: string;
  end: string;
  subject: string;
  subjectKey: string;
  teacher: string;
  room: string;
  group: string;
  cancelled: boolean;
};

export type Homework = {
  id: string;
  slotId: string;
  lessonDate: string;
  subject: string;
  subjectKey: string;
  pair: number;
  startsAt: string;
  endsAt: string;
  text: string;
  dueDate: string;
  link: string;
  note: string;
  done: boolean;
  createdAt: string;
  teacherName?: string;
};

export type TaskFilter = 'all' | 'overdue' | 'today' | 'soon' | 'done';

export type EditorDraft = {
  mode: 'create' | 'edit';
  homeworkId?: string;
  slotId: string;
  lessonDate: string;
  subject: string;
  subjectKey: string;
  pair: number;
  startsAt: string;
  endsAt: string;
  text: string;
  dueDate: string;
  link: string;
  note: string;
};

export type ConfirmState =
  | { kind: 'delete'; id: string; preview: string; subject: string }
  | { kind: 'reset' };

export type ScheduleSource = {
  id: string;
  label: string;
  lessonsOn(dateIso: string): LessonSlot[];
};

export type LessonTiming = 'past' | 'now' | 'next' | 'later';

export type StorageWhere = 'sqlite' | 'browser' | 'memory';
