import React from 'react';
import { Radio, Users, Clock, Calendar } from 'lucide-react';

export default function RoomStats({
  liveRooms = 0,
  studentsOnline = 0,
  startingSoon = 0,
  todaysSessions = 0,
}) {
  const stats = [
    { label: 'Live Rooms', value: liveRooms.toLocaleString(), icon: Radio },
    { label: 'Students Online', value: studentsOnline.toLocaleString(), icon: Users },
    { label: 'Rooms Starting Soon', value: startingSoon.toLocaleString(), icon: Clock },
    { label: "Today's Sessions", value: todaysSessions.toLocaleString(), icon: Calendar },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      {stats.map((stat, idx) => {
        const Icon = stat.icon;
        return (
          <div key={idx} className="bg-surface border border-[#2A2D33] rounded-xl p-4 flex items-center gap-4 hover:border-[#3A3D43] transition-colors">
            <div className="w-10 h-10 rounded-lg bg-[#2A2D33]/50 flex items-center justify-center shrink-0">
              {Icon && <Icon className="w-5 h-5 text-accent" />}
            </div>
            <div>
              <p className="text-2xl font-heading font-semibold text-ink">{stat.value}</p>
              <p className="text-xs text-ink-muted">{stat.label}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
