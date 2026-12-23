import { VontibeyLogo } from './VontibeyLogo';

export type AppView = 'store' | 'developer';

interface HeaderProps {
  activeView: AppView;
  isAdmin: boolean;
  bagCount: number;
  onNavigate: (view: AppView, hash?: string) => void;
  onOpenBag: () => void;
  onOpenSubmit: () => void;
}

export function Header({
  activeView,
  isAdmin,
  bagCount,
  onNavigate,
  onOpenBag,
  onOpenSubmit,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#38383a]/95 backdrop-blur-sm border-b border-[#4a4a4d]">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onNavigate('store', 'top')}
          className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#f6f4f1] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <VontibeyLogo color="#f6f4f1" className="w-6 h-5 shrink-0" />
          <span>VONTIBEY crafts</span>
        </button>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#dad5ce]"
        >
          <button
            type="button"
            onClick={() => onNavigate('store', 'board')}
            className={`hover:text-[#f6f4f1] transition-colors whitespace-nowrap shrink-0 hover:underline underline-offset-4 cursor-pointer ${
              activeView === 'store' ? '' : 'opacity-85'
            }`}
          >
            Design Board
          </button>
          <button
            type="button"
            onClick={() => onNavigate('store', 'shop')}
            className="hover:text-[#f6f4f1] transition-colors whitespace-nowrap shrink-0 hover:underline underline-offset-4 cursor-pointer"
          >
            Shop Drop
          </button>
          {isAdmin ? (
            <button
              type="button"
              onClick={() => onNavigate('developer')}
              className={`hover:text-[#f6f4f1] transition-colors whitespace-nowrap shrink-0 hover:underline underline-offset-4 cursor-pointer ${
                activeView === 'developer' ? 'text-[#f6f4f1] underline underline-offset-4' : ''
              }`}
            >
              Developer
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('store', 'how-it-works')}
              className="hover:text-[#f6f4f1] transition-colors whitespace-nowrap shrink-0 hover:underline underline-offset-4 cursor-pointer"
            >
              How It Works
            </button>
          )}
          <button
            type="button"
            onClick={onOpenBag}
            className="hover:text-[#f6f4f1] transition-colors whitespace-nowrap shrink-0 hover:underline underline-offset-4 cursor-pointer"
          >
            Bag (<span className="font-mono tabular-nums">{bagCount}</span>)
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenBag}
            className="md:hidden text-sm font-medium text-[#f6f4f1] whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={`Open bag with ${bagCount} items`}
          >
            Bag (<span className="font-mono tabular-nums">{bagCount}</span>)
          </button>
          <button
            type="button"
            onClick={onOpenSubmit}
            className="px-4 py-2 text-sm font-medium text-[#f6f4f1] bg-[#8b1e24] rounded-lg hover:bg-[#a1252c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Submit Design
          </button>
        </div>
      </div>
    </header>
  );
}
