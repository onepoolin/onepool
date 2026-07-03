/**
 * Daily India Wordle — 5-letter Indian word, 6 tries.
 *
 * Attempt tracking is server-side via game_plays.gameData:
 *   { attempts: N, done: boolean }
 * The client sends only { guess } — attemptNumber is never trusted from the client.
 *
 * Rewards: correct in 1–3 tries = 3 tickets, 4–5 = 2 tickets, 6 = 1 ticket, loss = 0.
 * Zero-reward plays write to game_plays only — never to ticketsTable.
 */

import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { usersTable, ticketsTable, poolsTable, gamePlaysTable } from "@workspace/db";
import { and, eq, sql } from "drizzle-orm";
import { validateBody, wordleBodySchema } from "../middlewares/validateBody";
import { gameLimiter } from "../middlewares/rateLimiter";
import { logger } from "../lib/logger";

const router = Router();

// ── Word bank ─────────────────────────────────────────────────────────────────
const WORDLE_WORDS: Array<{ word: string; hint: string }> = [
  { word: "PATNA",  hint: "Capital of Bihar" },
  { word: "SURAT",  hint: "Diamond city of Gujarat" },
  { word: "KOCHI",  hint: "Port city in Kerala" },
  { word: "DHOTI",  hint: "Traditional Indian lower garment" },
  { word: "SAREE",  hint: "Classic Indian drape worn by women" },
  { word: "BINDI",  hint: "Decorative dot worn on the forehead" },
  { word: "MANGO",  hint: "India's national fruit" },
  { word: "LOTUS",  hint: "India's national flower" },
  { word: "TIGER",  hint: "India's national animal" },
  { word: "CURRY",  hint: "India's most famous spiced dish" },
  { word: "SPICE",  hint: "What made Indian trade famous globally" },
  { word: "TABLA",  hint: "Indian hand drum played in pairs" },
  { word: "SITAR",  hint: "Ravi Shankar's iconic instrument" },
  { word: "RAGAS",  hint: "Classical music frameworks in India" },
  { word: "HENNA",  hint: "Plant used to make mehndi designs" },
  { word: "KURTA",  hint: "Long Indian collarless shirt" },
  { word: "DOSAS",  hint: "Crispy South Indian rice crepe" },
  { word: "KORMA",  hint: "Rich Mughal-style curry" },
  { word: "CHAAT",  hint: "Popular Indian street-food category" },
  { word: "LADDU",  hint: "Round Indian sweet made on festivals" },
  { word: "HALWA",  hint: "Dense sweet Indian dessert" },
  { word: "GULAB",  hint: "As in ___ jamun — rose in Hindi" },
  { word: "BAZAR",  hint: "Indian open-air marketplace" },
  { word: "RUPEE",  hint: "Official currency of India" },
  { word: "PAISA",  hint: "One hundredth of a rupee" },
  { word: "MAHAL",  hint: "As in Taj ___ — palace in Urdu" },
  { word: "KESAR",  hint: "Saffron — India's most prized spice" },
  { word: "TILAK",  hint: "Auspicious mark applied to the forehead" },
  { word: "SWAMI",  hint: "Hindu religious teacher or monk" },
  { word: "YATRA",  hint: "Sacred pilgrimage or journey" },
  { word: "KEBAB",  hint: "Grilled meat on a skewer" },
  { word: "TEHRI",  hint: "UP's vegetable rice one-pot dish" },
  { word: "GULAL",  hint: "Colored powder thrown during Holi" },
  { word: "POOJA",  hint: "Hindu worship ritual" },
  { word: "IDLIS",  hint: "Steamed South Indian rice cakes" },
];

