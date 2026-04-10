/**
 * Button Component - Enhanced v2.0
 *
 * Professional button with:
 * - Loading state with spinner
 * - Icon positions (left, right)
 * - Success/error feedback states
 * - Complete size variants (xs-xl)
 * - Gradient variants
 * - Focus-visible states
 * - Smooth animations
 */

import * as React from 'react';
import { motion, HTMLMotionProps } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { buttonHover } from '@/lib/design-system/animations';

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link' | 'gradient' | 'success' | 'warning';
  size?: 'xs' | 'sm' | 'default' | 'lg' | 'xl' | 'icon' | 'icon-sm' | 'icon-lg';
  isLoading?: boolean;
  loadingText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  children?: React.ReactNode;
  asChild?: boolean;
  feedback?: 'success' | 'error' | null;
  animate?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({
    className,
    variant = 'default',
    size = 'default',
    isLoading = false,
    loadingText,
    leftIcon,
    rightIcon,
    children,
    disabled,
    feedback,
    animate = true,
    ...props
  }, ref) => {
    // Base styles
    const baseStyles = cn(
      'inline-flex items-center justify-center gap-2',
      'whitespace-nowrap rounded-lg font-medium',
      'ring-offset-background transition-all duration-200',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
      'disabled:pointer-events-none disabled:opacity-50',
      'select-none'
    );

    // Variant styles
    const variants: Record<string, string> = {
      default: cn(
        'bg-primary text-primary-foreground',
        'hover:bg-primary/90',
        'active:scale-[0.98]',
        'shadow-sm hover:shadow-md'
      ),
      destructive: cn(
        'bg-destructive text-destructive-foreground',
        'hover:bg-destructive/90',
        'active:scale-[0.98]',
        'shadow-sm hover:shadow-md'
      ),
      outline: cn(
        'border-2 border-input bg-background',
        'hover:bg-accent hover:text-accent-foreground hover:border-accent',
        'active:scale-[0.98]'
      ),
      secondary: cn(
        'bg-secondary text-secondary-foreground',
        'hover:bg-secondary/80',
        'active:scale-[0.98]'
      ),
      ghost: cn(
        'hover:bg-accent hover:text-accent-foreground',
        'active:scale-[0.98]'
      ),
      link: cn(
        'text-primary underline-offset-4',
        'hover:underline',
        'p-0 h-auto'
      ),
      gradient: cn(
        'bg-gradient-primary text-white',
        'hover:opacity-90',
        'active:scale-[0.98]',
        'shadow-md hover:shadow-lg hover:shadow-brand-primary/25'
      ),
      success: cn(
        'bg-success text-white',
        'hover:bg-success-dark',
        'active:scale-[0.98]',
        'shadow-sm hover:shadow-md hover:shadow-success/25'
      ),
      warning: cn(
        'bg-warning text-white',
        'hover:bg-warning-dark',
        'active:scale-[0.98]',
        'shadow-sm hover:shadow-md hover:shadow-warning/25'
      ),
    };

    // Size styles
    const sizes: Record<string, string> = {
      xs: 'h-7 px-2.5 text-xs rounded-md',
      sm: 'h-8 px-3 text-sm rounded-md',
      default: 'h-10 px-4 text-sm',
      lg: 'h-11 px-6 text-base',
      xl: 'h-12 px-8 text-base font-semibold',
      icon: 'h-10 w-10 p-0',
      'icon-sm': 'h-8 w-8 p-0',
      'icon-lg': 'h-12 w-12 p-0',
    };

    // Feedback states
    const feedbackStyles: Record<string, string> = {
      success: 'bg-success hover:bg-success border-success animate-pulse-soft',
      error: 'bg-error hover:bg-error border-error animate-pulse-soft',
    };

    const isDisabled = disabled || isLoading;

    // Motion props for animation
    const motionProps = animate ? {
      variants: buttonHover,
      initial: 'initial',
      whileHover: isDisabled ? undefined : 'hover',
      whileTap: isDisabled ? undefined : 'tap',
    } : {};

    return (
      <motion.button
        ref={ref}
        className={cn(
          baseStyles,
          variants[variant],
          sizes[size],
          feedback && feedbackStyles[feedback],
          isLoading && 'cursor-wait',
          className
        )}
        disabled={isDisabled}
        {...motionProps}
        {...props}
      >
        {/* Loading spinner */}
        {isLoading && (
          <Loader2 className="h-4 w-4 animate-spin" />
        )}

        {/* Left icon */}
        {!isLoading && leftIcon && (
          <span className="inline-flex shrink-0">{leftIcon}</span>
        )}

        {/* Button text */}
        {(children || loadingText) && (
          <span className={cn(isLoading && 'opacity-70')}>
            {isLoading && loadingText ? loadingText : children}
          </span>
        )}

        {/* Right icon */}
        {!isLoading && rightIcon && (
          <span className="inline-flex shrink-0">{rightIcon}</span>
        )}
      </motion.button>
    );
  }
);

Button.displayName = 'Button';

// Icon-only button variant
export interface IconButtonProps extends Omit<ButtonProps, 'children' | 'leftIcon' | 'rightIcon'> {
  icon: React.ReactNode;
  'aria-label': string;
}

const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ icon, size = 'icon', ...props }, ref) => {
    return (
      <Button ref={ref} size={size} {...props}>
        {icon}
      </Button>
    );
  }
);

IconButton.displayName = 'IconButton';

// Button group for related actions
export interface ButtonGroupProps {
  children: React.ReactNode;
  className?: string;
  orientation?: 'horizontal' | 'vertical';
}

const ButtonGroup: React.FC<ButtonGroupProps> = ({
  children,
  className,
  orientation = 'horizontal',
}) => {
  return (
    <div
      className={cn(
        'inline-flex',
        orientation === 'horizontal' ? 'flex-row' : 'flex-col',
        '[&>button]:rounded-none',
        orientation === 'horizontal' && '[&>button:first-child]:rounded-l-lg [&>button:last-child]:rounded-r-lg',
        orientation === 'vertical' && '[&>button:first-child]:rounded-t-lg [&>button:last-child]:rounded-b-lg',
        '[&>button:not(:first-child)]:border-l-0',
        className
      )}
      role="group"
    >
      {children}
    </div>
  );
};

export { Button, IconButton, ButtonGroup };
