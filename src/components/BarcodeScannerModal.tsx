"use client";

import { useEffect, useId, useRef, useState } from "react";
import { X, ScanBarcode, Camera, AlertCircle, Loader2 } from "lucide-react";

interface BarcodeScannerModalProps {
  isOpen: boolean;
  title?: string;
  onClose: () => void;
  onDetected: (code: string) => void;
}

export default function BarcodeScannerModal({
  isOpen,
  title = "Escanear código de barras / SKU",
  onClose,
  onDetected,
}: BarcodeScannerModalProps) {
  const rawId = useId();
  const containerId = `barcode-reader-${rawId.replace(/[^a-zA-Z0-9]/g, "")}`;
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const detectedRef = useRef(false);
  const onDetectedRef = useRef(onDetected);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onDetectedRef.current = onDetected;
    onCloseRef.current = onClose;
  }, [onDetected, onClose]);

  useEffect(() => {
    if (!isOpen) return;

    detectedRef.current = false;
    setStarting(true);
    setError(null);

    let cancelled = false;
    let html5QrCode: {
      stop: () => Promise<void>;
      clear: () => void;
      isScanning?: boolean;
    } | null = null;

    const startScanner = async () => {
      try {
        const mod = await import("html5-qrcode");
        if (cancelled) return;

        const scanner = new mod.Html5Qrcode(containerId, {
          verbose: false,
          formatsToSupport: [
            mod.Html5QrcodeSupportedFormats.EAN_13,
            mod.Html5QrcodeSupportedFormats.EAN_8,
            mod.Html5QrcodeSupportedFormats.UPC_A,
            mod.Html5QrcodeSupportedFormats.UPC_E,
            mod.Html5QrcodeSupportedFormats.CODE_128,
            mod.Html5QrcodeSupportedFormats.CODE_39,
            mod.Html5QrcodeSupportedFormats.QR_CODE,
          ],
        });
        html5QrCode = scanner;

        const config = {
          fps: 10,
          qrbox: { width: 260, height: 140 },
          aspectRatio: 1.5,
        };

        const handleSuccess = (decodedText: string) => {
          if (detectedRef.current) return;
          const cleaned = decodedText.trim();
          if (!cleaned) return;
          detectedRef.current = true;
          scanner
            .stop()
            .catch(() => {})
            .finally(() => {
              try {
                scanner.clear();
              } catch {
                // ignore
              }
              onDetectedRef.current(cleaned);
              onCloseRef.current();
            });
        };

        try {
          await scanner.start(
            { facingMode: "environment" },
            config,
            handleSuccess,
            () => {}
          );
        } catch {
          // Fallback para PC/notebooks sin cámara trasera
          const cameras = await mod.Html5Qrcode.getCameras();
          if (!cameras || cameras.length === 0) {
            throw new Error("No se detectó ninguna cámara disponible.");
          }
          await scanner.start(cameras[0].id, config, handleSuccess, () => {});
        }

        if (!cancelled) {
          setStarting(false);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setStarting(false);
          const msg =
            err instanceof Error
              ? err.message
              : "No se pudo acceder a la cámara.";
          setError(
            msg.toLowerCase().includes("permission") ||
              msg.toLowerCase().includes("notallowed")
              ? "Permiso de cámara denegado. Habilitá el acceso a la cámara en tu navegador (funciona por HTTPS o localhost)."
              : msg
          );
        }
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      if (html5QrCode) {
        const ref = html5QrCode;
        ref
          .stop()
          .catch(() => {})
          .finally(() => {
            try {
              ref.clear();
            } catch {
              // ignore
            }
          });
      }
    };
  }, [isOpen, containerId]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <ScanBarcode className="w-5 h-5 text-sky-400" />
            <h2 className="text-sm font-semibold text-white">{title}</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {error ? (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs leading-relaxed">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          ) : (
            <>
              <div className="relative rounded-xl overflow-hidden bg-black border border-slate-800 min-h-[240px] flex items-center justify-center">
                <div id={containerId} className="w-full" />
                {starting && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/90 text-slate-300 text-xs">
                    <Loader2 className="w-5 h-5 animate-spin text-sky-400" />
                    <span>Iniciando cámara...</span>
                  </div>
                )}
              </div>
              <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 text-center">
                <Camera className="w-3.5 h-3.5 text-sky-400" />
                Apuntá al código de barras (EAN, UPC, Code128) o QR de la caja.
              </p>
            </>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
