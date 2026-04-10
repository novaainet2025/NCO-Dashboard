/**
 * Card Component - Enhanced v2.0
 *
 * Professional card with:
 * - Hover animations (lift, glow)
 * - Interactive variant
 * - Loading skeleton state
 * - Gradient border variant
 * - Multiple visual styles
 * - Smooth transitions
 */

import * as React from 'react';
import { motion, HTMLMotionProps, Variants } from 'framer-motion';
import { cn } from '@/lib/utils';
import { cardHover, fadeIn } from '@/lib/design-system/animations';

// ============================================
// Card Variants
// ============================================

export type CardVariant = 'default' | 'elevated' | 'outline' | 'ghost' | 'gradient' | 'glass';

const cardVariants: Record<CardVariant, string> = {
  default: cn(
    'bg-card text-card-foreground',
    'border border-border',
    'shadow-card-default'
  ),
  elevated: cn(
    'bg-card text-card-foreground',
    'border border-border',
    'shadow-elevation-3',
    'hover:shadow-elevation-4'
  ),
  outline: cn(
    'bg-transparent text-card-foreground',
    'border-2 border-border',
    'hover:border-primary/50'
  ),
  ghost: cn(
    'bg-transparent text-card-foreground',
    'hover:bg-card/50'
  ),
  gradient: cn(
    'bg-card text-card-foreground',
    'border border-transparent',
    'bg-clip-padding',
    'relative before:absolute before:inset-0 before:-z-10 before:rounded-[inherit] before:p-[1px]',
    'before:bg-gradient-primary before:content-[""]'
  ),
  glass: cn(
    'bg-card/80 text-card-foreground',
    'backdrop-blur-md',
    'border border-white/10',
    'shadow-elevation-2'
  ),
};

// ============================================
// Card Component
// ============================================

export interface CardProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  variant?: CardVariant;
  interactive?: boolean;
  isLoading?: boolean;
  noPadding?: boolean;
  children?: React.ReactNode;
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = 'default', interactive = false, isLoading = false, noPadding = false, children, ...props }, ref) => {
    const motionProps: Partial<HTMLMotionProps<'div'>> = interactive ? {
      variants: cardHover,
      initial: 'initial',
      whileHover: 'hover',
      transition: { duration: 0.2 },
    } : {
      variants: fadeIn,
      initial: 'initial',
      animate: 'animate',
    };

    return (
      <motion.div
        ref={ref}
        className={cn(
          'rounded-xl transition-all duration-200',
          cardVariants[variant],
          interactive && 'cursor-pointer',
          !noPadding && 'p-0',
          className
        )}
        {...motionProps}
        {...props}
      >
        {isLoading ? (
          <CardSkeleton />
        ) : (
          children
        )}
      </motion.div>
    );
  }
);

Card.displayName = 'Card';

// ============================================
// Card Header
// ============================================

export interface CardHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  action?: React.ReactNode;
}

const CardHeader = React.forwardRef<HTMLDivElement, CardHeaderProps>(
  ({ className, action, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'flex items-start justify-between gap-4',
          'p-6 pb-4',
          className
        )}
        {...props}
      >
        <div className="flex flex-col space-y-1.5 flex-1 min-w-0">
          {children}
        </div>
        {action && (
          <div className="shrink-0">
            {action}
          </div>
        )}
      </div>
    );
  }
);

CardHeader.displayName = 'CardHeader';

// ============================================
// Card Title
// ============================================

export interface CardTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
}

const CardTitle = React.forwardRef<HTMLHeadingElement, CardTitleProps>(
  ({ className, as: Component = 'h3', ...props }, ref) => {
    return (
      <Component
        ref={ref}
        className={cn(
          'text-lg font-semibold leading-tight tracking-tight',
          'text-foreground',
          className
        )}
        {...props}
      />
    );
  }
);

CardTitle.displayName = 'CardTitle';

// ============================================
// Card Description
// ============================================

const CardDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  ({ className, ...props }, ref) => {
    return (
      <p
        ref={ref}
        className={cn(
          'text-sm text-muted-foreground',
          'leading-relaxed',
          className
        )}
        {...props}
      />
    );
  }
);

CardDescription.displayName = 'CardDescription';

// ============================================
// Card Content
// ============================================

const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn('p-6 pt-0', className)}
        {...props}
      />
    );
  }
);

CardContent.displayName = 'CardContent';

// ============================================
// Card Footer
// ============================================

export interface CardFooterProps extends React.HTMLAttributes<HTMLDivElement> {
  bordered?: boolean;
}

const CardFooter = React.forwardRef<HTMLDivElement, CardFooterProps>(
  ({ className, bordered = false, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'flex items-center gap-2 p-6 pt-4',
          bordered && 'border-t border-border mt-4',
          className
        )}
        {...props}
      />
    );
  }
);

CardFooter.displayName = 'CardFooter';

// ============================================
// Card Skeleton (Loading State)
// ============================================

const CardSkeleton: React.FC<{ className?: string }> = ({ className }) => {
  return (
    <div className={cn('animate-pulse p-6 space-y-4', className)}>
      {/* Title skeleton */}
      <div className="h-6 bg-muted rounded-md w-3/4" />
      {/* Description skeleton */}
      <div className="space-y-2">
        <div className="h-4 bg-muted rounded-md w-full" />
        <div className="h-4 bg-muted rounded-md w-5/6" />
      </div>
      {/* Content skeleton */}
      <div className="h-24 bg-muted rounded-lg" />
    </div>
  );
};

// ============================================
// Interactive Card (Pre-configured)
// ============================================

export interface InteractiveCardProps extends Omit<CardProps, 'interactive'> {
  onClick?: () => void;
  href?: string;
}

const InteractiveCard = React.forwardRef<HTMLDivElement, InteractiveCardProps>(
  ({ onClick, href, children, ...props }, ref) => {
    const handleClick = () => {
      if (href) {
        window.location.href = href;
      } else if (onClick) {
        onClick();
      }
    };

    return (
      <Card
        ref={ref}
        interactive
        onClick={handleClick}
        role={onClick || href ? 'button' : undefined}
        tabIndex={onClick || href ? 0 : undefined}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleClick();
          }
        }}
        {...props}
      >
        {children}
      </Card>
    );
  }
);

InteractiveCard.displayName = 'InteractiveCard';

// ============================================
// Stat Card (For Dashboard Stats)
// ============================================

export interface StatCardProps extends Omit<CardProps, 'children'> {
  title: string;
  value: string | number;
  description?: string;
  icon?: React.ReactNode;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  iconBackground?: string;
}

const StatCard = React.forwardRef<HTMLDivElement, StatCardProps>(
  ({ title, value, description, icon, trend, iconBackground = 'bg-primary/10', className, ...props }, ref) => {
    return (
      <Card ref={ref} className={cn('p-6', className)} {...props}>
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2 flex-1 min-w-0">
            <p className="text-sm font-medium text-muted-foreground truncate">{title}</p>
            <div className="flex items-baseline gap-2">
              <p className="text-2xl font-bold tracking-tight">{value}</p>
              {trend && (
                <span className={cn(
                  'text-sm font-medium',
                  trend.isPositive ? 'text-success' : 'text-error'
                )}>
                  {trend.isPositive ? '+' : ''}{trend.value}%
                </span>
              )}
            </div>
            {description && (
              <p className="text-xs text-muted-foreground truncate">{description}</p>
            )}
          </div>
          {icon && (
            <div className={cn(
              'shrink-0 p-3 rounded-xl',
              iconBackground
            )}>
              {icon}
            </div>
          )}
        </div>
      </Card>
    );
  }
);

StatCard.displayName = 'StatCard';

export {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  CardSkeleton,
  InteractiveCard,
  StatCard,
};
