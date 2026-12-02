'use client';

import { useState, useRef } from 'react';
import api from '@/lib/api';

interface FileUploadProps {
  /** File input accept attribute (e.g., "image/*", ".pdf", "video/*") */
  accept: string;
  /** Upload endpoint type: 'image' | 'video' | 'document' */
  type: 'image' | 'video' | 'document';
  /** Callback when upload completes successfully with the file URL */
  onUpload: (url: string) => void;
  /** Maximum file size in MB */
  maxSize?: number;
  /** Label text */
  label?: string;
  /** Helper text */
  helperText?: string;
  /** Current file URL (for displaying existing file) */
  currentUrl?: string;
  /** Button text */
  buttonText?: string;
}

export default function FileUpload({
  accept,
  type,
  onUpload,
  maxSize = 5,
  label,
  helperText,
  currentUrl,
  buttonText = 'Choose File',
}: FileUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');

    // Check file size
    if (file.size > maxSize * 1024 * 1024) {
      setError(`File size must be less than ${maxSize}MB`);
      return;
    }

    setSelectedFile(file);
  }

  async function handleUpload() {
    if (!selectedFile) return;

    setUploading(true);
    setProgress(0);
    setError('');

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const { data } = await api.post(`/uploads/${type}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round(
            (progressEvent.loaded * 100) / (progressEvent.total || 1)
          );
          setProgress(percentCompleted);
        },
      });

      // Call parent callback with the file URL
      onUpload(data.url);
      
      // Clear selected file after successful upload
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  }

  function formatFileSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  return (
    <div>
      {label && (
        <label className="block text-sm font-medium text-gray-700 mb-1">
          {label}
        </label>
      )}

      {helperText && (
        <p className="text-xs text-gray-500 mb-2">{helperText}</p>
      )}

      {/* Current file display */}
      {currentUrl && !selectedFile && (
        <div className="mb-3 p-3 bg-gray-50 border border-gray-200 rounded-lg">
          <p className="text-xs text-gray-600 mb-1">Current file:</p>
          {type === 'image' ? (
            <div>
              <img
                src={currentUrl.startsWith('http') ? currentUrl : `http://localhost:3001${currentUrl}`}
                alt="Current"
                className="max-w-xs max-h-32 rounded border border-gray-300"
                onError={(e) => {
                  // Fallback if image fails to load
                  e.currentTarget.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="100" height="100"%3E%3Crect fill="%23ddd" width="100" height="100"/%3E%3Ctext fill="%23999" x="50%25" y="50%25" dominant-baseline="middle" text-anchor="middle"%3ENo Image%3C/text%3E%3C/svg%3E';
                }}
              />
              <p className="text-xs text-gray-500 mt-1 font-mono break-all">{currentUrl}</p>
            </div>
          ) : (
            <a
              href={currentUrl.startsWith('http') ? currentUrl : `http://localhost:3001${currentUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary-600 hover:underline font-mono break-all"
            >
              {currentUrl}
            </a>
          )}
        </div>
      )}

      {/* File input */}
      <div className="flex items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          onChange={handleFileSelect}
          disabled={uploading}
          className="hidden"
          id={`file-input-${type}`}
        />
        
        <label
          htmlFor={`file-input-${type}`}
          className={`inline-flex items-center px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 cursor-pointer transition-colors ${
            uploading ? 'opacity-50 cursor-not-allowed' : ''
          }`}
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          {buttonText}
        </label>

        {selectedFile && !uploading && (
          <button
            onClick={handleUpload}
            className="inline-flex items-center px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            Upload
          </button>
        )}
      </div>

      {/* Selected file info */}
      {selectedFile && (
        <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded text-sm">
          <p className="text-blue-800 font-medium">{selectedFile.name}</p>
          <p className="text-blue-600 text-xs">{formatFileSize(selectedFile.size)}</p>
        </div>
      )}

      {/* Upload progress */}
      {uploading && (
        <div className="mt-2">
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-primary-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-xs text-gray-600 mt-1 text-center">{progress}% uploaded</p>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-700">
          {error}
        </div>
      )}
    </div>
  );
}
