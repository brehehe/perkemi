import React from 'react';

/**
 * Skeleton component for accessible, structure-matched loading states.
 * Fulfills Section 22 (Mandatory skeleton-first loading architecture).
 *
 * @param {Object} props
 * @param {string} [props.className] - Extra Tailwind classes
 * @param {'text'|'circular'|'rectangular'|'rounded'} [props.variant='rounded'] - Shape variant
 * @param {'pulse'|'shimmer'|false} [props.animate='pulse'] - Animation style
 * @param {string|number} [props.width] - Optional inline width
 * @param {string|number} [props.height] - Optional inline height
 */
export default function Skeleton({
    className = '',
    variant = 'rounded',
    animate = 'pulse',
    width,
    height,
    style = {},
    ...rest
}) {
    const variantClasses = {
        text: 'rounded-md h-4 w-full',
        circular: 'rounded-full shrink-0',
        rectangular: 'rounded-none',
        rounded: 'rounded-xl',
    };

    const animationClasses = {
        pulse: 'animate-pulse',
        shimmer: 'relative overflow-hidden before:absolute before:inset-0 before:-translate-x-full before:animate-[shimmer_1.5s_infinite] before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent',
        false: '',
    };

    const inlineStyles = {
        ...(width !== undefined ? { width } : {}),
        ...(height !== undefined ? { height } : {}),
        ...style,
    };

    return (
        <div
            className={`bg-slate-200/80 dark:bg-slate-800 ${variantClasses[variant] || variantClasses.rounded} ${animationClasses[animate] || animationClasses.pulse} ${className}`}
            style={inlineStyles}
            aria-hidden="true"
            {...rest}
        />
    );
}
