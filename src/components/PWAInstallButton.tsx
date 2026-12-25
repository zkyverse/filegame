import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const isInIframe =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.currentTarget.blur();
          void handleClick();
        }}
        className="pixel-btn font-pixel flex cursor-pointer items-center gap-1.5 bg-[#1f3b2e]/95 px-2.5 py-2 text-[9px] text-[#96f2d7] whitespace-nowrap shrink-0"
        title="Pasang Kage Climb di layar utama"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
          <path d="M12 3v12m0 0-4-4m4 4 4-4M4 19h16" strokeLinecap="square" />
        </svg>
        <span>INSTALL</span>
      </button>

      {showGuide &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0816]/82 p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="pixel-panel flex w-full max-w-sm flex-col gap-3.5 p-5 text-center">
              <img
                src="/pwa-192x192.png"
                alt="Logo Kage Climb"
                className="mx-auto h-16 w-16 border-2 border-[#d4a359] object-cover"
              />
              <h3 className="font-pixel text-sm text-[#ffd43b]">PASANG KAGE CLIMB</h3>
              {isInIframe ? (
                <p className="text-xs leading-relaxed text-[#f8efd4]">
                  Browser tidak mengizinkan install dari dalam frame pratinjau.<br />
                  1. Buka tautan game langsung di <strong>Google Chrome</strong> (bukan pratinjau / WhatsApp).<br />
                  2. Ketuk tombol <strong>INSTALL</strong> atau ikon <strong>⋮ → Instal aplikasi</strong>.<br />
                  3. Kage Climb siap terpasang dengan logo penuh!
                </p>
              ) : isIOS ? (
                <p className="text-xs leading-relaxed text-[#f8efd4]">
                  1. Ketuk tombol <strong>Bagikan (Share)</strong> di Safari.<br />
                  2. Pilih <strong>Tambahkan ke Layar Utama</strong>.<br />
                  3. Kage Climb siap dimainkan seperti aplikasi!
                </p>
              ) : (
                <p className="text-xs leading-relaxed text-[#f8efd4]">
                  1. Ketuk ikon <strong>titik tiga (⋮)</strong> di pojok kanan atas Chrome.<br />
                  2. Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.<br />
                  3. Pastikan kamu membuka lewat Chrome (bukan browser bawaan WhatsApp/IG).
                </p>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="pixel-btn font-pixel w-full cursor-pointer bg-[#d93829] py-2.5 text-xs text-white"
              >
                MENGERTI
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
