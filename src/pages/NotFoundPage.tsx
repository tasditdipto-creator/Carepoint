import React, { useEffect } from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  useEffect(() => {
    document.title = 'Page not found — Carepoint';
  }, []);
  return (
    <div className="max-w-xl mx-auto px-6 py-24 text-center space-y-4">
      <p className="text-xs font-mono text-[#1E50C8]">404</p>
      <h1 className="font-display text-3xl font-bold text-[#0B1F52]">We couldn&apos;t find that page</h1>
      <p className="text-sm text-slate-600">The link may be old or mistyped.</p>
      <Link
        to="/"
        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-full"
      >
        Go to the home page
        <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
};
