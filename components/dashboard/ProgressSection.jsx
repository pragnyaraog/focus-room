import React from "react";
import SectionHeader from "./SectionHeader";
import ProgressChart from "./ProgressChart";
import Heatmap from "./Heatmap";

export default function ProgressSection() {
  return (
    <section>
      <SectionHeader title="Progress" subtitle="Weekly study activity" icon={undefined} />
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3">
        <div className="lg:col-span-3">
          <ProgressChart />
        </div>
        <div className="lg:col-span-2">
          <Heatmap />
        </div>
      </div>
    </section>
  );
}
