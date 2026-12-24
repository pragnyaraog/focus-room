export const ACTOR = '11111111-1111-4111-8111-111111111111';
export const OTHER = '22222222-2222-4222-8222-222222222222';
export const ROOM = '33333333-3333-4333-8333-333333333333';
export const NOTE = '44444444-4444-4444-8444-444444444444';

export const state = {};
export function reset() {
  Object.assign(state, {
    user: { id: ACTOR },
    membership: { room_id: ROOM },
    room: { id: ROOM, is_private: false, created_by: OTHER, name: 'Physics' },
    note: { owner_id: ACTOR, content: 'Stored note content for the test.', title: 'Physics' },
    share: null,
    admission: { status: 'admitted', room_id: ROOM },
    quota: true,
    aalAllowed: true,
    queries: [],
    rpcs: [],
    providers: [],
    providerUnavailable: false,
    summaryRpc: null,
    quizRpc: null,
    quizService: null,
    modelResponse: null, verificationResponse: null, verifierUnavailable: false,
    sdkVector: null, finishReason: null, onGenerate: null,
    publication: null,
    citation: null,
    userRpc: null,
    doubtSession: null,
    doubtHistory: [],
    retrievalRpc: null,
    queryEmbedding: null,
  });
}

function createClientStub(role) {
  return {
    auth: {
      async getUser() { return { data: { user: state.user } }; },
      async getClaims() { return { data: { claims: { sub: state.user?.id, aal: 'aal1' } } }; },
    },
    rpc(name, input) {
      state.rpcs.push([name, input]);
      if (name === 'focusroom_aal_allowed') return Promise.resolve({ data: state.aalAllowed, error: null });
      if (name === 'focusroom_daily_revision') return { async abortSignal() { return state.userRpc; } };
      if (name === 'focusroom_session_summaries') return { async abortSignal() { return state.summaryRpc(input); } };
      if (state.quizRpc && name.includes('quiz')) return { async abortSignal(signal) { return state.quizRpc(name, input, signal); } };
      if (name === 'retrieve_focusroom_evidence') return { async abortSignal() { return state.retrievalRpc(input); } };
      if (name === 'read_focusroom_citation') return { async abortSignal() { return state.citation ?? { data: { status: 'unavailable' } }; } };
      return Promise.resolve(state.userRpc ?? { data: null, error: null });
    },
    from(table) {
      const query = { table, operation: 'select', filters: [], role };
      state.queries.push(query);
      const result = () => ({
        data: table === 'room_members' ? state.membership
          : table === 'study_rooms' ? state.room
          : table === 'doubt_sessions' ? state.doubtSession
          : table === 'doubt_messages' ? query.operation === 'insert' ? { id: NOTE, ...query.payload } : query.filters.some(([, field]) => field === 'id')
            ? state.doubtHistory.find((row) => query.filters.every(([, field, value]) => row[field] === value))
            : state.doubtHistory
          : table === 'notes' ? state.note
          : table === 'note_shares' ? state.share
          : table === 'room_messages' ? query.operation === 'insert' ? query.payload : [{ content: 'stored room context' }]
          : null,
        error: null,
      });
      const builder = {
        select() { return this; },
        insert(payload) { Object.assign(query, { operation: 'insert', payload }); return this; },
        eq(...args) { query.filters.push(['eq', ...args]); return this; },
        is(...args) { query.filters.push(['is', ...args]); return this; },
        lt(...args) { query.filters.push(['lt', ...args]); return this; },
        order() { return this; },
        limit() { return this; },
        abortSignal() { return this; },
        maybeSingle() { return this; },
        single() { return this; },
        then(resolve) { return Promise.resolve(result()).then(resolve); },
      };
      return builder;
    },
  };
}

export async function createClient() {
  return createClientStub('user');
}

export function createAdminClient() {
  return {
    ...createClientStub('service'),
    rpc(name, input) {
      state.rpcs.push([name, input]);
      return { async abortSignal() {
        if (name === 'publish_focusroom_session_summary') return state.summaryRpc(input);
        if (state.quizService && (name.includes('quiz') || name.includes('flashcards') || name.includes('study_note'))) return state.quizService(name, input);
        if (name === 'publish_focusroom_answer') {
          if (state.publication) return state.publication(input);
          const question = state.queries.find(({ table, operation }) => table === 'doubt_messages' && operation === 'insert');
          return { data: { id: NOTE, content: input.p_sections.map(({ text }) => text).join(' ') ||
            'There is not enough evidence to answer this question.', retrieval_document_ids: question?.payload.retrieval_document_ids } };
        }
        return name === 'reserve_focusroom_quota' ? { data: state.quota } : { data: state.admission };
      } };
    },
  };
}

export const geminiClient = {
  async embed(input) {
    state.providers.push(input);
    return state.queryEmbedding;
  },
  async generate(input) {
    state.providers.push(input);
    state.onGenerate?.();
    return state.providerUnavailable || (input.contents.includes('"kind":"answer"') || input.contents.includes('\"kind\":\"quiz\"') || input.contents.includes('\"kind\":\"flashcards\"')) && state.verifierUnavailable
      ? { success: false, reason: typeof state.providerUnavailable === 'string'
        ? state.providerUnavailable : 'AI is temporarily unavailable.' }
      : { success: true, text: (input.contents.includes('\"checks\"') || input.config?.systemInstruction?.includes('Independently verify'))
        ? state.verificationResponse ?? JSON.stringify({ valid: true, checks: JSON.parse(input.contents).items.map(() => true) })
        : state.modelResponse ?? 'Summary' };
  },
};

export async function prepareGeneration(input) {
  state.providers.push(input);
  return input;
}

export async function* streamGeneration() {
  yield { text: 'AI reply', candidates: [{ finishReason: state.finishReason }] };
}

export class GoogleGenAI {
  constructor(options) {
    state.sdkAttempts = options.httpOptions.retryOptions.attempts;
    this.models = {
      async countTokens(input) {
        state.countedInput = input;
        return { totalTokens: state.providerTokenCount };
      },
      async embedContent(input) {
        state.embedInput = input;
        return { embeddings: [{ values: state.sdkVector }] };
      },
      async generateContent(input) {
        state.generatedInput = input;
        const verification = input.config?.systemInstruction?.includes('Independently verify');
        return { candidates: [{ finishReason: state.finishReason }], text: verification ? state.verificationResponse ?? JSON.stringify({ valid: true, checks: JSON.parse(input.contents).items.map(() => true) }) : state.modelResponse ?? 'Summary' };
      },
    };
  }
}
