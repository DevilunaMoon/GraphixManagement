"use client";

import React, { useState, useEffect } from 'react';
import {
  X,
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
  RefreshCw,
  Download,
  ExternalLink,
  ArrowLeft,
} from 'lucide-react';

interface DocumentImageLightboxProps {
  isOpen: boolean;
  imageUrl: string | null;
  title?: string;
  downloadFilename?: string;
  onClose: () => void;
  autoOrientLandscape?: boolean;
  backLabel?: string;
}

export default function DocumentImageLightbox({
  isOpen,
  imageUrl,
  title = 'Document Image',
  downloadFilename = 'Document_Image.jpg',
  onClose,
  autoOrientLandscape = true,
  backLabel = 'Back',
}: DocumentImageLightboxProps) {
  const [rotation, setRotation] = useState<number>(0);
  const [defaultRotation, setDefaultRotation] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [isAutoOriented, setIsAutoOriented] = useState<boolean>(false);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);

  useEffect(() => {
    setRotation(0);
    setDefaultRotation(0);
    setZoom(1);
    setIsAutoOriented(false);
    setLoadedUrl(null);
  }, [isOpen, imageUrl]);

  useEffect(() => {
    if (!isOpen || !imageUrl) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowLeft') {
        setRotation((r) => r - 90);
      } else if (e.key === 'ArrowRight') {
        setRotation((r) => r + 90);
      } else if (e.key === '+' || e.key === '=') {
        setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))));
      } else if (e.key === '-') {
        setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))));
      } else if (e.key === '0') {
        setRotation(defaultRotation);
        setZoom(1);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, imageUrl, onClose, defaultRotation]);

  if (!isOpen || !imageUrl) return null;

  const normalizedRotation = ((rotation % 360) + 360) % 360;
  const isQuarterTurn = normalizedRotation === 90 || normalizedRotation === 270;

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    if (loadedUrl === imageUrl) return;
    setLoadedUrl(imageUrl);

    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (autoOrientLandscape && naturalHeight > naturalWidth) {
      setRotation(-90);
      setDefaultRotation(-90);
      setIsAutoOriented(true);
    } else {
      setRotation(0);
      setDefaultRotation(0);
      setIsAutoOriented(false);
    }
  };

  const triggerDownload = (url: string, filename: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleDownload = async () => {
    if (!imageUrl || isDownloading) return;
    setIsDownloading(true);
    let sourceUrl: string | null = null;
    let rotatedUrl: string | null = null;

    try {
      const res = await fetch(imageUrl, { mode: 'cors' });
      if (!res.ok) throw new Error('Fetch failed');
      const blob = await res.blob();
      sourceUrl = URL.createObjectURL(blob);

      if (normalizedRotation !== 0) {
        try {
          const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error('Image decode failed'));
            el.src = sourceUrl!;
          });

          const canvas = document.createElement('canvas');
          canvas.width = isQuarterTurn ? img.naturalHeight : img.naturalWidth;
          canvas.height = isQuarterTurn ? img.naturalWidth : img.naturalHeight;

          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Canvas 2D unavailable');

          ctx.translate(canvas.width / 2, canvas.height / 2);
          ctx.rotate((normalizedRotation * Math.PI) / 180);
          ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

          const rotatedBlob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.94)
          );

          if (rotatedBlob) {
            rotatedUrl = URL.createObjectURL(rotatedBlob);
            triggerDownload(rotatedUrl, downloadFilename);
            return;
          }
        } catch {
          // Fall back to direct blob download if canvas export fails
        }
      }

      triggerDownload(sourceUrl, downloadFilename);
    } catch {
      window.open(imageUrl, '_blank', 'noopener,noreferrer');
    } finally {
      setTimeout(() => {
        if (sourceUrl) URL.revokeObjectURL(sourceUrl);
        if (rotatedUrl) URL.revokeObjectURL(rotatedUrl);
      }, 1000);
      setIsDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[250] flex flex-col bg-black/92 backdrop-blur-md animate-in fade-in duration-150"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      {/* Top Header Bar */}
      <div
        className="w-full px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 bg-black/50 border-b border-white/10 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-white text-sm font-bold truncate">
            {title}
          </span>
          {isAutoOriented && rotation === defaultRotation ? (
            <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 shrink-0">
              Auto-oriented upright
            </span>
          ) : (
            normalizedRotation !== 0 && (
              <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/10 text-white/80 border border-white/15 shrink-0">
                {normalizedRotation}°
              </span>
            )
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors border border-white/15 cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>{backLabel}</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="p-1.5 text-white/80 hover:text-white bg-white/10 hover:bg-white/20 rounded-full transition-colors border border-white/15 cursor-pointer"
            title="Close image"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Center Stage */}
      <div className="flex-1 w-full min-h-0 flex items-center justify-center overflow-auto p-4 sm:p-6">
        <img
          src={imageUrl}
          alt={title}
          onLoad={handleImageLoad}
          draggable={false}
          onClick={(e) => e.stopPropagation()}
          style={{ transform: `rotate(${rotation}deg) scale(${zoom})` }}
          className={`object-contain rounded-2xl shadow-2xl border border-white/15 transition-transform duration-200 select-none ${
            isQuarterTurn ? 'max-w-[68vh] max-h-[84vw]' : 'max-w-[88vw] max-h-[68vh]'
          }`}
        />
      </div>

      {/* Bottom Floating Toolbar */}
      <div
        className="w-full px-4 py-3.5 flex justify-center shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center flex-wrap justify-center gap-1.5 sm:gap-2 px-3 py-2 rounded-2xl bg-gray-900/90 border border-white/15 shadow-2xl">
          <button
            type="button"
            onClick={() => setRotation((r) => r - 90)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-white/90 hover:text-white hover:bg-white/10 text-xs font-semibold transition-colors cursor-pointer border-none bg-transparent"
            title="Rotate Left (-90°)"
          >
            <RotateCcw size={15} />
            <span className="hidden sm:inline">Rotate Left</span>
          </button>
          <button
            type="button"
            onClick={() => setRotation((r) => r + 90)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-white/90 hover:text-white hover:bg-white/10 text-xs font-semibold transition-colors cursor-pointer border-none bg-transparent"
            title="Rotate Right (+90°)"
          >
            <RotateCw size={15} />
            <span className="hidden sm:inline">Rotate Right</span>
          </button>

          <div className="w-px h-5 bg-white/15 mx-0.5" />

          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
            disabled={zoom <= 0.5}
            className="p-1.5 rounded-xl text-white/90 hover:text-white hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer border-none bg-transparent"
            title="Zoom Out"
          >
            <ZoomOut size={16} />
          </button>
          <span className="text-white/90 text-xs font-bold min-w-[42px] text-center select-none">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
            disabled={zoom >= 2.5}
            className="p-1.5 rounded-xl text-white/90 hover:text-white hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer border-none bg-transparent"
            title="Zoom In"
          >
            <ZoomIn size={16} />
          </button>
          <button
            type="button"
            onClick={() => {
              setRotation(defaultRotation);
              setZoom(1);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/10 text-xs font-semibold transition-colors cursor-pointer border-none bg-transparent"
            title="Reset view"
          >
            <RefreshCw size={14} />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <div className="w-px h-5 bg-white/15 mx-0.5" />

          <a
            href={imageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 rounded-xl text-white/90 hover:text-white hover:bg-white/10 transition-colors"
            title="Open original in new tab"
          >
            <ExternalLink size={15} />
          </a>
          <button
            type="button"
            onClick={handleDownload}
            disabled={isDownloading}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white text-gray-900 hover:bg-purple-100 disabled:opacity-60 font-bold text-xs shadow-md cursor-pointer border-none transition-colors"
          >
            <Download size={14} />
            <span>{isDownloading ? 'Saving...' : 'Download Image'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

