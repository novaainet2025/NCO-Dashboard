import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import { X, CheckCircle, AlertCircle, Info, AlertTriangle } from 'lucide-react';

type ToastType = 'success' | 'error' | 'warning' | 'info';
interface Toast { id: string; type: ToastType; message: string; duration?: number; }
interface ToastContextType {
  toasts: Toast[];
  addToast: (type: ToastType, message: string, duration?: number) => void;
  removeToast: (id: string) => void;
  success: (message: string, duration?: number) => void;
  error: (message: string, duration?: number) => void;
  warning: (message: string, duration?: number) => void;
  info: (message: string, duration?: number) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const removeToast = useCallback((id: string) => setToasts(prev => prev.filter(t => t.id !== id)), []);
  const addToast = useCallback((type: ToastType, message: string, duration = 5000) => {
    const id = `toast-${Date.now()}`;
    setToasts(prev => [...prev, { id, type, message, duration }]);
    if (duration > 0) setTimeout(() => removeToast(id), duration);
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{
      toasts, addToast, removeToast,
      success: (m, d) => addToast('success', m, d),
      error: (m, d) => addToast('error', m, d),
      warning: (m, d) => addToast('warning', m, d),
      info: (m, d) => addToast('info', m, d)
    }}>
      {children}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
          {toasts.map(t => (
            <div key={t.id} className={`flex items-center gap-3 px-4 py-3 rounded-lg border shadow-lg ${
              t.type === 'success' ? 'bg-green-900/90 border-green-500/30' :
              t.type === 'error' ? 'bg-red-900/90 border-red-500/30' :
              t.type === 'warning' ? 'bg-yellow-900/90 border-yellow-500/30' : 'bg-blue-900/90 border-blue-500/30'
            }`}>
              {t.type === 'success' ? <CheckCircle className="w-5 h-5 text-green-400" /> :
               t.type === 'error' ? <AlertCircle className="w-5 h-5 text-red-400" /> :
               t.type === 'warning' ? <AlertTriangle className="w-5 h-5 text-yellow-400" /> :
               <Info className="w-5 h-5 text-blue-400" />}
              <p className="text-sm text-white flex-1">{t.message}</p>
              <button onClick={() => removeToast(t.id)} className="p-1 hover:bg-white/10 rounded"><X className="w-4 h-4 text-gray-400" /></button>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within a ToastProvider');
  return context;
}
