import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  useEffect,
} from 'react';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  duration: number;
  exiting: boolean;
}

interface ToastOptions {
  type?: ToastType;
  message: string;
  duration?: number;
}

interface ToastContextValue {
  toast: (opts: ToastOptions) => void;
}

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const MAX_TOASTS = 5;
const DEFAULT_DURATION = 5000;
const EXIT_ANIMATION_MS = 300;

const TYPE_COLORS: Record<ToastType, string> = {
  success: '#66BB6A',
  error: '#EF5350',
  warning: '#FFB74D',
  info: '#29B6F6',
};

const TYPE_ICONS: Record<ToastType, string> = {
  success: '✓',
  error: '✕',
  warning: '⚠',
  info: 'ℹ',
};

/* ------------------------------------------------------------------ */
/*  Context                                                            */
/* ------------------------------------------------------------------ */

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within <ToastProvider>');
  return ctx;
}

/* ------------------------------------------------------------------ */
/*  Styles                                                             */
/* ------------------------------------------------------------------ */

const styleTag = `
@keyframes toast-slide-in {
  from { transform: translateX(120%); opacity: 0; }
  to   { transform: translateX(0);    opacity: 1; }
}
@keyframes toast-slide-out {
  from { transform: translateX(0);    opacity: 1; }
  to   { transform: translateX(120%); opacity: 0; }
}
`;

const containerStyle: React.CSSProperties = {
  position: 'fixed',
  bottom: 20,
  right: 20,
  zIndex: 9999,
  display: 'flex',
  flexDirection: 'column-reverse',
  gap: 8,
  pointerEvents: 'none',
};

const toastBaseStyle: React.CSSProperties = {
  fontFamily: "'JetBrains Mono', monospace",
  fontSize: 13,
  background: '#0a0a1a',
  borderRadius: 6,
  padding: '10px 16px',
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  minWidth: 280,
  maxWidth: 420,
  pointerEvents: 'auto',
  boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
};

/* ------------------------------------------------------------------ */
/*  Single Toast                                                       */
/* ------------------------------------------------------------------ */

function ToastCard({
  item,
  onClose,
}: {
  item: ToastItem;
  onClose: (id: string) => void;
}) {
  const color = TYPE_COLORS[item.type];

  const style: React.CSSProperties = {
    ...toastBaseStyle,
    border: `1px solid ${color}40`,
    borderLeft: `3px solid ${color}`,
    animation: item.exiting
      ? `toast-slide-out ${EXIT_ANIMATION_MS}ms ease-in forwards`
      : `toast-slide-in ${EXIT_ANIMATION_MS}ms ease-out forwards`,
  };

  return (
    <div style={style}>
      <span style={{ color, fontSize: 16, flexShrink: 0 }}>
        {TYPE_ICONS[item.type]}
      </span>
      <span style={{ color: '#e0e0e0', flex: 1, lineHeight: 1.4 }}>
        {item.message}
      </span>
      <button
        onClick={() => onClose(item.id)}
        style={{
          background: 'none',
          border: 'none',
          color: '#666',
          cursor: 'pointer',
          fontSize: 14,
          padding: '0 2px',
          lineHeight: 1,
          flexShrink: 0,
        }}
        aria-label="Close"
      >
        ✕
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Provider                                                           */
/* ------------------------------------------------------------------ */

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );

  /* Clean up all timers on unmount */
  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => clearTimeout(t));
    };
  }, []);

  const removeToast = useCallback((id: string) => {
    /* Start exit animation */
    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, exiting: true } : t)),
    );
    /* Remove after animation completes */
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, EXIT_ANIMATION_MS);

    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  const toast = useCallback(
    (opts: ToastOptions) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const type = opts.type ?? 'info';
      const duration = opts.duration ?? DEFAULT_DURATION;

      const item: ToastItem = { id, type, message: opts.message, duration, exiting: false };

      setToasts((prev) => {
        const next = [...prev, item];
        /* If over limit, mark oldest for exit */
        if (next.length > MAX_TOASTS) {
          const excess = next.filter((t) => !t.exiting);
          if (excess.length > MAX_TOASTS) {
            const oldest = excess[0];
            removeToast(oldest.id);
          }
        }
        return next;
      });

      /* Auto-dismiss */
      const timer = setTimeout(() => removeToast(id), duration);
      timersRef.current.set(id, timer);
    },
    [removeToast],
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      <style>{styleTag}</style>
      {children}
      <div style={containerStyle}>
        {toasts.map((t) => (
          <ToastCard key={t.id} item={t} onClose={removeToast} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
