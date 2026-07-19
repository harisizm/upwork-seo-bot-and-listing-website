import React from 'react';
import { motion } from 'framer-motion';
import { X, CheckCircle, XCircle, FileText, Download } from 'lucide-react';

export default function CampaignResultsModal({ campaign, onClose }) {
  
  const handleDownloadCSV = () => {
    try {
      const successfulProducts = (campaign.results || []).filter(r => r.status === 'success');
      
      if (successfulProducts.length === 0) {
        alert('No successful products to export');
        return;
      }

      // Create CSV content
      const headers = ['Product Name', 'Description', 'Code Generated', 'Files Generated'];
      const rows = successfulProducts.map(result => [
        result.repoName || '',
        (result.repoDescription || '').replace(/"/g, '""'), // Escape quotes
        result.codeGenerated ? 'Yes' : 'No',
        result.filesGenerated || 0
      ]);

      const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
      ].join('\n');

      // Create blob and download
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      
      link.setAttribute('href', url);
      link.setAttribute('download', `${campaign.name.replace(/[^a-z0-9]/gi, '_')}_results.csv`);
      link.style.visibility = 'hidden';
      
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to download CSV:', error);
      alert('Failed to download CSV file');
    }
  };

  const results = campaign.results || [];
  const successfulProducts = results.filter(r => r.status === 'success');
  const failedProducts = results.filter(r => r.status === 'failed');
  const readmeOnlyProducts = successfulProducts.filter(r => r.codeGenerated === false || r.codeGenerated === undefined);
  const fullProducts = successfulProducts.filter(r => r.codeGenerated);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-neutral-900 border border-neutral-800 rounded-2xl max-w-4xl w-full max-h-[80vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-neutral-800">
          <div>
            <h2 className="text-xl font-bold text-white">{campaign.name}</h2>
            <div className="flex items-center gap-3 text-sm mt-1">
              {fullProducts.length > 0 && (
                <span className="text-green-400 flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5" />
                  {fullProducts.length} with code
                </span>
              )}
              {readmeOnlyProducts.length > 0 && (
                <span className="text-yellow-400 flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" />
                  {readmeOnlyProducts.length} README only
                </span>
              )}
              {failedProducts.length > 0 && (
                <span className="text-red-400 flex items-center gap-1">
                  <XCircle className="w-3.5 h-3.5" />
                  {failedProducts.length} failed
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {successfulProducts.length > 0 && (
              <button
                onClick={handleDownloadCSV}
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white text-sm font-medium flex items-center gap-2 transition-all shadow-lg shadow-purple-500/20 hover:shadow-purple-500/30"
                title="Download CSV"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-white transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto p-6">
          {results.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-neutral-400">No results yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {results.map((result, index) => {
                const isSuccess = result.status === 'success';

                return (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className={`p-4 rounded-xl border ${
                      isSuccess
                        ? 'bg-green-500/5 border-green-500/20'
                        : 'bg-red-500/5 border-red-500/20'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {/* Status Icon */}
                      <div className="flex-shrink-0 mt-1">
                        {isSuccess ? (
                          <CheckCircle className="w-5 h-5 text-green-400" />
                        ) : (
                          <XCircle className="w-5 h-5 text-red-400" />
                        )}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold text-white truncate">
                            {result.repoName || result.item}
                          </h3>
                          {isSuccess && result.codeGenerated === false && (
                            <span className="text-xs px-2 py-0.5 rounded bg-yellow-500/20 text-yellow-400 border border-yellow-500/30">
                              README Only
                            </span>
                          )}
                        </div>

                        {isSuccess ? (
                          <>
                            {/* Description */}
                            {result.repoDescription && (
                              <p className="text-xs text-neutral-400 mt-1 line-clamp-2">
                                {result.repoDescription}
                              </p>
                            )}
                            {/* Code generation status and details */}
                            {result.codeGenerated && result.filesGenerated > 0 ? (
                              <p className="text-xs text-neutral-500 mt-1">
                                {result.filesGenerated} code files generated locally
                              </p>
                            ) : result.codeGenerated === false ? (
                              <p className="text-xs text-yellow-500 mt-1">
                                Product page created with README only (code generation failed)
                              </p>
                            ) : (
                              result.filesGenerated > 0 && (
                                <p className="text-xs text-neutral-500 mt-1">
                                  {result.filesGenerated} files generated locally
                                </p>
                              )
                            )}
                          </>
                        ) : (
                          <p className="text-sm text-red-400">
                            {result.error || 'Failed to generate product'}
                          </p>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-neutral-800">
          <button
            onClick={onClose}
            className="w-full px-4 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white transition-all"
          >
            Close
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}