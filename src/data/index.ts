/**
 * Единственное место, где выбран источник расписания.
 * Сейчас это всегда демонстрационный модуль: сетевых запросов нет.
 * Официальную выгрузку позже можно подставить сюда тем же типом ScheduleSource,
 * если лицей разрешит доступ и даст формат данных.
 */
export { DEMO_CLASS, demoSchedule as schedule, groupByPair } from './schedule';
export type { PairGroup } from './schedule';
