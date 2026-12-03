import { useEffect } from 'react';
import { X, Ruler } from 'lucide-react';

interface SizeGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  category: 'dresses' | 'jewellery';
}

const DRESS_SIZE_ROWS = [
  { size: 'XS', bust: '34', waist: '28', hip: '37', length: '48' },
  { size: 'S', bust: '36', waist: '30', hip: '39', length: '48' },
  { size: 'M', bust: '38', waist: '32', hip: '41', length: '49' },
  { size: 'L', bust: '40', waist: '34', hip: '43', length: '49' },
  { size: 'XL', bust: '42', waist: '36', hip: '45', length: '50' },
  { size: 'XXL', bust: '44', waist: '38', hip: '47', length: '50' },
];

const BANGLE_SIZE_ROWS = [
  { size: '2.4', diameterIn: '2.25"', diameterMm: '57.2 mm', fit: 'Small / Medium Wrist' },
  { size: '2.6', diameterIn: '2.37"', diameterMm: '60.3 mm', fit: 'Medium Wrist' },
  { size: '2.8', diameterIn: '2.50"', diameterMm: '63.5 mm', fit: 'Large Wrist' },
];

export function SizeGuideModal({ isOpen, onClose, category }: SizeGuideModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Size Guide"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={onClose}
        className="fixed inset-0 bg-espresso/50 backdrop-blur-[2px]"
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-lg bg-card border border-border rounded-[6px] shadow-[var(--shadow-dropdown)] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-cream/60">
          <div className="flex items-center gap-2">
            <Ruler className="w-4 h-4 text-gold-dark" aria-hidden="true" />
            <h2 className="font-serif text-2xl font-medium text-espresso">
              {category === 'jewellery' ? 'Jewellery & Bangle Size Guide' : "Women's Dress Size Guide"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Size Guide"
            className="w-9 h-9 inline-flex items-center justify-center text-muted hover:text-espresso rounded-[4px]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {category === 'jewellery' ? (
            <>
              <p className="text-xs text-muted leading-relaxed">
                Necklaces and earrings are Free Size with adjustable dori/clasps. For bangles, measure
                the inner diameter of an existing well-fitting bangle:
              </p>
              <div className="overflow-x-auto border border-border rounded-[4px]">
                <table className="w-full text-sm text-left">
                  <thead className="bg-beige/70 text-xs uppercase text-espresso font-bold">
                    <tr>
                      <th className="px-4 py-2.5">Size</th>
                      <th className="px-4 py-2.5">Inner Diameter (in)</th>
                      <th className="px-4 py-2.5">Inner Diameter (mm)</th>
                      <th className="px-4 py-2.5">Recommended Fit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border tabular-nums">
                    {BANGLE_SIZE_ROWS.map((row) => (
                      <tr key={row.size} className="bg-card">
                        <td className="px-4 py-2.5 font-bold text-espresso">{row.size}</td>
                        <td className="px-4 py-2.5 text-muted">{row.diameterIn}</td>
                        <td className="px-4 py-2.5 text-muted">{row.diameterMm}</td>
                        <td className="px-4 py-2.5 text-espresso">{row.fit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <>
              <p className="text-xs text-muted leading-relaxed">
                All garment measurements are in inches. If you are between two sizes, we recommend
                sizing up for a relaxed festive drape.
              </p>
              <div className="overflow-x-auto border border-border rounded-[4px]">
                <table className="w-full text-sm text-left">
                  <thead className="bg-beige/70 text-xs uppercase text-espresso font-bold">
                    <tr>
                      <th className="px-3.5 py-2.5">Size</th>
                      <th className="px-3.5 py-2.5">Bust</th>
                      <th className="px-3.5 py-2.5">Waist</th>
                      <th className="px-3.5 py-2.5">Hip</th>
                      <th className="px-3.5 py-2.5">Length</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border tabular-nums">
                    {DRESS_SIZE_ROWS.map((row) => (
                      <tr key={row.size} className="bg-card">
                        <td className="px-3.5 py-2.5 font-bold text-espresso">{row.size}</td>
                        <td className="px-3.5 py-2.5 text-muted">{row.bust}&quot;</td>
                        <td className="px-3.5 py-2.5 text-muted">{row.waist}&quot;</td>
                        <td className="px-3.5 py-2.5 text-muted">{row.hip}&quot;</td>
                        <td className="px-3.5 py-2.5 text-muted">{row.length}&quot;</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <p className="text-[11px] text-muted bg-cream border border-border rounded-[4px] px-3.5 py-2.5">
            Please verify your size carefully before ordering—AHRA follows a strict No Return and No
            Refund policy.
          </p>
        </div>
      </div>
    </div>
  );
}
