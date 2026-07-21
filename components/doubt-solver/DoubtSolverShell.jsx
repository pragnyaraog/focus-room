"use client";

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Sparkles, AlertCircle, HelpCircle } from 'lucide-react';
import ThreadHistorySidebar from './ThreadHistorySidebar';
import ConversationColumn from './ConversationColumn';

// Pre-seeded thread mock messages
const INITIAL_MESSAGES_INERTIA = [
  {
    id: 'msg-1',
    role: 'user',
    text: "Why does the moment of inertia matter, and how do we calculate it for a solid cylinder vs a hollow cylinder?",
    citation: null,
  },
  {
    id: 'msg-2',
    role: 'assistant',
    text: "The moment of inertia ($I$) represents a body's resistance to rotational acceleration, analogous to mass in linear motion. It depends not just on the total mass ($M$), but on how that mass is distributed relative to the axis of rotation.\n\nHere are the formulas for a cylinder of mass $M$ and radius $R$ rolling along its longitudinal axis:\n\n```physics\n// Solid Cylinder: mass distributed uniformly throughout\nI = 0.5 * M * R^2\n\n// Thin-Walled Hollow Cylinder: mass concentrated at the radius outer boundary\nI = M * R^2\n```\n\nBecause the hollow cylinder concentrates its mass farther from the rotation axis, it has twice the resistance to rotational acceleration compared to a solid cylinder of equal mass.",
    citation: { filename: 'Rotational_Dynamics_CheatSheet.pdf', page: 2 },
    steps: [],
  },
  {
    id: 'msg-3',
    role: 'user',
    text: "Can you explain the steps to derive this or show a simple problem where this is applied?",
    citation: null,
  },
  {
    id: 'msg-4',
    role: 'assistant',
    text: "Certainly! Let's look at how this difference in moment of inertia affects physical dynamics in a classic racing scenario.\n\n### Application Problem\nConsider a solid cylinder and a hollow cylinder of equal mass ($M = 2 \\text{ kg}$) and radius ($R = 0.3 \\text{ m}$) released from rest at the top of a $30^{\\circ}$ incline. We want to determine which cylinder reaches the bottom of the incline first, assuming they roll without slipping.",
    citation: { filename: 'Rotational_Dynamics_CheatSheet.pdf', page: 3 },
    showStepsByDefault: true,
    steps: [
      'Calculate the moment of inertia for the solid cylinder:\n$I_{\\text{solid}} = 0.5 \\times M \\times R^2 = 0.5 \\times 2 \\times 0.3^2 = 0.09 \\text{ kg m}^2$.',
      'Calculate the moment of inertia for the hollow cylinder:\n$I_{\\text{hollow}} = M \\times R^2 = 2 \\times 0.3^2 = 0.18 \\text{ kg m}^2$.',
      'Examine the acceleration formula from rotational dynamics: \n$a = \\frac{g \\sin\\theta}{1 + I/(MR^2)}$.\nFor the solid cylinder, this yields: \n$a_{\\text{solid}} = \\frac{g \\sin(30^{\\circ})}{1 + 0.5} = \\frac{2}{3} g \\sin(30^{\\circ})$.',
      'For the hollow cylinder, this yields:\n$a_{\\text{hollow}} = \\frac{g \\sin(30^{\\circ})}{1 + 1.0} = \\frac{1}{2} g \\sin(30^{\\circ})$.',
      'Since $a_{\\text{solid}} &gt; a_{\\text{hollow}}$, the solid cylinder accelerates faster down the ramp and wins the race. The hollow cylinder is slower because more potential energy is converted to rotational kinetic energy rather than translational kinetic energy.',
    ],
  },
];

