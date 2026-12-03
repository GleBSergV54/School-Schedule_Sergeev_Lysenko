import { IconAlert, IconCalendar, IconCheck, IconClock } from './Icons';
import { STATUS_LABEL, type OpenBucket } from '../lib/homeworkLogic';

export function StatusBadge({ bucket }: { bucket: OpenBucket }) {
  const icon =
    bucket === 'done' ? (
      <IconCheck />
    ) : bucket === 'overdue' ? (
      <IconAlert />
    ) : bucket === 'today' ? (
      <IconClock />
    ) : (
      <IconCalendar />
    );
  return (
    <span className={`badge badge-${bucket}`}>
      {icon}
      {STATUS_LABEL[bucket]}
    </span>
  );
}
