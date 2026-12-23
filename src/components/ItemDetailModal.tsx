import { useEffect, useState } from 'react';
import { X, Plus, Minus, Heart, Check } from 'lucide-react';
import { AddOnOption, MenuCategory, MenuItem, MomoRow } from '../types/menu';
import { formatRupees } from '../data/menuData';

export type DetailTarget =
  | { kind: 'item'; category: MenuCategory; item: MenuItem }
  | { kind: 'momo'; category: MenuCategory; row: MomoRow };

interface ItemDetailModalProps {
  target: DetailTarget | null;
  onClose: () => void;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onAddToTray: (payload: {
    itemId: string;
    categoryId: string;
    categoryName: string;
    name: string;
    variant?: 'Steam' | 'Fried';
    unitPrice: number;
    addOns: AddOnOption[];
    specialNote: string;
    quantity: number;
  }) => void;
}

export function ItemDetailModal({
  target,
  onClose,
  isFavorite,
  onToggleFavorite,
  onAddToTray,
}: ItemDetailModalProps) {
  const [selectedVariant, setSelectedVariant] = useState<'Steam' | 'Fried'>('Steam');
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>([]);
  const [specialNote, setSpecialNote] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!target) return;
    setSelectedAddOnIds([]);
    setSpecialNote('');
    setQuantity(1);
    if (target.kind === 'momo') {
      setSelectedVariant(target.row.steamPrice !== null ? 'Steam' : 'Fried');
    }
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [target, onClose]);

  if (!target) return null;

  const isMomo = target.kind === 'momo';
  const id = isMomo ? target.row.id : target.item.id;
  const name = isMomo ? `${target.row.name} Momos` : target.item.name;
  const note = isMomo ? target.row.note : target.item.note;

  // Don't show "Extra Dip" pairing option when the item itself IS "Extra Dip"
  const availableAddOns =
    target.kind === 'item' && target.item.id !== 'fries-extra-dip'
      ? target.category.addOns ?? []
      : [];

  const unitPrice = isMomo
    ? selectedVariant === 'Steam' && target.row.steamPrice !== null
      ? target.row.steamPrice
      : target.row.friedPrice
    : target.item.price;

  const chosenAddOns = availableAddOns.filter((a) =>
    selectedAddOnIds.includes(a.id)
  );
  const addOnsSum = chosenAddOns.reduce((acc, a) => acc + a.price, 0);
  const lineTotal = (unitPrice + addOnsSum) * quantity;

  const toggleAddOn = (addOnId: string) => {
    setSelectedAddOnIds((prev) =>
      prev.includes(addOnId)
        ? prev.filter((x) => x !== addOnId)
        : [...prev, addOnId]
    );
  };

  const handleConfirm = () => {
    onAddToTray({
      itemId: id,
      categoryId: target.category.id,
      categoryName: target.category.name,
      name: isMomo ? target.row.name : target.item.name,
      variant: isMomo ? selectedVariant : undefined,
      unitPrice,
      addOns: chosenAddOns,
      specialNote: specialNote.trim(),
      quantity,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#282820]/50 backdrop-blur-[2px] p-0 sm:p-6 animate-fade-in-soft"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[520px] max-h-[90svh] flex flex-col bg-[#F4EBDD] text-[#282820] border-t sm:border border-[#DDD0BC] rounded-t-[16px] sm:rounded-[4px] shadow-[0_28px_80px_-20px_rgba(40,40,32,0.35)] animate-slide-up-sheet overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="px-6 pt-5 pb-4 flex items-center justify-between border-b border-[#DDD0BC]">
          <span className="text-[11px] font-medium tracking-[0.18em] uppercase text-[#79543C]">
            {target.category.name}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onToggleFavorite(id)}
              aria-label={isFavorite ? 'Remove from saved' : 'Save dish'}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#79543C] hover:text-[#174B36] transition-colors cursor-pointer"
            >
              <Heart
                className={`w-4 h-4 stroke-[1.7] ${
                  isFavorite ? 'fill-[#174B36] text-[#174B36]' : ''
                }`}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close customization"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#58554A] hover:text-[#174B36] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5 stroke-[1.6]" />
            </button>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          <div>
            <div className="flex items-baseline justify-between gap-4">
              <h2
                id="detail-modal-title"
                className="font-serif text-[30px] leading-[1.1] font-medium text-[#174B36]"
              >
                {name}
              </h2>
              <span className="text-[19px] font-medium tabular-nums text-[#282820] shrink-0">
                {formatRupees(unitPrice)}
              </span>
            </div>
            <p className="mt-2.5 text-[14px] leading-[1.65] text-[#58554A]">
              {note}
            </p>
          </div>

          {/* Momos variant selector */}
          {isMomo && (
            <div className="pt-5 border-t border-[#DDD0BC]">
              <p className="text-[12px] font-medium tracking-[0.14em] uppercase text-[#79543C] mb-3">
                Choose Preparation
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={target.row.steamPrice === null}
                  onClick={() => setSelectedVariant('Steam')}
                  className={`flex items-center justify-between px-4 min-h-[48px] border rounded-[2px] text-[14px] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    selectedVariant === 'Steam' && target.row.steamPrice !== null
                      ? 'border-[#174B36] bg-[#174B36] text-[#F4EBDD]'
                      : 'border-[#DDD0BC] bg-[#F9F4EB] text-[#282820] hover:border-[#174B36]'
                  }`}
                >
                  <span>Steam</span>
                  <span className="tabular-nums font-medium">
                    {target.row.steamPrice !== null
                      ? formatRupees(target.row.steamPrice)
                      : '—'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedVariant('Fried')}
                  className={`flex items-center justify-between px-4 min-h-[48px] border rounded-[2px] text-[14px] transition-colors cursor-pointer ${
                    selectedVariant === 'Fried'
                      ? 'border-[#174B36] bg-[#174B36] text-[#F4EBDD]'
                      : 'border-[#DDD0BC] bg-[#F9F4EB] text-[#282820] hover:border-[#174B36]'
                  }`}
                >
                  <span>Fried</span>
                  <span className="tabular-nums font-medium">
                    {formatRupees(target.row.friedPrice)}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Category Add-ons */}
          {availableAddOns.length > 0 && (
            <div className="pt-5 border-t border-[#DDD0BC]">
              <div className="flex items-baseline justify-between mb-3">
                <p className="text-[12px] font-medium tracking-[0.14em] uppercase text-[#79543C]">
                  {target.category.addOnHeading || 'Optional Add-ons'}
                </p>
                <span className="text-[12px] text-[#58554A]">Optional</span>
              </div>
              <div className="space-y-2.5">
                {availableAddOns.map((addOn) => {
                  const checked = selectedAddOnIds.includes(addOn.id);
                  return (
                    <button
                      key={addOn.id}
                      type="button"
                      onClick={() => toggleAddOn(addOn.id)}
                      className={`w-full flex items-center justify-between px-4 min-h-[48px] border rounded-[2px] text-[14px] transition-colors cursor-pointer ${
                        checked
                          ? 'border-[#174B36] bg-[#ECE0CE]/80 text-[#174B36]'
                          : 'border-[#DDD0BC] bg-[#F9F4EB] text-[#282820] hover:border-[#174B36]/60'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <span
                          className={`w-4 h-4 rounded-[2px] border flex items-center justify-center transition-colors ${
                            checked
                              ? 'bg-[#174B36] border-[#174B36] text-[#F4EBDD]'
                              : 'border-[#79543C]/60'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3 stroke-[2.5]" />}
                        </span>
                        <span className="font-medium">{addOn.name}</span>
                      </span>
                      <span className="tabular-nums text-[#58554A]">
                        +{formatRupees(addOn.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Special note */}
          <div className="pt-5 border-t border-[#DDD0BC]">
            <label
              htmlFor="special-note-input"
              className="block text-[12px] font-medium tracking-[0.14em] uppercase text-[#79543C] mb-2.5"
            >
              Table Note (Optional)
            </label>
            <textarea
              id="special-note-input"
              rows={2}
              value={specialNote}
              onChange={(e) => setSpecialNote(e.target.value)}
              placeholder="Less spicy, extra oregano, serve together..."
              className="w-full px-3.5 py-2.5 text-[14px] bg-[#F9F4EB] border border-[#DDD0BC] rounded-[2px] text-[#282820] placeholder:text-[#58554A]/60 focus:border-[#174B36] resize-none"
            />
          </div>
        </div>

        {/* Sticky action footer */}
        <div className="px-6 py-4 bg-[#F9F4EB] border-t border-[#DDD0BC] flex items-center gap-4">
          <div className="flex items-center border border-[#DDD0BC] bg-[#F4EBDD] rounded-[2px] h-[48px]">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="Decrease quantity"
              className="w-11 h-full flex items-center justify-center text-[#174B36] hover:bg-[#ECE0CE] transition-colors cursor-pointer"
            >
              <Minus className="w-4 h-4 stroke-[1.75]" />
            </button>
            <span className="w-8 text-center text-[15px] font-medium tabular-nums">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              aria-label="Increase quantity"
              className="w-11 h-full flex items-center justify-center text-[#174B36] hover:bg-[#ECE0CE] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[1.75]" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleConfirm}
            className="flex-1 min-h-[48px] px-5 bg-[#174B36] text-[#F4EBDD] text-[13px] font-medium tracking-[0.08em] uppercase rounded-[2px] hover:bg-[#113A29] transition-colors active:scale-[0.99] flex items-center justify-between gap-2 cursor-pointer whitespace-nowrap"
          >
            <span>Add to Tray</span>
            <span className="tabular-nums text-[#D8B987] font-semibold">
              {formatRupees(lineTotal)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
