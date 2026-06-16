import { Lock, Construction } from 'lucide-react';
import { Card } from '@/components/ui/Card';

interface Props {
  title: string;
  description: string;
}

export function Phase2Placeholder({ title, description }: Props) {
  return (
    <div className="h-[calc(100vh-120px)] flex items-center justify-center p-6">
      <Card className="max-w-md text-center p-12 bg-surface border-border flex flex-col items-center">
        <div className="w-16 h-16 bg-surface-2 rounded-2xl flex items-center justify-center mb-6 border border-border shadow-inner">
           <Construction className="text-text-muted" size={32} />
        </div>
        <h2 className="text-2xl font-bold text-text-primary mb-2">Phase 2: {title}</h2>
        <p className="text-text-secondary text-sm mb-6 leading-relaxed">
          {description}
        </p>
        <div className="flex items-center gap-2 text-xs font-semibold text-text-muted uppercase tracking-wider bg-surface-2 px-4 py-2 rounded-full">
           <Lock size={12} /> Scheduled for Pilot Wave 2
        </div>
      </Card>
    </div>
  );
}
