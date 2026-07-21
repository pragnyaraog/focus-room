export const quickStats = [
  { label: 'Live Rooms', value: '124', icon: 'Radio' },
  { label: 'Students Online', value: '1,492', icon: 'Users' },
  { label: 'Rooms Starting Soon', value: '45', icon: 'Clock' },
  { label: "Today's Sessions", value: '890', icon: 'Calendar' },
];

export const dummyRooms = [
  {
    id: 'room-1',
    name: 'Advanced Mechanics Grind',
    subject: 'Physics',
    description: 'Working through rotational dynamics and rigid bodies. Join if you know your moment of inertia.',
    host: { name: 'Aarav M.', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=64&q=80' },
    participants: [
      { id: 'p1', avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=64&q=80' },
      { id: 'p2', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=64&q=80' },
      { id: 'p3', avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=64&q=80' },
    ],
    currentMembers: 4,
    maxMembers: 10,
    language: 'English',
    difficulty: 'Hard',
    isLive: true,
    timer: '01:24:00',
    aiMatch: 95,
    isPrivate: false,
    roomCode: 'MECH101',
  },
  {
    id: 'room-2',
    name: 'Organic Chem Problem Set',
    subject: 'Chemistry',
    description: 'Reviewing SN1/SN2 reactions and stereochemistry. Beginners welcome!',
    host: { name: 'Sarah J.', avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=64&q=80' },
    participants: [
      { id: 'p4', avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=64&q=80' },
      { id: 'p5', avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=64&q=80' },
    ],
    currentMembers: 3,
    maxMembers: 5,
    language: 'English',
    difficulty: 'Medium',
    isLive: false,
    startTime: 'Starts in 15m',
    aiMatch: 82,
    isPrivate: true,
    roomCode: 'CHEM202',
  },
  {
    id: 'room-3',
    name: 'Calculus III Office Hours',
    subject: 'Mathematics',
    description: 'Multiple integrals and vector calculus. I can help answer questions.',
    host: { name: 'Prof. Davis', avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=64&q=80' },
    participants: [
      { id: 'p6', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=64&q=80' },
    ],
    currentMembers: 2,
    maxMembers: 20,
    language: 'English',
    difficulty: 'Hard',
    isLive: true,
    timer: '00:45:12',
    aiMatch: 60,
    isPrivate: false,
    roomCode: 'CALC303',
  },
  {
    id: 'room-4',
    name: 'Intro to Python',
    subject: 'Computer Science',
    description: 'Basic loops, functions, and data structures. Group coding session.',
    host: { name: 'Elena R.', avatar: 'https://images.unsplash.com/photo-1517365830460-955ce3ccd263?w=64&q=80' },
    participants: [
      { id: 'p7', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=64&q=80' },
      { id: 'p8', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=64&q=80' },
      { id: 'p9', avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=64&q=80' },
      { id: 'p10', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=64&q=80' },
    ],
    currentMembers: 5,
    maxMembers: 8,
    language: 'Spanish',
    difficulty: 'Easy',
    isLive: true,
    timer: '02:10:05',
    aiMatch: 88,
    isPrivate: true,
    roomCode: 'PYTH404',
  }
];

export const aiRecommended = [
  {
    id: 'rec-1',
    name: 'Thermo Crash Course',
    subject: 'Physics',
    members: 14,
    aiMatch: 88,
  },
  {
    id: 'rec-2',
    name: 'OC Naming Practice',
    subject: 'Chemistry',
    members: 9,
    aiMatch: 76,
  }
];

export const recentlyJoined = [
  {
    id: 'recent-1',
    name: 'Late Night Calculus',
    subject: 'Mathematics',
    lastJoined: 'Yesterday',
  },
  {
    id: 'recent-2',
    name: 'ML Paper Reading',
    subject: 'Computer Science',
    lastJoined: '2 days ago',
  }
];

export const filterOptions = {
  subjects: ['All Subjects', 'Physics', 'Chemistry', 'Mathematics', 'Computer Science', 'Biology'],
  difficulties: ['Any Difficulty', 'Easy', 'Medium', 'Hard'],
  languages: ['Any Language', 'English', 'Spanish', 'Hindi', 'French']
};
