import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-[#151B35]/50 px-6 py-12 text-center">
      <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-[#7C5CFF] flex items-center justify-center mx-auto mb-3">
        {icon}
      </div>
      <h4 className="text-base font-semibold text-[#0B1020] dark:text-white mb-1">{title}</h4>
      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-5 leading-relaxed">
        {description}
      </p>
      {action}
    </div>
  );
}
