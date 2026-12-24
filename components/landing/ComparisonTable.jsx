import React from "react"

export default function ComparisonTable() {
    const data = [
        {
            platform: "Zoom / Meet",
            gives: "Video, screen share",
            missing: "No study context, no memory, no matching",
            highlight: false,
        },
        {
            platform: "Discord",
            gives: "Voice channels, communities",
            missing: "No AI grounded in your notes, no analytics",
            highlight: false,
        },
        {
            platform: "AI FocusRoom",
            gives: "Matching + RAG + memory + analytics",
            missing: "— that's the point",
            highlight: true,
        },
    ]

    return (
        <section className="py-10 relative z-10">
            <div className="max-w-7xl mx-auto px-6 lg:px-8">

                {/* Title / Subtitle */}
                <div className="mb-6">
                    <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2">
                        Not another video call app
                    </h2>
                    <p className="text-sm text-text-body">
                        Generic tools solve communication. This solves learning continuity.
                    </p>
                </div>

                {/* Table Container */}
                <div className="overflow-x-auto w-full">
                    <table className="w-full text-left border-collapse min-w-[600px]">
                        <thead>
                            <tr className="border-b border-white/5">
                                <th className="py-4 text-[10px] font-semibold text-text-body/50 tracking-wider uppercase w-1/4">
                                    Platform
                                </th>
                                <th className="py-4 text-[10px] font-semibold text-text-body/50 tracking-wider uppercase w-5/12">
                                    What it gives you
                                </th>
                                <th className="py-4 text-[10px] font-semibold text-text-body/50 tracking-wider uppercase w-5/12">
                                    What's missing
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {data.map((row) => (
                                <tr
                                    key={row.platform}
                                    className={`transition-colors ${row.highlight
                                            ? "bg-white/[0.01]"
                                            : "hover:bg-white/[0.01]"
                                        }`}
                                >
                                    <td className={`py-5 text-xs font-semibold ${row.highlight ? "text-[#FF8E72]" : "text-white/80"}`}>
                                        {row.platform}
                                    </td>
                                    <td className={`py-5 text-xs ${row.highlight ? "text-[#FF8E72] font-medium" : "text-white/70"}`}>
                                        {row.gives}
                                    </td>
                                    <td className={`py-5 text-xs ${row.highlight ? "text-[#FF8E72] font-medium" : "text-white/40"}`}>
                                        {row.missing}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

            </div>
        </section>
    )
}