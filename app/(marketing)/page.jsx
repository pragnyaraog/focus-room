import React from "react"
import Hero from "@/components/landing/hero"
import FeatureGrid from "@/components/landing/feature-grid"
import ComparisonTable from "@/components/landing/ComparisonTable"
import HowItWorks from "@/components/landing/how-it-works"

export const metadata = {
  title: "studyroom — Virtual Study Spaces Powered by AI",
  description: "Join collaborative, AI-enhanced study rooms with focus timers, smart matching, doubt solving, and real-time analytics. Built for students who mean business.",
}

export default function LandingPage() {
  return (
    <div className="grid-bg">
      <Hero />
      <ComparisonTable />
      <HowItWorks />
      <FeatureGrid />
    </div>
  )
}


