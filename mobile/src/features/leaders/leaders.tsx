import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { gameById, games } from "@/lib/games";
import { usePull } from "~/features/home/use-pull";
import { useVisit } from "~/features/home/use-visit";
import { homeVenue, refresh, useOffline, usePlayer } from "~/lib/store";
import { radius, useColors } from "~/theme";
import { Button, Card, formatNumber, Heading, Note, Screen, Skeleton, Stud, Text, TextButton } from "~/ui";

import { useBoard, type BoardRow, type Win } from "./use-board";

const OVERALL = "overall";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const boardName = (id: string) => (id === OVERALL ? "Overall" : (gameById(id)?.name ?? id));
/** "2026-12" to "December" */
const monthName = (m: string) => MONTHS[Number(m.split("-")[1]) - 1] ?? m;
function ordinal(n: number) {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  return `${formatNumber(n)}${teen ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
}

/** This month's leaderboards at one cafe, and any prize the guest won last month. */
export function Leaders() {
  const router = useRouter();
  const p = usePlayer();
  const offline = useOffline();
  const at = useVisit();
  const [pick, setPick] = useState<{ venueId: string; visitId: string | undefined } | null>(null);
  const [wanted, setGame] = useState(OVERALL);

  // a picked cafe holds until the next check-in, which moves the screen to the cafe you're at
  const picked = pick && pick.visitId === at?.visit.id ? p?.venueInfo[pick.venueId] : null;
  const cafe = picked ?? at?.venue ?? homeVenue(p, Infinity);
  const venueId = cafe?.venue.id;
  const boards = [OVERALL, ...games.filter((g) => g.mode === "solo" && !cafe?.gamesOff.includes(g.id)).map((g) => g.id)];
  const game = boards.includes(wanted) ? wanted : OVERALL;

  const { data, error, wins, load } = useBoard(p?.guestId, venueId, game);
  const pull = usePull(() => Promise.all([refresh(), load()]));
  const retry = usePull(() => (p ? load() : refresh()));

  if (!p)
    return (
      <Screen tabs {...pull}>
        <Heading>Leaderboards</Heading>
        {offline ? <Problem reason={offline} busy={retry.refreshing} onRetry={retry.onRefresh} /> : <Skeleton height={320} />}
      </Screen>
    );

  if (!cafe)
    return (
      <Screen tabs {...pull}>
        <Heading>Leaderboards</Heading>
        <Card style={{ gap: 14 }}>
          <Text>Every cafe has its own monthly leaderboards. Scan the QR on a table to get on one.</Text>
          <Button onPress={() => router.push("/scan")}>Scan your table</Button>
        </Card>
      </Screen>
    );

  const cafes = Object.keys(p.venues).flatMap((id) => p.venueInfo[id] ?? []);
  const board = data?.board;
  const here = at?.visit.venueId === venueId && at?.visit.verified !== false;
  const playTo = game === OVERALL ? () => router.navigate("/") : () => router.push({ pathname: "/play/[game]", params: { game } });

  return (
    <Screen tabs {...pull}>
      <View style={{ gap: 6 }}>
        <Heading>Leaderboards</Heading>
        <Text muted>
          {board ? `${monthName(board.month)} at ${cafe.venue.name}. ` : `This month at ${cafe.venue.name}. `}
          {cafe.board
            ? `The top ${cafe.board.winners} on each board at the end of the month win ${cafe.board.prize}.`
            : "Only games played at the cafe count."}
        </Text>
      </View>

      {cafes.length > 1 && (
        <Picker
          label="Cafes"
          options={cafes.map((v) => ({ id: v.venue.id, name: v.venue.name }))}
          value={cafe.venue.id}
          onPick={(id) => setPick({ venueId: id, visitId: at?.visit.id })}
        />
      )}

      {wins.map((w) => (
        <WinCard key={w.game} win={w} tag={p.guestId.slice(-4).toUpperCase()} />
      ))}

      <Picker label="Boards" options={boards.map((id) => ({ id, name: boardName(id) }))} value={game} onPick={setGame} />

      {error && !board && <Problem reason={error} busy={retry.refreshing} onRetry={retry.onRefresh} />}
      {error && board && <Note tone="plain">{`${error} This board may be a little old.`}</Note>}
      {!board && !error && <Skeleton height={320} />}

      {board && (
        <>
          {board.top.length > 0 && <Rows rows={board.top} studs={game === OVERALL} label="Top 10" />}
          {board.near.length > 0 && (
            <View style={{ gap: 8 }}>
              <Text size="sm" weight="semibold" muted>
                Around you
              </Text>
              <Rows rows={board.near} studs={game === OVERALL} label="Around you" />
            </View>
          )}
          {board.me ? (
            <Text size="sm" muted num>
              You&apos;re {ordinal(board.me.position)} with {formatNumber(board.me.score)}
              {game === OVERALL ? " studs earned from games this month." : "."}
            </Text>
          ) : (
            <Card style={{ gap: 14 }}>
              <Text>
                {board.top.length === 0
                  ? "Nobody has a score here this month yet. Play a round and you're first."
                  : game === OVERALL
                    ? "You're not on this one yet. Finish a game at the cafe to join in."
                    : `You're not on this one yet. Play ${boardName(game)} at the cafe to join in.`}
              </Text>
              {here ? (
                <Button onPress={playTo}>{game === OVERALL ? "Pick a game" : `Play ${boardName(game)}`}</Button>
              ) : (
                <Button onPress={() => router.push("/scan")}>Scan your table</Button>
              )}
            </Card>
          )}
        </>
      )}

      <TextButton onPress={() => router.navigate("/me")}>Change the name others see</TextButton>
    </Screen>
  );
}

