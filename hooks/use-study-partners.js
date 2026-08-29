'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase/client';
import {
  getStudyPartners,
  getPartnerRequests,
  sendPartnerRequest,
  acceptPartnerRequest,
  declinePartnerRequest,
  cancelPartnerRequest,
  removeStudyPartner,
  updatePresence,
} from '@/app/actions/partners';

export function useStudyPartners(userId) {
  const [partners, setPartners] = useState([]);
  const [incoming, setIncoming] = useState([]);
  const [outgoing, setOutgoing] = useState([]);
  const [loading, setLoading] = useState(true);
  const channelRef = useRef(null);

  const fetchAll = useCallback(async () => {
    if (!userId) return;
    try {
      const [partnersRes, requestsRes] = await Promise.all([
        getStudyPartners(),
        getPartnerRequests(),
      ]);
      if (!partnersRes.error) setPartners(partnersRes.data);
      if (!requestsRes.error) {
        setIncoming(requestsRes.incoming);
        setOutgoing(requestsRes.outgoing);
      }
    } catch (e) {
      console.error('[useStudyPartners] fetch error:', e);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  // Initial fetch + presence heartbeat
  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }
    fetchAll();

    // Mark user as online
    updatePresence('online').catch(() => {});

    // Heartbeat every 3 minutes
    const heartbeat = setInterval(() => {
      updatePresence('online').catch(() => {});
    }, 3 * 60 * 1000);

    // Mark offline on tab close
    const handleOffline = () => updatePresence('offline').catch(() => {});
    window.addEventListener('beforeunload', handleOffline);

    return () => {
      clearInterval(heartbeat);
      window.removeEventListener('beforeunload', handleOffline);
      updatePresence('offline').catch(() => {});
    };
  }, [userId, fetchAll]);

  // Realtime subscriptions
  useEffect(() => {
    if (!userId || !isSupabaseConfigured) return;

    const channel = supabase
      .channel(`study_partners:${userId}`)
      // study_partner_requests changes
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'study_partner_requests',
          filter: `sender_id=eq.${userId}`,
        },
        () => fetchAll()
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'study_partner_requests',
          filter: `receiver_id=eq.${userId}`,
        },
        () => fetchAll()
      )
      // study_partners changes
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'study_partners',
          filter: `user_id_1=eq.${userId}`,
        },
        () => fetchAll()
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'study_partners',
          filter: `user_id_2=eq.${userId}`,
        },
        () => fetchAll()
      )
      // Presence updates for partners
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'user_presence',
        },
        (payload) => {
          const updatedUserId = payload.new?.user_id;
          if (!updatedUserId) return;
          setPartners(prev =>
            prev.map(p =>
              p.id === updatedUserId
                ? {
                    ...p,
                    online: payload.new.status === 'online',
                    last_seen: payload.new.last_seen,
                  }
                : p
            )
          );
        }
      )
      .subscribe();

    channelRef.current = channel;
    return () => {
      if (channelRef.current) supabase.removeChannel(channelRef.current);
    };
  }, [userId, fetchAll]);

  // ── Actions ────────────────────────────────────────────────────────────────

  const sendRequest = useCallback(async (targetUserId, message = '') => {
    const res = await sendPartnerRequest(targetUserId, message);
    if (res.success) await fetchAll();
    return res;
  }, [fetchAll]);

  const acceptRequest = useCallback(async (requestId) => {
    const res = await acceptPartnerRequest(requestId);
    if (res.success) await fetchAll();
    return res;
  }, [fetchAll]);

  const declineRequest = useCallback(async (requestId) => {
    const res = await declinePartnerRequest(requestId);
    if (res.success) await fetchAll();
    return res;
  }, [fetchAll]);

  const cancelRequest = useCallback(async (requestId) => {
    const res = await cancelPartnerRequest(requestId);
    if (res.success) await fetchAll();
    return res;
  }, [fetchAll]);

  const removePartner = useCallback(async (partnerUserId) => {
    const res = await removeStudyPartner(partnerUserId);
    if (res.success) await fetchAll();
    return res;
  }, [fetchAll]);

  // Derive partner user IDs set for quick lookup
  const partnerUserIds = new Set(partners.map(p => p.id));
  const outgoingTargetIds = new Set(outgoing.filter(r => r.status === 'pending').map(r => r.receiver_id));
  const incomingRequestIds = new Map(incoming.map(r => [r.sender_id, r.id]));

  // Relationship status helper
  const getRelationship = useCallback((targetUserId) => {
    if (partnerUserIds.has(targetUserId)) return 'partners';
    if (outgoingTargetIds.has(targetUserId)) return 'request_sent';
    if (incomingRequestIds.has(targetUserId)) return 'request_received';
    return 'none';
  }, [partnerUserIds, outgoingTargetIds, incomingRequestIds]);

  return {
    partners,
    incoming,
    outgoing,
    loading,
    incomingCount: incoming.length,
    sendRequest,
    acceptRequest,
    declineRequest,
    cancelRequest,
    removePartner,
    getRelationship,
    refresh: fetchAll,
  };
}
