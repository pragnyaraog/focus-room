'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, UserMinus, UserPlus, Users } from 'lucide-react';
import { getFriendsDirectory, inviteFriendToRoom, removeFriend, requestFriend, respondToFollowRequest } from '@/app/actions/social';
import { getInviteableRooms } from '@/app/actions/rooms';
import { createClient } from '@/lib/supabase/client';
import { toast } from '@/components/ui/toast';

export default function FriendsOnline() {
  const [friends, setFriends] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [inviteRoom, setInviteRoom] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const hasLoaded = useRef(false);
  const [error, setError] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchRetry, setSearchRetry] = useState(0);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    if (!hasLoaded.current) setLoading(true);
    try {
      const [friendResult, roomResult] = await Promise.all([getFriendsDirectory(), getInviteableRooms()]);
      if (friendResult.error) {
        setError(friendResult.error);
        return;
      }
      setFriends(friendResult.data || []);
      setRooms(roomResult.data || []);
      setError('');
      hasLoaded.current = true;
    } catch (cause) {
      console.error('[FriendsOnline] refresh failed', cause);
      setError('Friends are temporarily unavailable. Try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    const timer = window.setInterval(refresh, 30000);
    return () => window.clearInterval(timer);
  }, [refresh]);
  useEffect(() => {
    let active = true;
    const normalizedQuery = query.trim();
    if (normalizedQuery.length < 2) {
      setResults([]);
      setSearchError('');
      setSearchLoading(false);
      return undefined;
    }
    setSearchLoading(true);
    setSearchError('');
    const timeout = setTimeout(async () => {
      try {
        const result = await getFriendsDirectory(normalizedQuery);
        if (active) {
          setResults(result.data || []);
          setSearchError(result.error || '');
        }
      } catch (cause) {
        if (active) {
          console.error('[FriendsOnline] search failed', cause);
          setResults([]);
          setSearchError('Profile search is temporarily unavailable.');
        }
      } finally {
        if (active) setSearchLoading(false);
      }
    }, 220);
    return () => { active = false; clearTimeout(timeout); };
  }, [query, searchRetry]);

  const acceptedIds = useMemo(() => friends.filter((friend) => friend.relation === 'accepted').map((friend) => friend.user_id), [friends]);
  useEffect(() => {
    if (!acceptedIds.length) return undefined;
    const supabase = createClient();
    const channel = supabase.channel('focusroom-friend-presence:' + acceptedIds.join(','))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_presence' }, (payload) => {
        const row = payload.new;
        if (!row?.user_id || !acceptedIds.includes(row.user_id)) return;
        const fresh = Date.now() - new Date(row.updated_at).getTime() < 90000;
        setFriends((current) => current.map((friend) => friend.user_id === row.user_id
          ? { ...friend, is_online: row.status === 'online' && fresh, current_room_id: fresh ? row.current_room_id : null }
          : friend));
      }).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [acceptedIds.join(',')]);

  const onlineCount = error ? null : friends.filter((friend) => friend.relation === 'accepted' && friend.is_online).length;
  const run = async (operation, successMessage) => {
    const result = await operation();
    if (!result.success) toast({ title: 'Could not update friends', description: result.error, variant: 'destructive' });
    else { toast({ title: successMessage }); await refresh(); }
  };

  const searchResults = query.trim().length >= 2 ? results : [];

  return (
    <section className="rounded-xl border border-[#2A2D33] bg-[#1D1D22] p-4 space-y-3" aria-labelledby="friends-online-heading">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Users className="h-3.5 w-3.5 text-[#9E9B9A]" aria-hidden="true" />
          <h2 id="friends-online-heading" className="text-xs font-semibold text-[#FDFDFD]">Friends Online</h2>
        </div>
        <span className="text-[10px] font-medium text-[#9E9B9A]" aria-live="polite">
          {loading ? 'Checking…' : onlineCount === null ? 'Status unavailable' : `${onlineCount} online`}
        </span>
      </div>

      {loading ? <p className="py-3 text-center text-xs text-[#9E9B9A]" role="status">Loading friends…</p> : null}
      {error ? <div className="space-y-2 text-center"><p className="text-xs text-[#E19C90]" role="alert">{error}</p><button type="button" disabled={refreshing} onClick={refresh} className="text-xs text-[#E19C90] underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E19C90] disabled:opacity-60">{refreshing ? 'Retrying…' : 'Retry'}</button></div> : null}

      {!loading && !error && friends.filter((friend) => friend.relation === 'accepted').length === 0 ? (
        <p className="py-2 text-center text-xs text-[#9E9B9A]">No friends connected yet. Use Invite friends to find people by name or username.</p>
      ) : null}
      {!loading && !error && <ul className="space-y-1.5" aria-label="Friend connections">
        {friends.filter((friend) => friend.relation === 'accepted').slice(0, 5).map((friend) => (
          <li key={friend.user_id} className="flex min-w-0 items-center gap-2 rounded-lg bg-[#0D0F12] px-2.5 py-2">
            <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${friend.is_online ? 'bg-[#22C55E]' : 'bg-[#737171]'}`} />
            <span className="min-w-0 flex-1 truncate text-xs text-[#FDFDFD]">{friend.full_name || friend.username}</span>
            <span className="shrink-0 text-[10px] text-[#9E9B9A]">{friend.is_online ? 'Online' : 'Offline'}</span>
            {rooms.length > 0 && <button
              type="button" aria-label={`Invite ${friend.full_name || friend.username} to a study room`}
              onClick={() => setInviteRoom(inviteRoom === friend.user_id ? '' : friend.user_id)}
              className="rounded p-1 text-[#E19C90] hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E19C90]"
            ><UserPlus className="h-3.5 w-3.5" /></button>}
            <button type="button" aria-label={`Remove ${friend.full_name || friend.username}`} onClick={() => run(() => removeFriend(friend.user_id), 'Connection removed')}
              className="rounded p-1 text-[#9E9B9A] hover:text-[#E19C90] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E19C90]">
              <UserMinus className="h-3.5 w-3.5" />
            </button>
            {inviteRoom === friend.user_id && <select aria-label="Choose a room to invite this friend to" className="max-w-28 rounded border border-[#2A2D33] bg-[#0D0F12] px-1.5 py-1 text-[10px] text-[#FDFDFD]"
              value="" onChange={(event) => {
                const roomId = event.target.value;
                if (roomId) run(() => inviteFriendToRoom(roomId, friend.user_id), 'Room invitation sent');
                setInviteRoom('');
              }}>
              <option value="">Choose room</option>{rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}
            </select>}
          </li>
        ))}
      </ul>}

      {!loading && !error && friends.filter((friend) => friend.relation === 'pending_received').map((friend) => (
        <div key={friend.user_id} className="flex items-center gap-2 rounded-lg border border-[#2A2D33] p-2 text-xs">
          <span className="min-w-0 flex-1 truncate">{friend.full_name || friend.username} sent a request</span>
          <button aria-label={`Accept request from ${friend.full_name || friend.username}`} onClick={() => run(() => respondToFollowRequest(friend.request_notification_id, 'accept'), 'Friend request accepted')}
            className="rounded p-1 text-[#22C55E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E19C90]"><Check className="h-4 w-4" /></button>
          <button aria-label={`Reject request from ${friend.full_name || friend.username}`} onClick={() => run(() => respondToFollowRequest(friend.request_notification_id, 'decline'), 'Friend request declined')}
            className="rounded px-1 text-[#9E9B9A] hover:text-[#E19C90] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E19C90]">Reject</button>
        </div>
      ))}

      {!loading && !error && friends.filter((friend) => friend.relation === 'pending_sent').map((friend) => (
        <p key={friend.user_id} className="px-2 text-[10px] text-[#9E9B9A]">Request pending for {friend.full_name || friend.username}</p>
      ))}

      <button type="button" onClick={() => setShowSearch((open) => !open)} aria-expanded={showSearch}
        className="flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[#2A2D33] py-1.5 text-[10px] font-medium text-[#E19C90] hover:bg-white/[0.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E19C90]">
        <UserPlus className="h-3.5 w-3.5" /> {showSearch ? 'Close friend search' : 'Invite friends'}
      </button>
      {showSearch && <div className="space-y-2 border-t border-[#2A2D33] pt-3">
        <label htmlFor="friend-search" className="text-[10px] font-semibold uppercase tracking-wide text-[#9E9B9A]">Find friends</label>
        <input id="friend-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name or username"
          className="w-full rounded-lg border border-[#2A2D33] bg-[#0D0F12] px-3 py-2 text-xs text-[#FDFDFD] placeholder:text-[#737171] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E19C90]" />
        {searchLoading && <p className="text-[10px] text-[#9E9B9A]" role="status">Searching profiles…</p>}
        {searchError && <div className="flex items-center justify-between gap-2"><p className="text-[10px] text-[#E19C90]" role="alert">{searchError}</p><button type="button" onClick={() => setSearchRetry((value) => value + 1)} className="text-[10px] text-[#E19C90] underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E19C90]">Retry</button></div>}
        {!searchLoading && !searchError && searchResults.length > 0 && <ul className="max-h-44 space-y-1 overflow-y-auto" aria-label="People search results">
          {searchResults.slice(0, 6).map((person) => <li key={person.user_id} className="flex items-center gap-2 rounded-lg bg-[#0D0F12] p-2">
            <span className="min-w-0 flex-1 truncate text-xs">{person.full_name || person.username}<span className="ml-1 text-[#9E9B9A]">@{person.username}</span></span>
            {person.relation === 'none' && <button onClick={() => run(() => requestFriend(person.user_id), 'Friend request sent')} className="text-[10px] text-[#E19C90] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E19C90]">Add</button>}
            {person.relation === 'pending_sent' && <span className="text-[10px] text-[#9E9B9A]">Pending</span>}
            {person.relation === 'pending_received' && <button onClick={() => run(() => respondToFollowRequest(person.request_notification_id, 'accept'), 'Friend request accepted')} className="text-[10px] text-[#22C55E]">Accept</button>}
            {person.relation === 'accepted' && <span className="text-[10px] text-[#22C55E]">Connected</span>}
          </li>)}
        </ul>}
        {!searchLoading && !searchError && query.trim().length >= 2 && !searchResults.length && <p className="text-[10px] text-[#9E9B9A]">No matching profiles found.</p>}
      </div>}
    </section>
  );
}
