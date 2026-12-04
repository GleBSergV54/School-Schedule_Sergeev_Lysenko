/**
 * Запасное расписание, если сайт лицея не ответил.
 * Живой день класса 11-1 приходит с сервера: GET /api/lyceum/schedule.
 */
export { DEMO_CLASS, demoSchedule as schedule, groupByPair } from './schedule';
export type { PairGroup } from './schedule';