/** Choices that wrap onto new lines, one of them on. */
function Picker({ label, options, value, onPick }: { label: string; options: { id: string; name: string }[]; value: string; onPick: (id: string) => void }) {
  const c = useColors();
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onPick(o.id)}
            style={{
              minHeight: 44,
              justifyContent: "center",
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: radius.xs,
              borderWidth: 1,
              borderColor: on ? c.blue : "transparent",
              backgroundColor: on ? c.tintBlue : c.sunken,
            }}
          >
            <Text size="sm" weight="semibold" muted={!on}>
              {o.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Rows({ rows, studs, label }: { rows: BoardRow[]; studs: boolean; label: string }) {
  const c = useColors();
  return (
    <Card style={{ padding: 6, gap: 0 }}>
      <View accessibilityRole="list" accessibilityLabel={label}>
        {rows.map((r, i) => {
          // the line between two rows, dropped on both sides of your own tinted row
          const rule = i > 0 && !r.me && !rows[i - 1].me;
          return (
            <View
              key={r.position}
              accessible
              accessibilityLabel={`${ordinal(r.position)}, ${r.name}${r.me ? ", you" : ""}, ${formatNumber(r.score)}${studs ? " studs" : ""}`}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                minHeight: 44,
                paddingVertical: 10,
                paddingHorizontal: 12,
                borderRadius: r.me ? radius.xs : 0,
                borderTopWidth: 1,
                borderTopColor: rule ? c.line : "transparent",
                backgroundColor: r.me ? c.tintBlue : undefined,
              }}
            >
              <Rank n={r.position} />
              <Text size="sm" weight={r.me ? "semibold" : "regular"} numberOfLines={1} style={{ flex: 1 }}>
                {r.name}
                {r.me ? " (you)" : ""}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                {studs && <Stud size={12} />}
                <Text size="sm" weight="semibold" num>
                  {formatNumber(r.score)}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

/** First place sits on a yellow brick. */
function Rank({ n }: { n: number }) {
  const c = useColors();
  if (n !== 1)
    return (
      <Text size="sm" weight="semibold" muted num style={{ minWidth: 28 }}>
        {n}
      </Text>
    );
  return (
    <View style={{ width: 28 }}>
      <View style={{ width: 24, height: 24, borderRadius: radius.xs, overflow: "hidden", backgroundColor: c.yellow, alignItems: "center", justifyContent: "center" }}>
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 2, backgroundColor: c.yellowDeep }} />
        <Text size="xs" weight="semibold" color={c.onBrick} allowFontScaling={false}>
          1
        </Text>
      </View>
    </View>
  );
}

function WinCard({ win: w, tag }: { win: Win; tag: string }) {
  return (
    <Card tint="yellow">
      <Text size="lg" weight="semibold">
        You came {ordinal(w.position)} {w.game === OVERALL ? "overall" : `in ${boardName(w.game)}`} in {monthName(w.month)}
      </Text>
      <Text size="sm">
        {w.given ? `Your prize (${w.prize}) has been handed over. Well played.` : `Show this at the counter for your prize: ${w.prize}. Staff will see you as player ${tag}.`}
      </Text>
    </Card>
  );
}

function Problem({ reason, busy, onRetry }: { reason: string; busy: boolean; onRetry: () => void }) {
  return (
    <Card style={{ gap: 14 }}>
      <Text>{reason}</Text>
      <Button busy={busy} onPress={onRetry}>
        Try again
      </Button>
    </Card>
  );
}
