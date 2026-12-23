import { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { BagItem, formatPeso, FREE_SHIPPING_THRESHOLD_PHP } from '../types';

interface BagDrawerProps {
  open: boolean;
  items: BagItem[];
  onClose: () => void;
  onUpdateQty: (itemId: string, variant: string, delta: number) => void;
  onClearBag: () => void;
}

export function BagDrawer({ open, items, onClose, onUpdateQty, onClearBag }: BagDrawerProps) {
  const [orderRef, setOrderRef] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD_PHP - subtotal);

  const handleReserve = () => {
    const code = `VC-${Math.floor(1000 + Math.random() * 9000)}`;
    setOrderRef(code);
    onClearBag();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bag-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setOrderRef(null);
          onClose();
        }
      }}
    >
      <div className="bg-white w-full max-w-md h-full flex flex-col border-l border-[#dcd7d0] shadow-[-12px_0_40px_rgba(20,21,26,0.16)]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#dcd7d0]">
          <h2 id="bag-drawer-title" className="text-lg font-semibold text-[#38383a]">
            Your Drop Bag
          </h2>
          <button
            type="button"
            onClick={() => {
              setOrderRef(null);
              onClose();
            }}
            aria-label="Close bag"
            className="p-2 text-[#5e5c5a] hover:text-[#38383a] rounded-lg hover:bg-[#efece7] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {orderRef ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-xs text-[#1f5238] font-medium">
                Reservation saved · {orderRef}
              </p>
              <h3 className="text-2xl font-semibold text-[#38383a]">
                You are on the drop list
              </h3>
              <p className="text-sm text-[#5e5c5a] leading-relaxed">
                This is a preview reservation bag for your upcoming studio drop. No payment has been charged.
              </p>
              <button
                type="button"
                onClick={() => {
                  setOrderRef(null);
                  onClose();
                }}
                className="mt-4 px-5 py-2.5 text-sm font-medium text-[#f6f4f1] bg-[#8b1e24] rounded-lg hover:bg-[#6d1419] transition-colors cursor-pointer"
              >
                Continue browsing
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-14 text-center space-y-2">
              <p className="text-base font-medium text-[#38383a]">Your bag is empty</p>
              <p className="text-sm text-[#5e5c5a]">
                Add pins, stickers, keychains, or trinkets from the upcoming drop preview.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#dcd7d0]">
              {items.map((item) => (
                <li key={`${item.itemId}::${item.variant}`} className="py-4 flex gap-4">
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 object-cover rounded-lg bg-[#efece7] shrink-0"
                  />
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[#38383a] truncate">
                          {item.name}
                        </h3>
                        <span className="text-sm font-mono tabular-nums text-[#38383a] shrink-0">
                          {formatPeso(item.price * item.quantity)}
                        </span>
                      </div>
                      <p className="text-xs text-[#5e5c5a] mt-0.5">{item.variant}</p>
                    </div>
                    <div className="flex items-center gap-3 mt-2">
                      <div className="inline-flex items-center border border-[#c9c3ba] rounded-md">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.itemId, item.variant, -1)}
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="p-1.5 text-[#5e5c5a] hover:text-[#38383a] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-mono tabular-nums text-[#38383a]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.itemId, item.variant, 1)}
                          aria-label={`Increase quantity of ${item.name}`}
                          className="p-1.5 text-[#5e5c5a] hover:text-[#38383a] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {!orderRef && items.length > 0 && (
          <div className="px-6 py-5 border-t border-[#dcd7d0] space-y-4 bg-[#f6f4f1]">
            <p className="text-xs text-[#5e5c5a]">
              {remaining > 0 ? (
                <>
                  Add <span className="font-mono tabular-nums">{formatPeso(remaining)}</span> more for free tracked shipping on launch day.
                </>
              ) : (
                'Unlocked free tracked shipping on launch day.'
              )}
            </p>
            <div className="flex items-center justify-between text-base font-semibold text-[#38383a]">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatPeso(subtotal)}</span>
            </div>
            <button
              type="button"
              onClick={handleReserve}
              className="w-full py-3 text-sm font-medium text-[#f6f4f1] bg-[#8b1e24] rounded-lg hover:bg-[#6d1419] transition-colors cursor-pointer"
            >
              Reserve Pre-Order
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
