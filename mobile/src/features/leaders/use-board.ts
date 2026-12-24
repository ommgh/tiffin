import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { api, reasonOf } from "~/lib/api";

/* Shapes from GET /api/play/boards (src/server/core/boards.ts in the web app). */
export type BoardRow = { position: number; name: string; score: number; me: boolean };
export type Win = { game: string; position: number; month: string; prize: string; given: boolean };
export type BoardData = {
  board: { month: string; game: string; top: BoardRow[]; me: { position: number; score: number } | null; near: BoardRow[] };
  wins: Win[];
  games: string[];
};

/**
  One board, loaded each time the tab comes into view. Replies are filed under the board they were
  asked for, so a slow one can never show up on another board, and going back to a board is instant.
*/
export function useBoard(guestId: string | undefined, venueId: string | undefined, game: string) {
  const [boards, setBoards] = useState<Record<string, BoardData>>({});
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const at = guestId && venueId ? `${guestId}|${venueId}|` : null;
  const key = at && at + game;

  const load = useCallback(async () => {
    if (!key || !venueId) return;
    try {
      const data = await api<BoardData>(`/api/play/boards?venueId=${encodeURIComponent(venueId)}&game=${encodeURIComponent(game)}`);
      setBoards((b) => ({ ...b, [key]: data }));
      setErrors((e) => ({ ...e, [key]: null }));
    } catch (e) {
      setErrors((all) => ({ ...all, [key]: reasonOf(e) }));
    }
  }, [key, venueId, game]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const data = key ? boards[key] : undefined;
  return {
    data,
    error: (key && errors[key]) || null,
    /** last month's prizes come with every board, so any loaded board of this cafe has them */
    wins: (data ?? Object.entries(boards).find(([k]) => at && k.startsWith(at))?.[1])?.wins ?? [],
    load,
  };
}
