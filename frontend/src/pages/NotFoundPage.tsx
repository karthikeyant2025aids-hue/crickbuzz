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
          className="btn-primary-cyan inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm"
        >
          <Home className="h-4 w-4" /> Back to Home
        </Link>
      }
    />
  </div>
);
