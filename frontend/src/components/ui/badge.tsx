import * as React from 'react';
import { cn } from '../../lib/utils';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  method?: string;
}

const methodColors: Record<string, string> = {
  GET: 'bg-accent-blue/20 text-accent-blue border-accent-blue/30',
  POST: 'bg-success-green/20 text-success-green border-success-green/30',
  PUT: 'bg-warning-yellow/20 text-warning-yellow border-warning-yellow/30',
  PATCH: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
  DELETE: 'bg-error-red/20 text-error-red border-error-red/30',
};

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, method, children, ...props }, ref) => {
    const colorClass = method ? methodColors[method.toUpperCase()] || methodColors.GET : '';

    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center rounded border px-2 py-0.5 text-xs font-semibold font-mono uppercase',
          colorClass,
          className
        )}
        {...props}
      >
        {children || method}
      </span>
    );
  }
);
Badge.displayName = 'Badge';

export { Badge };