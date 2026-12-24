import { IonIcon } from '@ionic/react';
import { moonOutline, sunnyOutline } from 'ionicons/icons';
import { useTheme } from '../context/ThemeContext';

/** Round icon button that switches between Warm Vanilla and Warm Espresso. */
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const nextLabel = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full border border-line bg-surface text-taupe transition hover:border-brand/40 hover:text-brand active:scale-95 ${className}`}
      aria-label={`Switch to ${nextLabel} mode`}
      title={`Switch to ${nextLabel} mode`}
    >
      <IonIcon
        icon={theme === 'dark' ? sunnyOutline : moonOutline}
        className="text-[18px]"
        aria-hidden="true"
      />
    </button>
  );
}
