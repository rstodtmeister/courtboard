import React, { useEffect, useRef, useState } from "react";
import {
  dataMode,
  expiredLinkMessage,
  scoreOutbox,
  loadScoreConflict,
} from "./dataApi";
import { ScoreTransportError } from "./scoreOutbox";
import type { ScoreEntryData } from "./types";

export function ScoreSyncStatus({
  gameId,
  onResolved,
}: {
  gameId: string;
  onResolved: (data: ScoreEntryData) => void;
}) {
  const [, update] = useState(0);
  const [recovered, setRecovered] = useState("");
  const [conflictHint, setConflictHint] = useState("");
  const resolved = useRef(onResolved);
  resolved.current = onResolved;
  useEffect(
    () => scoreOutbox.subscribe(() => update((value) => value + 1)),
    [],
  );
  useEffect(() => {
    if (dataMode !== "supabase" || !gameId) return;
    setConflictHint("");
    setRecovered("");
    let stopped = false;
    let checking = false;
    async function recover() {
      const status = scoreOutbox.status(gameId);
      if (
        stopped ||
        checking ||
        !status.revisionConflict ||
        status.saving ||
        status.storageFailure ||
        !navigator.onLine
      )
        return;
      checking = true;
      try {
        const data = await loadScoreConflict(gameId);
        if (!stopped) {
          resolved.current(data);
          setConflictHint("");
          setRecovered(gameId);
        }
      } catch (error) {
        if (!stopped && error instanceof ScoreTransportError) {
          setConflictHint(error.message);
          if (error.permanent) stopped = true;
        }
        // Keep the old queue blocked until an authoritative snapshot is available.
        // Network failures are retried without asking the referee to reconcile data.
      } finally {
        checking = false;
      }
    }
    const unsubscribe = scoreOutbox.subscribe(() => {
      void recover();
    });
    const timer = window.setInterval(() => {
      void recover();
    }, 2000);
    window.addEventListener("online", recover);
    void recover();
    return () => {
      stopped = true;
      unsubscribe();
      window.clearInterval(timer);
      window.removeEventListener("online", recover);
    };
  }, [gameId]);
  const status =
    dataMode === "supabase" && gameId ? scoreOutbox.status(gameId) : null;
  useEffect(() => {
    if (!recovered) return;
    const timer = window.setTimeout(() => setRecovered(""), 6000);
    return () => window.clearTimeout(timer);
  }, [recovered]);
  if (!status) return null;
  if (status.revisionConflict) {
    return (
      <div className="status score-conflict-notice" role="status">
        {conflictHint ||
          "Der Spielstand wurde geändert. Die Eingabe ist bis zum Abgleich gesperrt."}
      </div>
    );
  }
  if (!status.blocked) {
    if (status.pending && status.offline) {
      return (
        <div className="status score-pending-notice" role="status">
          Eingaben lokal gespeichert. Die Serverbestätigung steht noch aus.
        </div>
      );
    }
    if (recovered === gameId) {
      return (
        <div className="status score-conflict-notice" role="status">
          Neuerer Spielstand übernommen. Bitte vor dem Weiterzählen prüfen.
        </div>
      );
    }
    return null;
  }
  return (
    <div className="status score-sync-notice" role="status">
      {status.blocked === expiredLinkMessage
        ? expiredLinkMessage
        : "Die Erfassung ist momentan nicht möglich. Bitte die Turnierleitung kontaktieren."}
    </div>
  );
}
