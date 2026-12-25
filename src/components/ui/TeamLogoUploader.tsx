'use client';

import React, { useRef, useState } from 'react';
import { TeamLogoPreset } from '@/types';
import { TeamAvatar } from './ShuttleIcon';
import { ImagePlus, RefreshCw, Trash2 } from 'lucide-react';

const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);

async function compressImageToDataUrl(file: File): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read image file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  // Resize/compress via canvas up to 256x256 to keep MongoDB documents compact and fast
  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 256;
      let width = img.width || maxDim;
      let height = img.height || maxDim;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not initialize image compressor.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const outputMime = file.type === 'image/png' ? 'image/png' : 'image/webp';
      resolve(canvas.toDataURL(outputMime, 0.85));
    };
    img.onerror = () => reject(new Error('Could not decode the selected image.'));
    img.src = rawUrl;
  });
}

export function TeamLogoUploader({
  teamName,
  color,
  logoPreset,
  logoDataUrl,
  onChangeLogo,
}: {
  teamName: string;
  color: string;
  logoPreset?: TeamLogoPreset;
  logoDataUrl?: string;
  onChangeLogo: (dataUrl: string | undefined) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [processing, setProcessing] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type.toLowerCase())) {
      setError('Please select a PNG, JPG, or WEBP image.');
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image must be under 10 MB.');
      e.target.value = '';
      return;
    }

    try {
      setProcessing(true);
      const compressed = await compressImageToDataUrl(file);
      onChangeLogo(compressed);
    } catch {
      setError('Could not process the selected image.');
    } finally {
      setProcessing(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2.5">
        <TeamAvatar
          team={{
            name: teamName || 'Team',
            color,
            logoPreset,
            logoDataUrl,
          }}
          size="md"
        />

        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            disabled={processing}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#17182C]/15 px-3 py-1.5 text-xs font-bold text-[#17182C] hover:border-[#2638C7] hover:text-[#2638C7] cursor-pointer disabled:opacity-50"
          >
            {logoDataUrl ? (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{processing ? 'Processing...' : 'Change Logo'}</span>
              </>
            ) : (
              <>
                <ImagePlus className="w-3.5 h-3.5 text-[#2638C7]" />
                <span>{processing ? 'Processing...' : 'Upload Team Logo'}</span>
              </>
            )}
          </button>

          {logoDataUrl && (
            <button
              type="button"
              onClick={() => {
                setError('');
                onChangeLogo(undefined);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-white border border-red-200 px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove</span>
            </button>
          )}
        </div>
      </div>

      <p className="text-[10px] font-medium text-[#17182C]/55">
        Optional • PNG, JPG or WEBP (up to 10 MB). Defaults to team avatar/initials if omitted.
      </p>

      {error && <p className="text-[11px] font-bold text-red-600">{error}</p>}
    </div>
  );
}
