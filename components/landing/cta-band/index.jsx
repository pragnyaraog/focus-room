import React from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ArrowRight } from "lucide-react"

export default function CtaBand() {
    return (
        <section className="py-10 md:py-14 relative">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="relative rounded-2xl border border-brand-amber/15 overflow-hidden">
                    {/* Gradient background */}
                    <div className="absolute inset-0 bg-gradient-to-br from-brand-amber/8 via-surface to-brand-violet/5" />
                    <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-brand-amber/5 rounded-full blur-[100px] pointer-events-none" />

                    <div className="relative z-10 py-16 px-8 sm:px-16 text-center">
                        <h2 className="text-3xl sm:text-4xl font-bold text-text-heading mb-4 tracking-tight">
                            Ready to transform your study habits?
                        </h2>
                        <p className="text-text-body text-base sm:text-lg max-w-xl mx-auto leading-relaxed mb-8">
                            Join thousands of students already studying smarter, not harder. Free to start — no credit card required.
                        </p>
                        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                            <Link href="/signup">
                                <Button size="lg" className="group px-10 text-[15px]">
                                    Get Started for Free
                                    <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                                </Button>
                            </Link>
                            <Link href="/login">
                                <Button variant="outline" size="lg" className="px-10 text-[15px]">
                                    I already have an account
                                </Button>
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    )
}