function todayIST(): string {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

function todaysEntry(): { word: string; hint: string } {
  const epoch = new Date("2025-01-01").getTime();
  const daysSince = Math.floor((Date.now() + 330 * 60 * 1000 - epoch) / 86400000);
  return WORDLE_WORDS[daysSince % WORDLE_WORDS.length]!;
}

type LetterColor = "correct" | "present" | "absent";

function evaluateGuess(guess: string, word: string): LetterColor[] {
  const result: LetterColor[] = Array(5).fill("absent");
  const remaining = word.split("");

  for (let i = 0; i < 5; i++) {
    if (guess[i] === word[i]) {
      result[i] = "correct";
      remaining[i] = "";
    }
  }
  for (let i = 0; i < 5; i++) {
    if (result[i] === "correct") continue;
    const idx = remaining.indexOf(guess[i]!);
    if (idx !== -1) {
      result[i] = "present";
      remaining[idx] = "";
    }
  }
  return result;
}

interface WordleGameData {
  attempts: number;
  done: boolean;
}

async function getPlayRecord(userId: number): Promise<typeof gamePlaysTable.$inferSelect | null> {
  const [record] = await db
    .select()
    .from(gamePlaysTable)
    .where(and(
      eq(gamePlaysTable.userId, userId),
      eq(gamePlaysTable.gameType, "wordle"),
      eq(gamePlaysTable.dateIst, todayIST())
    ))
    .limit(1);
  return record ?? null;
}

async function getActivePool() {
  const [pool] = await db
    .select()
    .from(poolsTable)
    .where(eq(poolsTable.status, "active"))
    .limit(1);
  return pool ?? null;
}

/** GET /games/wordle */
router.get("/games/wordle", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, userId));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    const record = await getPlayRecord(user.id);
    const data = (record?.gameData ?? { attempts: 0, done: false }) as WordleGameData;
    const playedToday = data.done;
    const attemptsUsed = data.attempts;
    const activePool = await getActivePool();
    const canPlay = !playedToday && !!activePool;
    const { hint } = todaysEntry();

    res.json({ canPlay, playedToday, wordLength: 5, attemptsUsed, hint });
  } catch (err) {
    logger.error({ err }, "Error fetching wordle status");
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /games/wordle */
router.post("/games/wordle", gameLimiter, validateBody(wordleBodySchema), async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, userId));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    const record = await getPlayRecord(user.id);
    const data = (record?.gameData ?? { attempts: 0, done: false }) as WordleGameData;

    if (data.done) {
      res.status(409).json({ error: "Already played today" });
      return;
    }

    const trueAttemptNumber = data.attempts + 1;
    if (trueAttemptNumber > 6) {
      res.status(409).json({ error: "No attempts remaining today" });
      return;
    }

    const { guess } = req.body as { guess: string };
    const { word } = todaysEntry();
    const normalised = guess.trim().toUpperCase();

    if (normalised.length !== 5) {
      res.status(400).json({ error: "Guess must be exactly 5 letters" });
      return;
    }

    const colors = evaluateGuess(normalised, word);
    const correct = normalised === word;
    const isLastAttempt = trueAttemptNumber >= 6;
    const gameOver = correct || isLastAttempt;
    const newData: WordleGameData = { attempts: trueAttemptNumber, done: gameOver };

    // Write / update the game_plays record (tracks state without polluting ticketsTable)
    if (record) {
      await db
        .update(gamePlaysTable)
        .set({ gameData: newData as unknown as Record<string, unknown> })
        .where(eq(gamePlaysTable.id, record.id));
    } else {
      await db.insert(gamePlaysTable).values({
        userId: user.id,
        gameType: "wordle",
        dateIst: todayIST(),
        gameData: newData as unknown as Record<string, unknown>,
      });
    }

    let ticketsEarned = 0;
    let message = "";

    if (gameOver) {
      if (correct) {
        const activePool = await getActivePool();
        if (!activePool) {
          res.status(409).json({ error: "No active pool — try again when a pool is open." });
          return;
        }

        if (trueAttemptNumber <= 3) ticketsEarned = 3;
        else if (trueAttemptNumber <= 5) ticketsEarned = 2;
        else ticketsEarned = 1;

        const ts = Date.now();
        const tickets = Array.from({ length: ticketsEarned }, (_, i) => ({
          poolId: activePool.id,
          userId: user.id,
          ticketNumber: `BONUS-WORDLE-${user.id}-${todayIST()}-WIN-${ts}-${i + 1}`,
        }));
        await db.insert(ticketsTable).values(tickets);
        await db
          .update(poolsTable)
          .set({ ticketCount: sql`ticket_count + ${ticketsEarned}` })
          .where(eq(poolsTable.id, activePool.id));

        const tries = trueAttemptNumber === 1 ? "1 try" : `${trueAttemptNumber} tries`;
        message = `🎉 Genius! ${word} in ${tries}! You earned ${ticketsEarned} bonus ticket${ticketsEarned !== 1 ? "s" : ""}!`;
      } else {
        // Loss — game_plays already updated above; no ticket row created
        message = `Not quite — today's word was ${word}. Try again tomorrow!`;
      }

      logger.info({ userId: user.id, correct, word, trueAttemptNumber, ticketsEarned }, "wordle: game over");
    }

    res.json({ colors, correct, gameOver, ticketsEarned, message, attemptNumber: trueAttemptNumber });
  } catch (err) {
    logger.error({ err }, "Error processing wordle guess");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
