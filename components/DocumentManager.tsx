// components/DocumentManager.tsx
'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';

interface Document {
  id: number;
  name: string;
  original_filename: string;
  file_size: number;
  mime_type: string;
  upload_date: string;
  preview: string;
  rank?: number;
}

export default function DocumentManager() {
  const { token } = useAuth();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [uploading, setUploading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    const handler = setTimeout(() => {
      if (searchQuery) {
        handleSearch();
      }
    }, 500);

    return () => {
      clearTimeout(handler);
    };
  }, [searchQuery]);

  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => {
        setSuccessMessage(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  // Upload document
  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError(null);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/documents/upload', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await response.json();
      
            if (data.success) {
      
              setSuccessMessage('Document uploaded successfully!');
      
              handleSearch(); // Refresh the list
      
            } else {
      
              setError(data.error || 'Upload failed');
      
            }
      
          } catch (error) {
      
            console.error('Upload error:', error);
      
            setError('Upload failed');
      
          } finally {
      
            setUploading(false);
      
            e.target.value = ''; // Reset input
      
          }
      
        };
      
      
      
        // Search documents
      
        const handleSearch = async (page = 1) => {
      
          setSearching(true);
      
          setError(null);
      
          try {
      
            const params = new URLSearchParams({
      
              q: searchQuery,
      
              page: page.toString(),
      
              limit: '10'
      
            });
      
      
      
            const response = await fetch(`/api/documents/search?${params}`, {
      
              headers: {
      
                'Authorization': `Bearer ${token}`,
      
              },
      
            });
      
            const data = await response.json();
      
      
      
            setDocuments(data.documents || []);
      
            setTotalPages(data.totalPages || 1);
      
            setCurrentPage(page);
      
          } catch (error) {
      
            console.error('Search error:', error);
      
            setError('Search failed');
      
          } finally {
      
            setSearching(false);
      
          }
      
        };
      
      
      
        // Format file size
      
        const formatFileSize = (bytes: number) => {
      
          if (bytes < 1024) return bytes + ' B';
      
          if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
      
          return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
      
        };
      
      
      
        // Format date
      
        const formatDate = (dateString: string) => {
      
          return new Date(dateString).toLocaleDateString('en-US', {
      
            year: 'numeric',
      
            month: 'short',
      
            day: 'numeric',
      
            hour: '2-digit',
      
            minute: '2-digit'
      
          });
      
        };
      
      
      
        return (
      
          <div className="max-w-6xl mx-auto p-6">
      
            <h1 className="text-3xl font-bold mb-8">Document Management System</h1>
      
      
      
            {/* Upload Section */}
      
            <div className="mb-8 p-6 bg-white rounded-lg shadow">
      
              <h2 className="text-xl font-semibold mb-4">Upload Document</h2>
      
              <div className="flex items-center gap-4">
      
                <label className="flex-1">
      
                  <input
      
                    type="file"
      
                    accept=".pdf,.png,.jpg,.jpeg"
      
                    onChange={handleUpload}
      
                    disabled={uploading}
      
                    className="block w-full text-sm text-gray-500
      
                      file:mr-4 file:py-2 file:px-4
      
                      file:rounded file:border-0
      
                      file:text-sm file:font-semibold
      
                      file:bg-blue-50 file:text-blue-700
      
                      hover:file:bg-blue-100
      
                      disabled:opacity-50"
      
                  />
      
                </label>
      
                {uploading && (
      
                  <span className="text-sm text-gray-600">Uploading & processing...</span>
      
                )}
      
              </div>
      
              <p className="text-sm text-gray-500 mt-2">
      
                Supported formats: PDF, PNG, JPG, JPEG
      
              </p>
      
            </div>
      
      
      
            {/* Search Section */}
      
            <div className="mb-8 p-6 bg-white rounded-lg shadow">
      
              <h2 className="text-xl font-semibold mb-4">Search Documents</h2>
      
              <div className="flex gap-2">
      
                <input
      
                  type="text"
      
                  value={searchQuery}
      
                  onChange={(e) => setSearchQuery(e.target.value)}
      
                  placeholder="Search by filename or content..."
      
                  className="flex-1 px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
      
                />
      
                <button
      
                  onClick={() => handleSearch()}
      
                  disabled={searching}
      
                  className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
      
                >
      
                  {searching ? 'Searching...' : 'Search'}
      
                </button>
      
              </div>
      
            </div>
      
      
      
            {/* Success Message */}
      
            {successMessage && (
      
              <div className="mb-8 p-4 bg-green-100 text-green-700 rounded-lg">
      
                {successMessage}
      
              </div>
      
            )}
      
      
      
            {/* Error Message */}
      
            {error && (
      
              <div className="mb-8 p-4 bg-red-100 text-red-700 rounded-lg">
      
                {error}
      
              </div>
      
            )}
      
      
      
            {/* Results Section */}
      
            <div className="bg-white rounded-lg shadow">
      
              <div className="p-6 border-b">
      
                <h2 className="text-xl font-semibold">
      
                  Documents {searchQuery && `(Results for "${searchQuery}")`}
      
                </h2>
      
              </div>
      
              <div className="divide-y">
      
                {documents.length === 0 ? (
      
                  <div className="p-8 text-center text-gray-500">
      
                    No documents found. Upload some documents to get started.
      
                  </div>
      
                ) : (
      
                  documents.map((doc) => (
      
                    <div key={doc.id} className="p-6 hover:bg-gray-50">
      
                      <div className="flex justify-between items-start mb-2">
      
                        <h3 className="font-semibold text-lg">{doc.name}</h3>
      
                        <span className="text-sm text-gray-500">
      
                          {formatFileSize(doc.file_size)}
      
                        </span>
      
                      </div>
      
                      <p className="text-sm text-gray-600 mb-2">
      
                        {formatDate(doc.upload_date)}
      
                      </p>
      
                      {doc.preview && (
      
                        <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded">
      
                          {doc.preview}...
      
                        </p>
      
                      )}
      
                    </div>
      
                  ))
      
                )}
      
              </div>
      
      
      
              {/* Pagination */}
      
              {totalPages > 1 && (
      
                <div className="p-4 border-t flex justify-center gap-2">
      
                  <button
      
                    onClick={() => handleSearch(currentPage - 1)}
      
                    disabled={currentPage === 1}
      
                    className="px-4 py-2 border rounded disabled:opacity-50"
      
                  >
      
                    Previous
      
                  </button>
      
                  <span className="px-4 py-2">
      
                    Page {currentPage} of {totalPages}
      
                  </span>
      
                  <button
      
                    onClick={() => handleSearch(currentPage + 1)}
      
                    disabled={currentPage === totalPages}
      
                    className="px-4 py-2 border rounded disabled:opacity-50"
      
                  >
      
                    Next
      
                  </button>
      
                </div>
      
              )}
      
            </div>
      
          </div>
      
        );
}