'use client';

import { useState, useEffect, useRef } from 'react';
import { useDoctorData } from '@/hooks/useDoctorData';
import { CheckCircle2, Loader2, Sparkles, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

export default function ClinicalNotesPage({ params }: { params: { id: string } }) {
  const queueId = params.id;
  const { useConsultationContext, lazyCreateMutation, updateNotesMutation } = useDoctorData();
  const { data } = useConsultationContext(queueId);
  
  const [content, setContent] = useState('');
  const [saveState, setSaveState] = useState<'IDLE' | 'SAVING' | 'SAVED' | 'UNSAVED'>('IDLE');
  
  const hasInitializedDraft = useRef(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Sync initial backend data on load — refresh-safe persistence
  useEffect(() => {
     if (data?.draft?.notes) {
        setContent(data.draft.notes);
        hasInitializedDraft.current = true;
     }
  }, [data?.draft?.notes]);

  // Core save function — shared by typing debounce and slash command expansion
  const scheduleSave = (val: string) => {
     setSaveState('SAVING');
     if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

     typingTimeoutRef.current = setTimeout(() => {
        updateNotesMutation.mutate(
          { queueId, notes: val },
          {
             onSuccess: () => {
                setSaveState('SAVED');
                setTimeout(() => setSaveState('IDLE'), 2000);
             },
             onError: (err: any) => {
                setSaveState('UNSAVED');
                toast.error(
                  err?.response?.data?.message || 'Notes failed to save. Check your connection.',
                  { id: 'notes-save-error' }  // deduplicate rapid-fire errors
                );
             }
          }
        );
     }, 600); // 600ms debounce
  };

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
     const val = e.target.value;

     // 1. Lazy Create fires on first byte ever typed for this session
     if (!hasInitializedDraft.current && val.length > 0) {
        hasInitializedDraft.current = true;
        lazyCreateMutation.mutate(queueId);
     }

     // 2. Slash command detection — expand header, then STILL save the result
     let finalVal = val;
     if (val.endsWith('/dx')) {
        finalVal = val.slice(0, -3) + '\n## Diagnosis:\n';
     } else if (val.endsWith('/rx')) {
        finalVal = val.slice(0, -3) + '\n## Preferred Rx:\n';
     } else if (val.endsWith('/fu')) {
        finalVal = val.slice(0, -3) + '\n# Follow Up Recommended:\n';
     }

     setContent(finalVal);

     // 3. Always schedule save — includes slash-expanded content
     scheduleSave(finalVal);
  };

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto space-y-4">
      
      {/* Action Bar / Trust Indicator */}
      <div className="flex items-center justify-between px-2">
         <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-text-muted">Clinical Notes</span>
            <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider bg-surface-3 text-text-muted border border-border">Markdown Supported</span>
         </div>

         <div className="flex items-center gap-2 text-xs font-medium">
            <AnimatePresence mode="wait">
               {saveState === 'SAVING' && (
                  <motion.span key="saving" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-1.5 text-text-muted">
                     <Loader2 size={12} className="animate-spin" /> Saving...
                  </motion.span>
               )}
               {saveState === 'SAVED' && (
                  <motion.span key="saved" initial={{ opacity: 0, y: 2 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-1 text-status-success">
                     <CheckCircle2 size={12} /> Saved just now
                  </motion.span>
               )}
               {saveState === 'UNSAVED' && (
                  <motion.span key="unsaved" initial={{ opacity: 0, y: 2 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-1.5 text-status-danger">
                     <AlertTriangle size={12} /> Save failed — retrying on next keystroke
                  </motion.span>
               )}
               {saveState === 'IDLE' && data?.draft && (
                  <motion.span key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-text-muted">
                     Cloud synced
                  </motion.span>
               )}
            </AnimatePresence>
         </div>
      </div>

      {/* Editor Surface */}
      <div className="flex-1 glass-card p-0 flex flex-col group focus-within:ring-1 focus-within:ring-accent/30 focus-within:border-accent/40 transition-all rounded-xl overflow-hidden">
         <textarea 
            autoFocus
            className="flex-1 w-full p-6 bg-transparent text-text-primary text-base leading-relaxed resize-none focus:outline-none placeholder:text-text-muted/50"
            placeholder={"Begin typing observations...\n\nPro tip: Type /dx, /rx, or /fu for instant section headers."}
            value={content}
            onChange={handleInput}
            spellCheck="false"
         />
         
         <div className="px-4 py-2 border-t border-border bg-surface-2/50 flex items-center justify-between shrink-0">
            <span className="text-[10px] text-text-muted flex items-center gap-1">
               <Sparkles size={10} className="text-accent" /> Use / for commands
            </span>
            <span className="text-[10px] text-text-muted font-mono">
               {content.split(' ').filter(w => w.length > 0).length} words
            </span>
         </div>
      </div>

    </div>
  );
}

