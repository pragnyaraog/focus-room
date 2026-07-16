import React from 'react';
import { Video, Sparkles, Users, Upload, Plus, ArrowRight } from 'lucide-react';

const actions = [
  {
    title: "Join Study Room",
    description: "Jump into an active peer session",
    icon: Video,
    href: "/study-rooms",
    primary: true,
  },
  {
    title: "Ask AI a Doubt",
    description: "Instant answers from your notes",
    icon: Sparkles,
    href: "/doubt-solver",
  },
  {
    title: "Find Partner",
    description: "Match by subject and level",
    icon: Users,
    href: "/ai-matching",
  },
  {
    title: "Upload Notes",
    description: "PDF, image, or handwritten",
    icon: Upload,
    href: "/notes",
  },
  {
    title: "Create Room",
    description: "Start a new study session",
    icon: Plus,
    href: "/study-rooms/new",
  },
];

export default function QuickActions() {
  return (
    <section className="space-y-3">
      <h2 className="text-xs font-semibold text-[#94A3B8] uppercase tracking-wider">Quick Actions</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {actions.map((action, i) => {
          const Icon = action.icon;
          return (
            <a
              key={i}
              href={action.href}
              onClick={e => e.preventDefault()}
              className={`group relative flex flex-col gap-3 p-4 rounded-xl border transition-all duration-150 cursor-pointer
                ${action.primary
                  ? 'bg-[#D98372] border-[#D98372] hover:bg-[#c87565] hover:border-[#c87565]'
                  : 'bg-[#181F32] border-white/[0.06] hover:border-white/[0.12] hover:bg-[#1e2640]'
                }`}
            >
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0
                ${action.primary ? 'bg-white/20' : 'bg-[#D98372]/10'}`}>
                <Icon className={`w-4 h-4 ${action.primary ? 'text-white' : 'text-[#D98372]'}`} />
              </div>
              <div>
                <p className={`text-xs font-semibold leading-snug
                  ${action.primary ? 'text-white' : 'text-[#F8FAFC]'}`}>
                  {action.title}
                </p>
                <p className={`text-[10px] mt-0.5 leading-snug
                  ${action.primary ? 'text-white/70' : 'text-[#94A3B8]'}`}>
                  {action.description}
                </p>
              </div>
              <ArrowRight className={`absolute top-3.5 right-3.5 w-3 h-3 opacity-0 group-hover:opacity-100 transition-all duration-150 group-hover:translate-x-0.5
                ${action.primary ? 'text-white' : 'text-[#94A3B8]'}`} />
            </a>
          );
        })}
      </div>
    </section>
  );
}
