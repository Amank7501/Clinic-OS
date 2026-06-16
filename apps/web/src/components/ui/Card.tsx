'use client';

import { motion } from 'framer-motion';
import { clsx } from 'clsx';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
  onClick?: () => void;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export function Card({ children, className, hover, onClick, padding = 'md' }: CardProps) {
  const padMap = { none: '', sm: 'p-4', md: 'p-5', lg: 'p-6' };

  return (
    <motion.div
      whileHover={hover ? { y: -1, boxShadow: '0 0 0 1px rgba(59,130,246,0.15), 0 8px 32px rgba(0,0,0,0.4)' } : undefined}
      transition={{ duration: 0.15 }}
      onClick={onClick}
      className={clsx(
        'glass-card',
        padMap[padding],
        hover && 'cursor-pointer',
        className
      )}
    >
      {children}
    </motion.div>
  );
}

interface CardHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  icon?: React.ElementType;
}

export function CardHeader({ title, subtitle, action, icon: Icon }: CardHeaderProps) {
  return (
    <div className="flex items-start justify-between gap-4 mb-4">
      <div className="flex items-center gap-3 min-w-0">
        {Icon && (
          <div className="w-8 h-8 rounded-lg bg-accent/10 border border-accent/20 flex items-center justify-center shrink-0">
            <Icon size={15} className="text-accent" />
          </div>
        )}
        <div className="min-w-0">
          <h3 className="heading-3 truncate">{title}</h3>
          {subtitle && <p className="body-sm mt-0.5 truncate">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardDivider() {
  return <div className="border-t border-white/[0.06] my-4" />;
}
