import React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import { cn } from '../../lib/utils.js';

export const buttonVariants = cva('sdk-button', {
  variants: {
    variant: { default: 'sdk-button-primary', outline: 'sdk-button-outline', ghost: 'sdk-button-ghost' },
    size: { default: 'sdk-button-default', sm: 'sdk-button-sm', icon: 'sdk-button-icon' }
  },
  defaultVariants: { variant: 'default', size: 'default' }
});

export function Button({ className, variant, size, asChild = false, ...props }) {
  const Comp = asChild ? Slot : 'button';
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...(!asChild ? { type: 'button' } : {})} {...props} />;
}