// Pre-seeded threads list
const INITIAL_THREADS = [
  {
    id: 'thread-inertia',
    title: 'Why does moment of inertia matter?',
    subject: 'Physics',
    dateCategory: 'Today',
    messages: INITIAL_MESSAGES_INERTIA,
    draftText: '',
    draftSubject: 'Physics',
    attachedFile: null,
  },
  {
    id: 'thread-sn1',
    title: 'SN1 vs SN2 mechanisms',
    subject: 'Chemistry',
    dateCategory: 'Today',
    messages: [],
    draftText: '',
    draftSubject: 'Chemistry',
    attachedFile: null,
  },
  {
    id: 'thread-parts',
    title: 'Integration by parts practice',
    subject: 'Mathematics',
    dateCategory: 'Yesterday',
    messages: [],
    draftText: '',
    draftSubject: 'Mathematics',
    attachedFile: null,
  },
  {
    id: 'thread-bayes',
    title: 'Explain Bayes theorem simply',
    subject: 'Mathematics',
    dateCategory: 'Previous 7 Days',
    messages: [],
    draftText: '',
    draftSubject: 'Mathematics',
    attachedFile: null,
  },
  {
    id: 'thread-java',
    title: 'Java loops optimization',
    subject: 'Computer Science',
    dateCategory: 'Previous 7 Days',
    messages: [],
    draftText: '',
    draftSubject: 'Computer Science',
    attachedFile: null,
  },
];

// Mock answers dictionary
const MOCK_ANSWERS = {
  photosynthesis: {
    text: "## Photosynthesis Overview\nPhotosynthesis is the metabolic pathway used by photoautotrophic organisms (like plants, algae, and cyanobacteria) to harness light energy and convert it to chemical energy.\n\n### Chemical Equation\n$$6\\text{CO}_2 + 6\\text{H}_2\\text{O} + \\text{light energy} \\rightarrow \\text{C}_6\\text{H}_{12}\\text{O}_6 + 6\\text{O}_2$$\n\n### Core Stages:\n1. **Light-Dependent Reactions**: Occur in the thylakoid membranes where solar photons split water ($H_2O$), producing oxygen as a byproduct along with energy carriers ATP and NADPH.\n2. **Calvin Cycle (Light-Independent)**: Occurs in the stroma where carbon dioxide ($CO_2$) is fixed into glyceraldehyde-3-phosphate (G3P) using energy stored in ATP and NADPH.",
    citation: null,
    steps: [],
  },
  integral: {
    text: "## Integration by Parts Solve\nTo compute the integral $\\int x \\sin(x) \\, dx$, we use the Integration by Parts formula:\n$$\\int u \\, dv = uv - \\int v \\, du$$\n\nUsing the LIATE rule (Logarithmic, Inverse trig, Algebraic, Trigonometric, Exponential), we select:\n- Let $u = x$, which gives $du = dx$\n- Let $dv = \\sin(x) \\, dx$, which gives $v = -\\cos(x)$\n\n### Final Integral Evaluation\n$$\\int x \\sin(x) \\, dx = x(-\\cos(x)) - \\int -\\cos(x) \\, dx$$\n$$\\int x \\sin(x) \\, dx = -x \\cos(x) + \\sin(x) + C$$",
    citation: { filename: 'Integration_By_Parts_Worksheet.pdf', page: 1 },
    steps: [
      'Identify terms: algebraic term $x$ becomes $u$ and trigonometric term $\\sin(x)$ becomes $dv$.',
      'Compute derivatives and antiderivatives: $du = dx$ and $v = \\int \\sin(x) dx = -\\cos(x)$.',
      'Assemble terms inside integration by parts formula: $uv - \\int v du \\Rightarrow -x\\cos(x) - \\int -\\cos(x)dx$.',
      'Evaluate the final integral: $\\int \\cos(x)dx = \\sin(x)$. Add constant $C$ to yield $-x\\cos(x) + \\sin(x) + C$.',
    ],
  },
  thermodynamics: {
    text: "## Thermodynamics Summary\nThermodynamics studies thermal energy transfers, thermal properties of matter, and entropy transitions.\n\n### Fundamental Laws:\n- **First Law (Energy Conservation)**: The change in internal energy equals heat added minus work done: $dU = dQ - dW$.\n- **Second Law (Entropy Direction)**: Thermal processes always lead to an increase in total entropy for any isolated system: $dS \\geq 0$.",
    citation: { filename: 'Rotational_Dynamics_CheatSheet.pdf', page: 3 },
    steps: [],
  },
  sn1: {
    text: "## SN1 Carbocation Stability\nSN1 reactions take place in two stages: dissociation of a leaving group to form a carbocation intermediate, followed by nucleophilic attack. Tertiary carbons highly favor SN1 reactions because the tertiary carbocation intermediate is exceptionally stable.\n\n### Stabilization Causes:\n- **Inductive Charge Dispersion**: Neighbouring alkyl groups are electron-donating, pushing electron density onto the positive carbon.\n- **Hyperconjugation**: Nearby $\\sigma$-bonds align with the empty p-orbital of the carbocation, delocalizing charge.",
    citation: { filename: 'Organic_Chem_Reaction_Mechanisms.pdf', page: 4 },
    steps: [
      'Leaving group departs, creating a planar carbocation intermediate.',
      'Alkyl groups distribute charge through hyperconjugation and inductive effect.',
      'Nucleophile attacks the planar carbon from either side, generating a racemic mixture.',
    ],
  },
  default: {
    text: "Here is an analysis based on your query:\n\nRotational mechanics models torque as $\\tau = I \\alpha$, where $I$ represents the moment of inertia and $\\alpha$ represents the angular acceleration. Mass distribution away from the axis increases $I$, demanding higher torque for identical acceleration rates.",
    citation: { filename: 'Rotational_Dynamics_CheatSheet.pdf', page: 2 },
    steps: [],
  },
};

