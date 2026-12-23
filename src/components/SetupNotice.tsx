import React from 'react';
import { Settings2, ExternalLink } from 'lucide-react';

export const SetupNotice: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  if (compact) {
    return (
      <div
        role="alert"
        className="rounded-3xl bg-[#FCEEE9] text-[#5B2216] p-4 flex items-start gap-3 shadow-[0_8px_24px_-8px_rgba(30,42,56,0.06)]"
      >
        <Settings2 className="w-5 h-5 text-[#C35D43] shrink-0 mt-0.5" />
        <div className="min-w-0 text-sm leading-relaxed">
          <p className="font-semibold">Backend URL not configured</p>
          <p className="text-[#6F382A] mt-0.5">
            Set <code className="font-mono text-xs bg-white/70 px-1.5 py-0.5 rounded">VITE_API_URL</code> in your{' '}
            <code className="font-mono text-xs bg-white/70 px-1.5 py-0.5 rounded">.env</code> file (or Vercel
            Environment Variables) to your deployed Google Apps Script web app URL, then rebuild.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[24px] bg-white p-6 shadow-[0_12px_32px_-12px_rgba(30,42,56,0.1)] max-w-lg w-full">
      <div className="w-11 h-11 rounded-2xl bg-[#FCEEE9] text-[#C35D43] flex items-center justify-center mb-4">
        <Settings2 className="w-5 h-5" />
      </div>
      <h2 className="text-lg font-semibold text-[#1E2A38]">Connect your backend API</h2>
      <p className="text-sm text-[#5A6776] mt-2 leading-relaxed">
        The <code className="font-mono text-xs bg-[#F6F5F1] text-[#1E2A38] px-1.5 py-0.5 rounded">VITE_API_URL</code>{' '}
        environment variable is missing. This app loads all data live from your Google Apps Script backend.
      </p>
      <ol className="mt-4 space-y-2 text-sm text-[#334155] list-decimal list-inside">
        <li>Deploy your <code className="font-mono text-xs bg-[#F6F5F1] px-1 py-0.5 rounded">Code.gs</code> as a Web app.</li>
        <li>Copy the deployment URL ending in <code className="font-mono text-xs bg-[#F6F5F1] px-1 py-0.5 rounded">/exec</code>.</li>
        <li>
          Add <code className="font-mono text-xs bg-[#F6F5F1] px-1 py-0.5 rounded">VITE_API_URL=&lt;url&gt;</code> to{' '}
          <code className="font-mono text-xs bg-[#F6F5F1] px-1 py-0.5 rounded">.env</code> or Vercel settings.
        </li>
      </ol>
      <p className="mt-4 pt-3 border-t border-black/5 text-xs text-[#5A6776] flex items-center gap-1.5">
        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
        See <code className="font-mono">.env.example</code> for the expected format.
      </p>
    </div>
  );
};
