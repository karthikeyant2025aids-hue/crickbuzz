import React from 'react';
import { Link } from 'react-router-dom';
import { Home } from 'lucide-react';
import { EmptyState } from '../components/common/UI';

export const NotFoundPage: React.FC = () => (
  <div className="py-12">
    <EmptyState
      title="Page not found"
      description="The page you're looking for doesn't exist or has moved."
      action={
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-xl bg-[#087F5B] px-5 py-2.5 text-sm font-bold text-white"
        >
          <Home className="h-4 w-4" /> Back to Home
        </Link>
      }
    />
  </div>
);
