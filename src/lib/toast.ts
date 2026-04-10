/**
 * Simple toast notification system
 * Displays temporary messages to users
 */

export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastOptions {
  type?: ToastType;
  duration?: number;
  position?: 'top-right' | 'top-center' | 'bottom-right' | 'bottom-center';
}

class ToastManager {
  private container: HTMLDivElement | null = null;
  private toasts: Map<string, HTMLDivElement> = new Map();

  private getContainer(): HTMLDivElement {
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.className = 'fixed top-4 right-4 z-50 flex flex-col gap-2';
      document.body.appendChild(this.container);
    }
    return this.container;
  }

  private getToastStyles(type: ToastType): string {
    const baseStyles = 'px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 min-w-[300px] max-w-[500px] animate-slide-in';

    const typeStyles = {
      success: 'bg-green-600 text-white',
      error: 'bg-red-600 text-white',
      warning: 'bg-yellow-600 text-white',
      info: 'bg-blue-600 text-white',
    };

    return `${baseStyles} ${typeStyles[type]}`;
  }

  private getIcon(type: ToastType): string {
    const icons = {
      success: '✓',
      error: '✕',
      warning: '⚠',
      info: 'ℹ',
    };
    return icons[type];
  }

  show(message: string, options: ToastOptions = {}): void {
    const {
      type = 'info',
      duration = 4000,
    } = options;

    const id = `toast-${Date.now()}-${Math.random()}`;
    const container = this.getContainer();

    // Create toast element
    const toast = document.createElement('div');
    toast.id = id;
    toast.className = this.getToastStyles(type);
    toast.innerHTML = `
      <span class="text-xl font-bold">${this.getIcon(type)}</span>
      <span class="flex-1">${message}</span>
      <button class="ml-2 text-white hover:text-gray-200" onclick="this.parentElement.remove()">✕</button>
    `;

    // Add to container
    container.appendChild(toast);
    this.toasts.set(id, toast);

    // Auto remove after duration
    setTimeout(() => {
      this.remove(id);
    }, duration);
  }

  remove(id: string): void {
    const toast = this.toasts.get(id);
    if (toast) {
      toast.style.animation = 'slide-out 0.3s ease-out';
      setTimeout(() => {
        toast.remove();
        this.toasts.delete(id);
      }, 300);
    }
  }

  success(message: string, duration?: number): void {
    this.show(message, { type: 'success', duration });
  }

  error(message: string, duration?: number): void {
    this.show(message, { type: 'error', duration });
  }

  warning(message: string, duration?: number): void {
    this.show(message, { type: 'warning', duration });
  }

  info(message: string, duration?: number): void {
    this.show(message, { type: 'info', duration });
  }
}

// Export singleton instance
export const toast = new ToastManager();

// Add animations to document
if (typeof document !== 'undefined') {
  const style = document.createElement('style');
  style.textContent = `
    @keyframes slide-in {
      from {
        transform: translateX(100%);
        opacity: 0;
      }
      to {
        transform: translateX(0);
        opacity: 1;
      }
    }

    @keyframes slide-out {
      from {
        transform: translateX(0);
        opacity: 1;
      }
      to {
        transform: translateX(100%);
        opacity: 0;
      }
    }
  `;
  document.head.appendChild(style);
}
