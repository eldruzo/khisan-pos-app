import { CookingPot } from '@phosphor-icons/react/dist/ssr';
import { cn } from '../ui/cn';

export function Logo({ inverted, compact }: { inverted?: boolean; compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className={cn('flex h-10 w-10 items-center justify-center rounded-[12px]', inverted ? 'bg-on-accent text-accent' : 'bg-accent text-on-accent')}>
        <CookingPot size={22} weight="fill" />
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block text-[1.0625rem] font-bold">Khisan</span>
          <span className={cn('block text-xs', inverted ? 'text-on-accent/75' : 'text-muted')}>Restaurant &amp; POS</span>
        </span>
      )}
    </div>
  );
}
