import React from 'react';
import { Link } from 'react-router-dom';
import { Snowflake } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-primary-light bg-primary text-background">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div>
          <div className="flex items-center gap-2 font-bold text-background">
            <Snowflake className="h-5 w-5 text-accent" aria-hidden="true" />
            <span>Blanket Run</span>
          </div>
          <p className="mt-1 text-xs text-background/80">
            Coordinating winter essentials across donors, NGOs, shelters, and volunteers — built for AWS Winter Hacks.
          </p>
        </div>

        <div className="flex flex-wrap gap-4 text-sm text-background/90">
          <Link to="/" className="transition hover:text-accent">
            Home
          </Link>
          <Link to="/find-ngos" className="transition hover:text-accent">
            Find NGOs
          </Link>
          <Link to="/login" className="transition hover:text-accent">
            Login
          </Link>
          <Link to="/register" className="transition hover:text-accent">
            Register
          </Link>
        </div>
      </div>
    </footer>
  );
}
