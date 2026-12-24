
export const quickActions = [
  {
    id: "join-room",
    title: "Join Study Room",
    description: "Jump into an active session with peers",
    icon: "Video",
    href: "/study-rooms",
  },
  {
    id: "create-room",
    title: "Create Room",
    description: "Spin up a private focused workspace",
    icon: "Plus",
    href: "/study-rooms/new",
  },
  {
    id: "find-partner",
    title: "Find Study Partner",
    description: "Get matched by subject and level",
    icon: "Users",
    href: "/ai-matching",
  },
  {
    id: "ask-ai",
    title: "Ask AI",
    description: "Resolve doubts from your notes",
    icon: "Sparkles",
    href: "/doubt-solver",
  },
  {
    id: "upload-notes",
    title: "Upload Notes",
    description: "Add material for the AI to ground on",
    icon: "Upload",
    href: "/notes",
  },
];

export const studySubjects = [];

export const upcomingSessions = [
  {
    id: 1,
    time: "14:00",
    endTime: "15:30",
    roomName: "Study Session",
    participants: 6,
    live: true,
  },
  {
    id: 2,
    time: "16:30",
    endTime: "18:00",
    roomName: "Study Session",
    participants: 4,
    live: false,
  },
  {
    id: 3,
    time: "20:00",
    endTime: "21:00",
    roomName: "Study Session",
    participants: 9,
    live: false,
  },
];

export const recentRooms = [
  {
    id: 1,
    name: "Study Session",
    members: 12,
    lastActive: "1h ago",
    active: true,
  },
  {
    id: 2,
    name: "ML Paper Reading",
    members: 8,
    lastActive: "3h ago",
    active: true,
  },
  {
    id: 3,
    name: "Study Session",
    members: 5,
    lastActive: "Yesterday",
    active: false,
  },
  {
    id: 4,
    name: "History Essay Cohort",
    members: 7,
    lastActive: "2d ago",
    active: false,
  },
];

export const recentNotes = [
  {
    id: 1,
    title: "Study Notes",
    edited: "12 min ago",
    type: "PDF",
  },
  {
    id: 2,
    title: "Study Notes",
    edited: "1 hour ago",
    type: "Doc",
  },
  {
    id: 3,
    title: "Eigenvalues & Eigenvectors",
    edited: "Yesterday",
    type: "Note",
  },
  {
    id: 4,
    title: "Study Notes",
    edited: "2 days ago",
    type: "PDF",
  },
];

export const analyticsStats = [
  {
    id: "hours",
    label: "Hours Studied",
    value: "34.5",
    unit: "h",
    delta: "+12%",
    trend: "up",
    icon: "Clock",
  },
  {
    id: "streak",
    label: "Current Streak",
    value: "12",
    unit: "days",
    delta: "+3",
    trend: "up",
    icon: "Flame",
  },
  {
    id: "weekly-goal",
    label: "Weekly Goal",
    value: "82",
    unit: "%",
    delta: "+5%",
    trend: "up",
    icon: "Target",
  },
  {
    id: "focus",
    label: "Focus Score",
    value: "92",
    unit: "/100",
    delta: "+4",
    trend: "up",
    icon: "Focus",
  },
  {
    id: "sessions",
    label: "Sessions Completed",
    value: "48",
    unit: "",
    delta: "+9",
    trend: "up",
    icon: "CheckCircle2",
  },
  {
    id: "avg-session",
    label: "Avg Session Time",
    value: "52",
    unit: "min",
    delta: "-3%",
    trend: "down",
    icon: "Timer",
  },
];

export const weeklyProgress = {
  labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  hours: [4.5, 6.0, 3.2, 5.8, 7.1, 2.4, 5.5],
  goal: 6,
};

export const heatmapData = [
  [1, 3, 2, 0, 4, 2, 1, 3, 2, 0, 1, 4, 3, 2, 1, 0, 2, 3, 4, 1, 2, 0, 3, 2, 1, 4, 3, 2, 1, 0, 2, 3, 4, 1, 2, 3, 0, 1, 2, 4, 3, 2, 1, 0, 3, 2, 4, 1, 2],
];

// Subject distribution must come from authorized room/session records.
export const subjectDistribution = [];

export const aiCoach = {
  todaysGoal: "Finish 2 chapters of Study Topic before 21:00.",
  suggestions: [
    {
      id: 1,
      text: "Your retention drops after 45 minutes. Switch to a 25-minute Pomodoro block for Study Topic.",
      tag: "Focus",
    },
    {
      id: 2,
      text: "You have 3 unresolved doubts in User-selected subject — review them before Friday's group session.",
      tag: "Revision",
    },
    {
      id: 3,
      text: "A study partner is available for a shared session.",
      tag: "Match",
    },
  ],
  weakSubjects: [],
  recommendedRooms: [],
  upcomingRevision: [
    { id: 1, topic: "Entropy & Second Law", due: "Tomorrow", priority: "high" },
    { id: 2, topic: "Selected topic", due: "in 3 days", priority: "medium" },
  ],
  tips: [
    "Block 9–11am for deep work — your focus peaks then.",
    "Teach back Study Topic to lock retention.",
  ],
};

export const activityTimeline = [
  {
    id: 1,
    type: "room",
    title: "Joined room",
    detail: "Study Session",
    time: "1h ago",
  },
  {
    id: 2,
    type: "session",
    title: "Completed session",
    detail: "Study session · 52 min",
    time: "3h ago",
  },
  {
    id: 3,
    type: "notes",
    title: "Uploaded notes",
    detail: "Study Notes",
    time: "5h ago",
  },
  {
    id: 4,
    type: "ai",
    title: "AI summary generated",
    detail: "Study Topic Chapter 4",
    time: "Yesterday",
  },
  {
    id: 5,
    type: "match",
    title: "Matched with partner",
    detail: "Study session",
    time: "Yesterday",
  },
];

export const notifications = [
  { id: 1, title: "Amit invited you to a study room", time: "10m", unread: true },
  { id: 2, title: "Your weekly goal is 82% complete", time: "2h", unread: true },
  { id: 3, title: "AI generated a summary for Study Topic", time: "1d", unread: false },
];

export const navItems = [
  { name: "Dashboard", icon: "LayoutDashboard", href: "/dashboard" },
  { name: "Study Rooms", icon: "Video", href: "/study-rooms" },
  { name: "AI Matching", icon: "Users", href: "/ai-matching" },
  { name: "Doubt Solver", icon: "Sparkles", href: "/doubt-solver" },
  { name: "Notes", icon: "FileText", href: "/notes" },
  { name: "Calendar", icon: "Calendar", href: "/calendar" },
  { name: "Notifications", icon: "Bell", href: "/notifications" },
  { name: "Profile", icon: "User", href: "/profile" },
  { name: "Settings", icon: "Settings", href: "/settings" },
];
