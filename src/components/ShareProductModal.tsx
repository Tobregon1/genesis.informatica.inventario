"use client";

import { useEffect, useState } from "react";
import {
  X,
  Copy,
  Check,
  MessageCircle,
  ExternalLink,
  Share2,
} from "lucide-react";
import { Product } from "@/types/inventory";
import { buildProductShareText } from "@/utils/format";

interface ShareProductModalProps {
  product: Product | null;
  onClose: () => void;
}

export default function ShareProductModal({
  product,
  onClose,
}: ShareProductModalProps) {
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!product) return;
    setText(buildProductShareText(product));
    setCopied(false);
  }, [product]);

  if (!product) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback en navegadores sin permiso clipboard
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Share2 className="w-5 h-5 text-sky-400" />
            <h2 className="text-base font-semibold text-white">
              Compartir por WhatsApp / IG
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {product.imagen_url && (
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-950 border border-slate-800">
              <img
                src={product.imagen_url}
                alt={product.nombre}
                className="w-14 h-14 rounded-lg object-cover bg-slate-900 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-white truncate">
                  {product.nombre}
                </p>
                <a
                  href={product.imagen_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300 mt-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  Abrir foto para descargar / adjuntar
                </a>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Mensaje listo para enviar (podés editarlo antes)
            </label>
            <textarea
              rows={7}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100 leading-relaxed focus:outline-none focus:border-sky-500 resize-none"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-medium text-xs transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  ¡Texto copiado!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-sky-400" />
                  Copiar texto
                </>
              )}
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Abrir en WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
