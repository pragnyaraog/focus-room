import React from "react";
import SectionHeader from "./SectionHeader";
import AnalyticsCard from "./AnalyticsCard";
import StatsCard from "./StatsCard";
import { analyticsStats, subjectDistribution, user } from "./data/dashboard-data";

function SubjectDistribution() {
  return (
    <div className="space-y-2.5">
      {subjectDistribution.map((s) => (
        <div key={s.id}>
          <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted mb-1">
            <span className="text-ink-secondary">{s.name}</span>
            <span>
              {s.percent}% · {s.hours}h
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-canvas overflow-hidden">
            <div
              className="h-full rounded-full bg-accent transition-all duration-500"
              style={{ width: `${s.percent}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AnalyticsOverview() {
  const stats = analyticsStats;

  return (
    <section>
      <SectionHeader
        title="Analytics"
        subtitle="This week"
        icon={undefined}
        action={{ label: "Full report", href: "/analytics" }}
      />

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 mb-3">
        {stats.map((s) => (
          <AnalyticsCard key={s.id} {...s} />
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <StatsCard
          label="Productivity"
          value={user.productivityScore}
          unit="/100"
          hint="Top 8%"
        >
          <div className="h-1.5 w-full rounded-full bg-canvas overflow-hidden">
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${user.productivityScore}%` }}
            />
          </div>
        </StatsCard>

        <StatsCard label="Focus Time" value="14.2" unit="h" hint="this week">
          <div className="h-1.5 w-full rounded-full bg-canvas overflow-hidden">
            <div className="h-full rounded-full bg-success" style={{ width: "71%" }} />
          </div>
        </StatsCard>

        <StatsCard label="Subject Distribution" hint={`${subjectDistribution.length} subjects`}>
          <SubjectDistribution />
        </StatsCard>
      </div>
    </section>
  );
}
