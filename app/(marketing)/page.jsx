import React from 'react';
import Hero from '@/components/landing/hero';
import FeatureGrid from '@/components/landing/feature-grid';
import HowItWorks from '@/components/landing/how-it-works';
import ComparisonTable from '@/components/landing/ComparisonTable';
import Testimonials from '@/components/landing/testimonials';

export default function MarketingPage() {
  return (
    <div className="flex flex-col landing-grid-bg">
      <Hero />
      <HowItWorks />
      <FeatureGrid />
      <ComparisonTable />
      <Testimonials />
    </div>
  );
}