export default function DoubtSolverShell({ initialThreadId }) {
  const [threads, setThreads] = useState(INITIAL_THREADS);
  const [activeThreadId, setActiveThreadId] = useState(initialThreadId || 'thread-inertia');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isLoadingThreads, setIsLoadingThreads] = useState(true);

  // Sync route param threadId changes
  useEffect(() => {
    if (initialThreadId) {
      setActiveThreadId(initialThreadId);
    }
  }, [initialThreadId]);

  // Toggle state to simulate errors during AI matching response
  const [simulateError, setSimulateError] = useState(false);

  // Active inputs states (cached per thread on tab switch)
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('General');
  const [attachedFile, setAttachedFile] = useState(null);

  const inputRef = useRef(null);

  // Simulate initial loading of history sidebar lists
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoadingThreads(false);
    }, 450);
    return () => clearTimeout(timer);
  }, []);

  // Save current drafts before switching thread ID
  const handleSelectThread = (nextThreadId) => {
    if (nextThreadId === activeThreadId) return;

    setThreads((prev) =>
      prev.map((t) => {
        if (t.id === activeThreadId) {
          return {
            ...t,
            draftText: query,
            draftSubject: subject,
            attachedFile: attachedFile,
          };
        }
        return t;
      })
    );

    setActiveThreadId(nextThreadId);
  };

  // Load new thread draft values on active thread ID shift
  useEffect(() => {
    const targetThread = threads.find((t) => t.id === activeThreadId);
    if (targetThread) {
      setQuery(targetThread.draftText || '');
      setSubject(targetThread.draftSubject || 'General');
      setAttachedFile(targetThread.attachedFile || null);
    }
  }, [activeThreadId]);

  // Find currently active thread object
  const activeThread = useMemo(() => {
    return threads.find((t) => t.id === activeThreadId) || null;
  }, [threads, activeThreadId]);

  // Handle Thread Deletion
  const handleDeleteThread = (threadIdToDelete) => {
    const remaining = threads.filter((t) => t.id !== threadIdToDelete);
    setThreads(remaining);

    // If the active thread was deleted, select another one
    if (activeThreadId === threadIdToDelete) {
      if (remaining.length > 0) {
        setActiveThreadId(remaining[0].id);
      } else {
        setActiveThreadId('');
      }
    }
  };

  // Handle New Thread Creation
  const handleNewThread = () => {
    const newThreadId = `thread-new-${Date.now()}`;
    const newThread = {
      id: newThreadId,
      title: 'New Doubt Session',
      subject: 'General',
      dateCategory: 'Today',
      messages: [],
      draftText: '',
      draftSubject: 'General',
      attachedFile: null,
    };

    // Save current active draft first
    setThreads((prev) => [
      newThread,
      ...prev.map((t) => {
        if (t.id === activeThreadId) {
          return {
            ...t,
            draftText: query,
            draftSubject: subject,
            attachedFile: attachedFile,
          };
        }
        return t;
      }),
    ]);

    setActiveThreadId(newThreadId);
    setQuery('');
    setSubject('General');
    setAttachedFile(null);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  // Prefill input box from Suggested Prompt Chips
  const handleSelectChip = (text) => {
    setQuery(text);
    inputRef.current?.focus();
  };

  // Submit user message and trigger RAG Agent streaming simulation
  const handleSubmitMessage = (textToSend, fileToSend) => {
    if (!textToSend && !fileToSend) return;

    const userText = textToSend || `Uploaded file: ${fileToSend.name}`;
    const userMsg = {
      id: `msg-user-${Date.now()}`,
      role: 'user',
      text: userText,
      file: fileToSend,
    };

    // Update active thread's title dynamically if it was a "New Doubt Session"
    const hasDefaultTitle = activeThread?.title === 'New Doubt Session';
    const cleanTitle = hasDefaultTitle
      ? textToSend.length > 32
        ? textToSend.substring(0, 32) + '...'
        : textToSend
      : activeThread?.title;

    // Clear active layout inputs
    setQuery('');
    setAttachedFile(null);

    // AI placeholder response object
    const aiPlaceholderId = `msg-ai-${Date.now()}`;
    const aiPlaceholder = {
      id: aiPlaceholderId,
      role: 'assistant',
      text: fileToSend ? `Reading your document ${fileToSend.name}...` : '',
      isTyping: !fileToSend, // show generic typing indicator if no file
      isReading: !!fileToSend,
      isStreaming: false,
    };

    // Append User + AI placeholder messages to state
    setThreads((prev) =>
      prev.map((t) => {
        if (t.id === activeThreadId) {
          return {
            ...t,
            title: cleanTitle,
            messages: [...t.messages, userMsg, aiPlaceholder],
          };
        }
        return t;
      })
    );

    // Trigger mock streaming pipeline
    triggerMockStreamingResponse(aiPlaceholderId, userText, fileToSend);
  };

  // Re-trigger/regenerate response
  const handleRegenerateMessage = (msgIndex) => {
    // Look up user message just before this AI index
    const userMsg = activeThread?.messages[msgIndex - 1];
    const aiMsg = activeThread?.messages[msgIndex];
    if (!userMsg || !aiMsg) return;

    // Reset AI message in thread to typing status
    setThreads((prev) =>
      prev.map((t) => {
        if (t.id === activeThreadId) {
          const updatedMessages = [...t.messages];
          updatedMessages[msgIndex] = {
            ...aiMsg,
            text: '',
            isTyping: true,
            isStreaming: false,
            isError: false,
            citation: null,
            steps: [],
          };
          return { ...t, messages: updatedMessages };
        }
        return t;
      })
    );

    triggerMockStreamingResponse(aiMsg.id, userMsg.text, userMsg.file);
  };

  // Mock Streaming Core algorithm
  const triggerMockStreamingResponse = (aiMsgId, userPrompt, attachedFile) => {
    const delay = attachedFile ? 1400 : 750; // extra time to read file

    setTimeout(() => {
      // If error simulation is enabled, render System Error block
      if (simulateError) {
        setThreads((prev) =>
          prev.map((t) => {
            if (t.id === activeThreadId) {
              return {
                ...t,
                messages: t.messages.map((m) => {
                  if (m.id === aiMsgId) {
                    return {
                      ...m,
                      isTyping: false,
                      isReading: false,
                      isError: true,
                    };
                  }
                  return m;
                }),
              };
            }
            return t;
          })
        );
        return;
      }

      // Identify corresponding answer structure
      let answerMatch = MOCK_ANSWERS.default;
      const lowerPrompt = userPrompt.toLowerCase();

      if (lowerPrompt.includes('photosynthesis')) {
        answerMatch = MOCK_ANSWERS.photosynthesis;
      } else if (lowerPrompt.includes('integral') || lowerPrompt.includes('∫')) {
        answerMatch = MOCK_ANSWERS.integral;
      } else if (lowerPrompt.includes('thermodynamics')) {
        answerMatch = MOCK_ANSWERS.thermodynamics;
      } else if (lowerPrompt.includes('sn1') || lowerPrompt.includes('carbocation')) {
        answerMatch = MOCK_ANSWERS.sn1;
      }

      // Stream text chunk printing
      const textToStream = answerMatch.text;
      let currentLen = 0;

      const streamTimer = setInterval(() => {
        // Appends small chunks of ~4-7 characters per tick
        const tickIncrement = Math.floor(Math.random() * 4) + 4;
        currentLen += Math.min(tickIncrement, textToStream.length - currentLen);
        const slicedText = textToStream.substring(0, currentLen);
        const isDone = currentLen >= textToStream.length;

        setThreads((prev) =>
          prev.map((t) => {
            if (t.id === activeThreadId) {
              return {
                ...t,
                messages: t.messages.map((m) => {
                  if (m.id === aiMsgId) {
                    return {
                      ...m,
                      text: slicedText,
                      isTyping: false,
                      isReading: false,
                      isStreaming: !isDone,
                      // append citations & steps only when complete
                      citation: isDone ? answerMatch.citation : null,
                      steps: isDone ? answerMatch.steps : [],
                    };
                  }
                  return m;
                }),
              };
            }
            return t;
          })
        );

        if (isDone) {
          clearInterval(streamTimer);
        }
      }, 30);
    }, delay);
  };

  return (
    <div className="flex h-[calc(100vh-60px)] w-full border border-[#2A2D33] rounded-xl bg-[#1D1D22]/10 overflow-hidden">
      {/* 1. Left history sidebar collapsible */}
      <ThreadHistorySidebar
        threads={threads}
        activeThreadId={activeThreadId}
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
        onSelectThread={handleSelectThread}
        onDeleteThread={handleDeleteThread}
        onNewThread={handleNewThread}
        isLoadingThreads={isLoadingThreads}
      />

      {/* 2. Chat Conversation view & text input column */}
      <div className="flex-1 flex flex-col h-full relative">
        {/* Toggle option for developers to simulate AI Doubt Solver failure */}
        <div className="absolute top-3 right-4 z-10 flex items-center gap-1.5 select-none opacity-40 hover:opacity-100 transition duration-150">
          <label className="text-[10px] font-bold text-[#737171] tracking-wider uppercase cursor-pointer" htmlFor="err-simulate">
            Simulate Response Error
          </label>
          <input
            type="checkbox"
            id="err-simulate"
            checked={simulateError}
            onChange={(e) => setSimulateError(e.target.checked)}
            className="rounded border-[#2A2D33] bg-[#0D0F12] text-[#B36357] focus:ring-0 cursor-pointer h-3 w-3"
          />
        </div>

        <ConversationColumn
          thread={activeThread}
          query={query}
          setQuery={setQuery}
          subject={subject}
          setSubject={setSubject}
          attachedFile={attachedFile}
          setAttachedFile={setAttachedFile}
          onSubmitMessage={handleSubmitMessage}
          onRegenerateMessage={handleRegenerateMessage}
          onSelectChip={handleSelectChip}
          inputRef={inputRef}
        />
      </div>
    </div>
  );
}
