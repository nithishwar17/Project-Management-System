import React from 'react';

interface PriorityBadgeProps {
  priority: string;
}

export const PriorityBadge: React.FC<PriorityBadgeProps> = ({ priority }) => {
  const normPriority = priority.toLowerCase();
  
  let colors = {
    border: 'border-muted/30',
    bg: 'bg-card',
    text: 'text-muted',
    label: 'LOW'
  };

  if (normPriority === 'critical') {
    colors = {
      border: 'border-danger/40',
      bg: 'bg-danger/10',
      text: 'text-danger',
      label: 'CRITICAL'
    };
  } else if (normPriority === 'high') {
    colors = {
      border: 'border-warning/40',
      bg: 'bg-warning/10',
      text: 'text-warning',
      label: 'HIGH'
    };
  } else if (normPriority === 'medium') {
    colors = {
      border: 'border-accent/40',
      bg: 'bg-accent/10',
      text: 'text-accent',
      label: 'MEDIUM'
    };
  }

  return (
    <span className={`inline-block px-1.5 py-0.5 border text-[9px] font-mono font-bold tracking-wider ${colors.border} ${colors.bg} ${colors.text}`}>
      {colors.label}
    </span>
  );
};
export default PriorityBadge;
