import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Upload,
  FolderOpen,
  Download,
  Archive,
  Trash2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Image as ImageIcon,
  X,
  ChevronLeft,
  ChevronRight,
  Github,
  Globe,
  AlertTriangle,
  Info,
  Loader2,
  StopCircle,
} from 'lucide-react';
import {
  extractIthmbFile,
  buildZipArchive,
  formatBytes,
} from './utils/ithmbDecoder';
import { translations } from './i18n';

export default function App() {
  const [lang, setLang] = useState('pt');
  const t = translations[lang];

  // Opções equivalentes às constantes de extrair.py
  const [removeBorders, setRemoveBorders] = useState(true);
  const [upscalePrimary, setUpscalePrimary] = useState(true);
  const [applySharpen, setApplySharpen] = useState(true);
  const [formatMode, setFormatMode] = useState('auto');

  // Estado de extração
  const [photos, setPhotos] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(null);
  const [skippedFiles, setSkippedFiles] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeFolder, setActiveFolder] = useState('ALL');
  const [isZipping, setIsZipping] = useState(false);
  const [zipProgress, setZipProgress] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState(null);

  const fileInputRef = useRef(null);
  const folderInputRef = useRef(null);
  const abortControllerRef = useRef(null);
  const photosRef = useRef([]);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  // Limpa ObjectURLs ao desmontar
  useEffect(() => {
    return () => {
      photosRef.current.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, []);

  const folders = useMemo(() => {
    const map = new Map();
    for (const p of photos) {
      map.set(p.folderName, (map.get(p.folderName) || 0) + 1);
    }
    return Array.from(map.entries());
  }, [photos]);

  const visiblePhotos = useMemo(() => {
    if (activeFolder === 'ALL') return photos;
    return photos.filter((p) => p.folderName === activeFolder);
  }, [photos, activeFolder]);

  // Navegação por teclado na Lightbox
  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) => (prev + 1) % visiblePhotos.length);
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) => (prev - 1 + visiblePhotos.length) % visiblePhotos.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxIndex, visiblePhotos.length]);

  const handleFiles = async (fileList) => {
    if (!fileList || fileList.length === 0) return;

    const ithmbFiles = Array.from(fileList).filter((f) =>
      f.name.toLowerCase().endsWith('.ithmb')
    );

    if (ithmbFiles.length === 0) {
      setErrorMsg(t.noIthmbFound);
      return;
    }

    setErrorMsg('');
    setSkippedFiles([]);
    setIsProcessing(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const skipped = [];

    try {
      for (let fIdx = 0; fIdx < ithmbFiles.length; fIdx++) {
        if (controller.signal.aborted) break;
        const file = ithmbFiles[fIdx];

        setProgress({
          fileIndex: fIdx + 1,
          totalFiles: ithmbFiles.length,
          fileName: file.name,
          current: 0,
          total: 0,
        });

        const result = await extractIthmbFile(
          file,
          {
            removeBorders,
            upscalePrimary,
            scaleFactor: 2,
            applySharpen,
            formatMode,
          },
          {
            onPhoto: (photo) => {
              setPhotos((prev) => [...prev, photo]);
            },
            onProgress: ({ fileName, current, total }) => {
              setProgress({
                fileIndex: fIdx + 1,
                totalFiles: ithmbFiles.length,
                fileName,
                current,
                total,
              });
            },
          },
          controller.signal
        );

        if (result.skipped) {
          skipped.push(result.fileName);
        }
      }

      if (skipped.length > 0) {
        setSkippedFiles(skipped);
      }
      if (controller.signal.aborted) {
        setErrorMsg(t.cancelled);
      }
    } catch (err) {
      console.error(err);
      setErrorMsg(err?.message || 'Erro ao processar arquivo .ithmb.');
    } finally {
      setIsProcessing(false);
      setProgress(null);
      abortControllerRef.current = null;
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (folderInputRef.current) folderInputRef.current.value = '';
    }
  };

  const handleCancel = () => {
    abortControllerRef.current?.abort();
  };

  const handleClear = () => {
    photos.forEach((p) => URL.revokeObjectURL(p.url));
    setPhotos([]);
    setSkippedFiles([]);
    setErrorMsg('');
    setActiveFolder('ALL');
    setLightboxIndex(null);
  };

  const triggerDownload = (blobOrUrl, fileName) => {
    const isBlob = blobOrUrl instanceof Blob;
    const url = isBlob ? URL.createObjectURL(blobOrUrl) : blobOrUrl;
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (isBlob) {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  const handleDownloadZip = async () => {
    if (visiblePhotos.length === 0 || isZipping) return;
    setIsZipping(true);
    setZipProgress(0);
    try {
      const zipBlob = await buildZipArchive(visiblePhotos, setZipProgress);
      const zipName =
        activeFolder === 'ALL'
          ? 'Fotos_Extraidas_HD.zip'
          : `${activeFolder}_PNGs.zip`;
      triggerDownload(zipBlob, zipName);
    } finally {
      setIsZipping(false);
      setZipProgress(0);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (isProcessing) return;
    handleFiles(e.dataTransfer.files);
  };

  const currentPhoto =
    lightboxIndex !== null && visiblePhotos[lightboxIndex]
      ? visiblePhotos[lightboxIndex]
      : null;

  const percent =
    progress && progress.total > 0
      ? Math.round((progress.current / progress.total) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-slate-950 bg-grid-pattern text-slate-100 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <ImageIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-bold tracking-tight text-sm sm:text-base text-white block leading-none">
                {t.title}
              </span>
              <span className="text-[11px] font-mono text-indigo-400">
                iPod Nano 6G · RGB565 → PNG
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'pt' ? 'en' : 'pt'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900/80 hover:border-indigo-500/50 text-xs font-mono text-slate-300 hover:text-white transition-colors"
            >
              <Globe className="w-3.5 h-3.5 text-indigo-400" />
              {lang === 'pt' ? 'PT-BR' : 'EN'}
            </button>

            <a
              href="https://github.com/MirosmarOliveira/ipod-photo-extractor"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900/80 hover:border-indigo-500/50 text-xs font-mono text-slate-300 hover:text-white transition-colors"
            >
              <Github className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">GitHub</span>
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        {/* Hero */}
        <section className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs font-mono">
            <ShieldCheck className="w-4 h-4" />
            {t.badge}
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight bg-gradient-to-r from-white via-indigo-100 to-cyan-200 bg-clip-text text-transparent">
            {t.title}
          </h1>
          <p className="text-slate-400 text-sm sm:text-base leading-relaxed">
            {t.subtitle}
          </p>
        </section>

        {/* Upload + Settings Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Dropzone */}
          <div className="lg:col-span-7 space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!isProcessing) setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => !isProcessing && fileInputRef.current?.click()}
              className={`relative rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center transition-all cursor-pointer ${
                isDragging
                  ? 'border-indigo-400 bg-indigo-500/10 scale-[1.01]'
                  : 'border-slate-700/80 bg-slate-900/60 hover:border-indigo-500/60 hover:bg-slate-900/90'
              } ${isProcessing ? 'opacity-60 cursor-not-allowed' : ''}`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".ithmb"
                multiple
                className="hidden"
                onChange={(e) => handleFiles(e.target.files)}
              />
              <input
                ref={folderInputRef}
                type="file"
                webkitdirectory=""
                directory=""
                multiple
                className="hidden"
                onChange={(e) => handleFiles(e.target.files)}
              />

              <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center mb-4">
                <Upload className="w-7 h-7 text-indigo-400" />
              </div>

              <h2 className="text-base sm:text-lg font-semibold text-white">
                {t.dropTitle}
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1.5 font-mono">
                {t.dropSubtitle}
              </p>

              <div
                className="mt-6 flex flex-wrap items-center justify-center gap-3"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  {t.selectFiles}
                </button>

                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => folderInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 disabled:opacity-50 text-sm font-medium text-slate-200 transition-colors"
                >
                  <FolderOpen className="w-4 h-4 text-cyan-400" />
                  {t.selectFolder}
                </button>
              </div>
            </div>

            {/* Progress Bar */}
            {isProcessing && progress && (
              <div className="rounded-2xl border border-indigo-500/30 bg-indigo-950/30 p-4 space-y-3">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <Loader2 className="w-4 h-4 text-indigo-400 animate-spin shrink-0" />
                    <span className="font-mono text-indigo-200 truncate">
                      {t.processing} ({progress.fileIndex}/{progress.totalFiles}):{' '}
                      <strong>{progress.fileName}</strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-mono shrink-0"
                  >
                    <StopCircle className="w-3.5 h-3.5" />
                    {t.cancel}
                  </button>
                </div>

                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all duration-150"
                    style={{ width: `${percent}%` }}
                  />
                </div>

                <div className="flex justify-between text-xs font-mono text-slate-400">
                  <span>
                    {progress.current} / {progress.total || '?'}
                  </span>
                  <span>{percent}%</span>
                </div>
              </div>
            )}

            {/* Alerts */}
            {errorMsg && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 flex items-start gap-2.5 text-sm text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {skippedFiles.length > 0 && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                  {t.skippedNotice}
                </div>
                <p className="font-mono text-amber-300/90">{skippedFiles.join(', ')}</p>
              </div>
            )}
          </div>

          {/* Settings Card */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-2 text-white font-semibold">
              <SlidersHorizontal className="w-4 h-4 text-indigo-400" />
              <h3>{t.settingsTitle}</h3>
            </div>

            <div className="space-y-3.5">
              <label className="flex items-start justify-between gap-3 cursor-pointer">
                <div>
                  <span className="text-sm font-medium text-slate-200 block">
                    {t.removeBorders}
                  </span>
                  <span className="text-xs text-slate-400">{t.removeBordersDesc}</span>
                </div>
                <input
                  type="checkbox"
                  checked={removeBorders}
                  disabled={isProcessing}
                  onChange={(e) => setRemoveBorders(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-slate-600 bg-slate-800 text-indigo-500 focus:ring-indigo-500"
                />
              </label>

              <label className="flex items-start justify-between gap-3 cursor-pointer">
                <div>
                  <span className="text-sm font-medium text-slate-200 flex items-center gap-1.5">
                    {t.upscale}
                    <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  </span>
                  <span className="text-xs text-slate-400">{t.upscaleDesc}</span>
                </div>
                <input
                  type="checkbox"
                  checked={upscalePrimary}
                  disabled={isProcessing}
                  onChange={(e) => setUpscalePrimary(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-slate-600 bg-slate-800 text-indigo-500 focus:ring-indigo-500"
                />
              </label>

              <label
                className={`flex items-start justify-between gap-3 ${
                  upscalePrimary ? 'cursor-pointer' : 'opacity-45 cursor-not-allowed'
                }`}
              >
                <div>
                  <span className="text-sm font-medium text-slate-200 block">
                    {t.sharpen}
                  </span>
                  <span className="text-xs text-slate-400">{t.sharpenDesc}</span>
                </div>
                <input
                  type="checkbox"
                  checked={applySharpen}
                  disabled={isProcessing || !upscalePrimary}
                  onChange={(e) => setApplySharpen(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-slate-600 bg-slate-800 text-indigo-500 focus:ring-indigo-500"
                />
              </label>

              <div className="pt-2 border-t border-slate-800 space-y-1.5">
                <label className="text-xs font-mono uppercase tracking-wider text-slate-400 block">
                  {t.formatLabel}
                </label>
                <select
                  value={formatMode}
                  disabled={isProcessing}
                  onChange={(e) => setFormatMode(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs sm:text-sm text-slate-200 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="auto">{t.formatAuto}</option>
                  <option value="1093">{t.format1093}</option>
                  <option value="1092">{t.format1092}</option>
                </select>
              </div>
            </div>

            <p className="text-[11px] leading-relaxed text-slate-400 border-t border-slate-800 pt-3 flex items-start gap-2">
              <Info className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
              <span>{t.upscaleDisclaimer}</span>
            </p>
          </div>
        </section>

        {/* Gallery Section */}
        <section className="space-y-5">
          {photos.length > 0 ? (
            <>
              {/* Toolbar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs font-mono font-semibold">
                    {visiblePhotos.length} {t.photosExtracted}
                  </span>

                  {folders.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => setActiveFolder('ALL')}
                        className={`px-3 py-1 rounded-full text-xs font-mono transition-colors ${
                          activeFolder === 'ALL'
                            ? 'bg-slate-100 text-slate-950 font-semibold'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {t.allFiles} ({photos.length})
                      </button>
                      {folders.map(([name, count]) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => setActiveFolder(name)}
                          className={`px-3 py-1 rounded-full text-xs font-mono transition-colors ${
                            activeFolder === name
                              ? 'bg-slate-100 text-slate-950 font-semibold'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          {name} ({count})
                        </button>
                      ))}
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    disabled={isZipping || isProcessing}
                    onClick={handleDownloadZip}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-emerald-600/20 transition-colors"
                  >
                    {isZipping ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        {t.zipping} {zipProgress}%
                      </>
                    ) : (
                      <>
                        <Archive className="w-4 h-4" />
                        {t.downloadZip}
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={handleClear}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-500/20 hover:text-rose-300 border border-slate-700 hover:border-rose-500/30 disabled:opacity-50 text-xs sm:text-sm text-slate-300 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span className="hidden sm:inline">{t.clearAll}</span>
                  </button>
                </div>
              </div>

              {/* Photo Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {visiblePhotos.map((photo, idx) => (
                  <div
                    key={photo.id}
                    className="group rounded-2xl border border-slate-800 bg-slate-900/70 overflow-hidden hover:border-indigo-500/50 transition-all flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => setLightboxIndex(idx)}
                      className="relative aspect-square bg-slate-950 overflow-hidden flex items-center justify-center focus:outline-none"
                      title={t.viewPhoto}
                    >
                      <img
                        src={photo.url}
                        alt={photo.fileName}
                        loading="lazy"
                        className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-slate-950/80 backdrop-blur text-[10px] font-mono text-slate-300 border border-slate-800">
                        {photo.width}×{photo.height}
                      </span>
                    </button>

                    <div className="p-2.5 flex items-center justify-between gap-2 border-t border-slate-800/80">
                      <div className="min-w-0">
                        <p className="text-xs font-mono text-slate-200 truncate">
                          {photo.fileName}
                        </p>
                        <p className="text-[10px] font-mono text-slate-500 truncate">
                          {photo.folderName} · {formatBytes(photo.sizeBytes)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          triggerDownload(photo.url, `${photo.folderName}_${photo.fileName}`)
                        }
                        title={t.downloadPng}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-indigo-600 text-slate-300 hover:text-white transition-colors shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-10 text-center space-y-2">
              <ImageIcon className="w-10 h-10 text-slate-600 mx-auto" />
              <h3 className="text-base font-semibold text-slate-300">
                {t.emptyGalleryTitle}
              </h3>
              <p className="text-sm text-slate-500 max-w-xl mx-auto">
                {t.emptyGalleryDesc}
              </p>
            </div>
          )}
        </section>

        {/* How-to Guide */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">{t.guideTitle}</h2>
          <ol className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-300">
            {t.guideSteps.map((step, i) => (
              <li
                key={i}
                className="flex items-start gap-3 rounded-xl bg-slate-950/60 border border-slate-800/80 p-3.5"
              >
                <span className="w-6 h-6 rounded-lg bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <span className="text-xs sm:text-sm leading-relaxed text-slate-300">
                  {step}
                </span>
              </li>
            ))}
          </ol>
          <p className="text-xs text-slate-400 pt-1">{t.privacyNote}</p>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 py-6 text-center text-xs text-slate-500 px-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            Desenvolvido por{' '}
            <a
              href="https://mirosmaroliveira.github.io/me/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-400 hover:underline font-medium"
            >
              Mirosmar Oliveira
            </a>
          </span>
          <span>
            {t.pythonNote}{' '}
            <a
              href="https://github.com/MirosmarOliveira/ipod-photo-extractor"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-300 hover:text-white underline"
            >
              {t.pythonLink}
            </a>
          </span>
        </div>
      </footer>

      {/* Lightbox Modal */}
      {currentPhoto && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative max-w-4xl w-full rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
              <div className="min-w-0">
                <p className="text-sm font-mono text-white truncate">
                  {currentPhoto.folderName}/{currentPhoto.fileName}
                </p>
                <p className="text-xs font-mono text-slate-400">
                  {currentPhoto.originalWidth}×{currentPhoto.originalHeight} →{' '}
                  {currentPhoto.width}×{currentPhoto.height} ·{' '}
                  {formatBytes(currentPhoto.sizeBytes)}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    triggerDownload(
                      currentPhoto.url,
                      `${currentPhoto.folderName}_${currentPhoto.fileName}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t.downloadPng}
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  title={t.close}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="relative bg-black flex items-center justify-center max-h-[75vh] min-h-[320px]">
              <img
                src={currentPhoto.url}
                alt={currentPhoto.fileName}
                className="max-h-[75vh] w-auto object-contain"
              />

              {visiblePhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex(
                        (lightboxIndex - 1 + visiblePhotos.length) % visiblePhotos.length
                      )
                    }
                    className="absolute left-3 p-2 rounded-full bg-slate-900/80 hover:bg-slate-800 border border-slate-700 text-white"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex((lightboxIndex + 1) % visiblePhotos.length)
                    }
                    className="absolute right-3 p-2 rounded-full bg-slate-900/80 hover:bg-slate-800 border border-slate-700 text-white"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
