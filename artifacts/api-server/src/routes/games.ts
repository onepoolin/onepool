import { Router } from "express";
import { getAuth } from "@clerk/express";
import { gameLimiter } from "../middlewares/rateLimiter";
import { validateBody, quizBodySchema, guessBodySchema, wordBodySchema, referralApplyBodySchema } from "../middlewares/validateBody";
import { db } from "@workspace/db";
import { usersTable, ticketsTable, poolsTable, referralsTable, settingsTable, referralCommissionsTable, walletsTable, walletTransactionsTable } from "@workspace/db";
import { eq, count, desc, and, gte, sql, inArray } from "drizzle-orm";
import { logger } from "../lib/logger";
import { checkGameVelocity, logFraudEvent } from "../lib/fraud";

const MAX_REFERRAL_LEVELS = 10;

const TEAM_SIZE_MILESTONES = [
  { size: 100, rate: 5 },
  { size: 500, rate: 10 },
  { size: 1500, rate: 15 },
  { size: 2500, rate: 20 },
];

function getCommissionRate(totalTeamSize: number): number {
  let rate = 0;
  for (const m of TEAM_SIZE_MILESTONES) {
    if (totalTeamSize >= m.size) rate = m.rate;
  }
  return rate;
}

/** Trace up to MAX_REFERRAL_LEVELS ancestors via the referredBy chain. */
async function traceAncestors(startUser: typeof usersTable.$inferSelect, maxLevels: number): Promise<Array<{ user: typeof usersTable.$inferSelect; level: number }>> {
  const ancestors: Array<{ user: typeof usersTable.$inferSelect; level: number }> = [];
  let current = startUser;
  for (let level = 1; level <= maxLevels; level++) {
    if (!current.referredBy) break;
    const [parent] = await db.select().from(usersTable).where(eq(usersTable.referralCode, current.referredBy));
    if (!parent) break;
    ancestors.push({ user: parent, level });
    current = parent;
  }
  return ancestors;
}

/** Count total team size (all direct + indirect referrals) for a user. */
export async function getTeamSize(userId: number): Promise<number> {
  const direct = await db
    .select({ refereeId: referralsTable.refereeId })
    .from(referralsTable)
    .where(eq(referralsTable.referrerId, userId));

  let total = direct.length;
  const queue = direct.map((d) => d.refereeId);
  const visited = new Set<number>(queue);
  while (queue.length > 0) {
    const id = queue.shift()!;
    const children = await db
      .select({ refereeId: referralsTable.refereeId })
      .from(referralsTable)
      .where(eq(referralsTable.referrerId, id));
    for (const c of children) {
      if (!visited.has(c.refereeId)) {
        visited.add(c.refereeId);
        queue.push(c.refereeId);
        total++;
      }
    }
  }
  return total;
}

/** Count referrals per level (1..10) for a user. */
export async function getTeamByLevel(userId: number): Promise<Record<string, number>> {
  const result: Record<string, number> = {};
  for (let i = 1; i <= MAX_REFERRAL_LEVELS; i++) result[String(i)] = 0;

  let currentLevelIds = [userId];
  for (let level = 1; level <= MAX_REFERRAL_LEVELS; level++) {
    if (currentLevelIds.length === 0) break;
    const rows = await db
      .select({ refereeId: referralsTable.refereeId })
      .from(referralsTable)
      .where(inArray(referralsTable.referrerId, currentLevelIds));
    result[String(level)] = rows.length;
    currentLevelIds = rows.map((r) => r.refereeId);
  }
  return result;
}

/** Distribute purchase commission across up to 10 upline levels. */
export async function distributePurchaseCommission(
  purchaser: typeof usersTable.$inferSelect,
  purchaseAmountPaise: number,
  purchaseType: "subscription" | "wallet_topup",
  orderId?: string,
) {
  const ancestors = await traceAncestors(purchaser, MAX_REFERRAL_LEVELS);
  if (ancestors.length === 0) return;

  const levelKeys = [
    "referral_l1_tickets", "referral_l2_tickets", "referral_l3_tickets",
    "referral_l4_tickets", "referral_l5_tickets", "referral_l6_tickets",
    "referral_l7_tickets", "referral_l8_tickets", "referral_l9_tickets", "referral_l10_tickets",
  ];

  const settings = await db.select().from(settingsTable);
  const settingsMap = Object.fromEntries(settings.map((r) => [r.key, r.value]));
  const defaultTickets = [5, 3, 2, 1, 1, 1, 1, 1, 1, 1];

  for (const { user: ancestor, level } of ancestors) {
    const teamSize = await getTeamSize(ancestor.id);
    const rate = getCommissionRate(teamSize);
    if (rate <= 0) continue;

    const commissionPaise = Math.round((purchaseAmountPaise * rate) / 100);
    if (commissionPaise <= 0) continue;

    // Credit wallet
    const [wallet] = await db.select().from(walletsTable).where(eq(walletsTable.userId, ancestor.id));
    if (wallet) {
      await db
        .update(walletsTable)
        .set({ balancePaise: sql`balance_paise + ${commissionPaise}` })
        .where(eq(walletsTable.id, wallet.id));

      await db.insert(walletTransactionsTable).values({
        walletId: wallet.id,
        amountPaise: commissionPaise,
        type: "referral_commission",
        status: "completed",
        note: `Level-${level} commission ${rate}% · ${purchaseType} · Team: ${teamSize} · Order: ${orderId ?? "N/A"}`,
      });
    }

    // Record commission
    await db.insert(referralCommissionsTable).values({
      referrerId: ancestor.id,
      refereeId: purchaser.id,
      level,
      type: purchaseType === "subscription" ? "subscription_commission" : "purchase_commission",
      amountPaise: commissionPaise,
      purchaseAmountPaise,
      ratePercent: rate,
      note: `Team size ${teamSize}, rate ${rate}%`,
    });

    logger.info(
      { ancestorId: ancestor.id, purchaserId: purchaser.id, level, rate, commissionPaise, teamSize, purchaseType },
      "referral-commission: credited"
    );
  }
}

const router = Router();

// ─── Quiz question bank ───────────────────────────────────────────────────────
const QUIZ_BANK = [
  { q: "What is the capital of India?", opts: ["Mumbai", "New Delhi", "Kolkata", "Chennai"], a: 1 },
  { q: "How many states does India currently have?", opts: ["28", "29", "30", "27"], a: 0 },
  { q: "Which river is known as the 'Ganga of the South'?", opts: ["Krishna", "Kaveri", "Godavari", "Tungabhadra"], a: 1 },
  { q: "What does 'UPI' stand for?", opts: ["Universal Payment Interface", "Unified Payments Interface", "United Pay Index", "Unique Payment ID"], a: 1 },
  { q: "India's national animal is the?", opts: ["Elephant", "Lion", "Bengal Tiger", "Peacock"], a: 2 },
  { q: "Which city is known as the 'Pink City' of India?", opts: ["Jaipur", "Jodhpur", "Udaipur", "Agra"], a: 0 },
  { q: "What is the currency of India?", opts: ["Rupee", "Taka", "Paisa", "Lira"], a: 0 },
  { q: "Which is the largest state in India by area?", opts: ["Maharashtra", "Madhya Pradesh", "Rajasthan", "Uttar Pradesh"], a: 2 },
  { q: "The Indian national anthem was written by?", opts: ["Mahatma Gandhi", "Bankim Chandra", "Rabindranath Tagore", "Jawaharlal Nehru"], a: 2 },
  { q: "Which is India's longest river?", opts: ["Yamuna", "Ganga", "Godavari", "Brahmaputra"], a: 1 },
  { q: "What is the full form of GST?", opts: ["General Sales Tax", "Goods and Services Tax", "Government Service Tax", "Gross Sales Tax"], a: 1 },
  { q: "Who is known as the 'Father of the Nation' in India?", opts: ["Nehru", "Ambedkar", "Mahatma Gandhi", "Bose"], a: 2 },
  { q: "Which Indian festival is known as the 'Festival of Lights'?", opts: ["Holi", "Diwali", "Navratri", "Durga Puja"], a: 1 },
  { q: "What does 'GDP' stand for?", opts: ["General Domestic Product", "Gross Domestic Product", "Gross Development Plan", "General Development Product"], a: 1 },
  { q: "India became independent in which year?", opts: ["1945", "1946", "1947", "1948"], a: 2 },
  { q: "Which is the smallest state in India by area?", opts: ["Goa", "Sikkim", "Tripura", "Nagaland"], a: 0 },
  { q: "What is the national flower of India?", opts: ["Rose", "Jasmine", "Lotus", "Sunflower"], a: 2 },
  { q: "The Reserve Bank of India was established in?", opts: ["1930", "1935", "1947", "1950"], a: 1 },
  { q: "Which sport is most popular in India?", opts: ["Football", "Hockey", "Cricket", "Kabaddi"], a: 2 },
  { q: "India's national bird is the?", opts: ["Crane", "Swan", "Eagle", "Peacock"], a: 3 },
  { q: "Which is the tallest mountain in India?", opts: ["Nanda Devi", "Kangchenjunga", "K2", "Mount Everest"], a: 1 },
  { q: "What does 'EMI' stand for?", opts: ["Equal Monthly Income", "Equated Monthly Installment", "Every Month Interest", "Equal Money Index"], a: 1 },
  { q: "Which city is the financial capital of India?", opts: ["Delhi", "Kolkata", "Mumbai", "Bangalore"], a: 2 },
  { q: "How many digits are in an Indian mobile number?", opts: ["9", "10", "11", "12"], a: 1 },
  { q: "Which is the largest democracy in the world?", opts: ["USA", "China", "India", "Brazil"], a: 2 },
  { q: "SEBI regulates what in India?", opts: ["Banks", "Insurance", "Stock Markets", "Real Estate"], a: 2 },
  { q: "Who founded the Tata Group?", opts: ["Ratan Tata", "Jamsetji Tata", "Dorabji Tata", "Cyrus Mistry"], a: 1 },
  { q: "India's first satellite was named?", opts: ["Bhaskara", "Aryabhata", "Rohini", "INSAT"], a: 1 },
  { q: "Which of these is NOT a metro city in India?", opts: ["Delhi", "Pune", "Mumbai", "Kolkata"], a: 1 },
  { q: "What does 'FD' stand for in banking?", opts: ["Fixed Deposit", "Final Draft", "Fund Distribution", "Fiscal Debt"], a: 0 },
];

function getTodayQuestion() {
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
  const idx = dayOfYear % QUIZ_BANK.length;
  return { id: idx, ...QUIZ_BANK[idx] };
}

function isSameDay(date: Date | null | undefined): boolean {
  if (!date) return false;
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

async function requireUser(req: any, res: any) {
  const auth = getAuth(req);
  if (!auth.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return null;
  }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, auth.userId));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return null;
  }
  const now = new Date();
  if (user.bannedAt && (!user.banExpiresAt || user.banExpiresAt > now)) {
    res.status(403).json({ error: "Your account has been suspended." });
    return null;
  }
  return user;
}

async function addBonusTickets(userId: number, count: number) {
  if (count <= 0) return;
  const [activePool] = await db
    .select()
    .from(poolsTable)
    .where(eq(poolsTable.status, "active"))
    .limit(1);
  if (!activePool) return;

  const tickets = Array.from({ length: count }, (_, i) => ({
    poolId: activePool.id,
    userId,
    ticketNumber: `BONUS-${userId}-${Date.now()}-${i}`,
  }));
  await db.insert(ticketsTable).values(tickets);
  await db
    .update(poolsTable)
    .set({ ticketCount: sql`ticket_count + ${count}` })
    .where(eq(poolsTable.id, activePool.id));
}

// ─── Spin endpoints ───────────────────────────────────────────────────────────
const SPIN_SEGMENTS = [
  { label: "Better Luck Tomorrow", tickets: 0, weight: 30 },
  { label: "+1 Bonus Ticket", tickets: 1, weight: 25 },
  { label: "+2 Bonus Tickets", tickets: 2, weight: 20 },
  { label: "+3 Bonus Tickets", tickets: 3, weight: 15 },
  { label: "+5 Bonus Tickets 🎉", tickets: 5, weight: 7 },
  { label: "🏆 Lucky! +10 Tickets", tickets: 10, weight: 3 },
];

function pickSpinSegment() {
  const totalWeight = SPIN_SEGMENTS.reduce((s, seg) => s + seg.weight, 0);
  let rand = Math.random() * totalWeight;
  for (let i = 0; i < SPIN_SEGMENTS.length; i++) {
    rand -= SPIN_SEGMENTS[i].weight;
    if (rand <= 0) return { segment: i, ...SPIN_SEGMENTS[i] };
  }
  return { segment: 0, ...SPIN_SEGMENTS[0] };
}

router.get("/games/spin", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  const spunToday = isSameDay(user.lastSpinAt);
  const nextSpin = new Date();
  nextSpin.setDate(nextSpin.getDate() + 1);
  nextSpin.setHours(0, 0, 0, 0);

  res.json({
    canSpin: !spunToday,
    spunToday,
    lastSpinAt: user.lastSpinAt?.toISOString() ?? null,
    nextSpinAt: spunToday ? nextSpin.toISOString() : null,
  });
});

router.post("/games/spin", gameLimiter, async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  if (isSameDay(user.lastSpinAt)) {
    res.status(400).json({ error: "Already spun today. Come back tomorrow!" });
    return;
  }

  const velocity = await checkGameVelocity(user.id, "spin");
  if (velocity.blocked) {
    res.status(429).json({ error: "Too many game plays detected. Please try again later.", retryAfter: velocity.retryAfter });
    return;
  }

  try {
    const result = pickSpinSegment();
    await db.update(usersTable).set({ lastSpinAt: new Date() }).where(eq(usersTable.id, user.id));

    if (result.tickets > 0) {
      await addBonusTickets(user.id, result.tickets);
    }

    const message =
      result.tickets === 0
        ? "No luck today — spin again tomorrow!"
        : `You won ${result.tickets} bonus ticket${result.tickets > 1 ? "s" : ""}! Added to today's draw.`;

    res.json({
      segment: result.segment,
      label: result.label,
      ticketsEarned: result.tickets,
      message,
    });
  } catch (err) {
    logger.error({ err }, "Error running spin");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Quiz endpoints ───────────────────────────────────────────────────────────
router.get("/games/quiz", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  const q = getTodayQuestion();
  const answeredToday = isSameDay(user.lastQuizAt);

  res.json({
    id: q.id,
    question: q.q,
    options: q.opts,
    answeredToday,
    ...(answeredToday ? { correctAnswer: q.a } : {}),
  });
});

router.post("/games/quiz", gameLimiter, validateBody(quizBodySchema), async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  if (isSameDay(user.lastQuizAt)) {
    res.status(400).json({ error: "Already answered today's quiz!" });
    return;
  }

  const velocity = await checkGameVelocity(user.id, "quiz");
  if (velocity.blocked) {
    res.status(429).json({ error: "Too many game plays detected. Please try again later.", retryAfter: velocity.retryAfter });
    return;
  }

  const { questionId, answer } = req.body;
  if (typeof answer !== "number") {
    res.status(400).json({ error: "answer must be a number" });
    return;
  }

  try {
    const q = getTodayQuestion();
    if (questionId !== q.id) {
      res.status(400).json({ error: "Question ID mismatch" });
      return;
    }

    const correct = answer === q.a;
    const ticketsEarned = correct ? 2 : 0;

    await db.update(usersTable).set({ lastQuizAt: new Date() }).where(eq(usersTable.id, user.id));

    if (correct) {
      await addBonusTickets(user.id, ticketsEarned);
    }

    const message = correct
      ? `Correct! 🎉 You earned ${ticketsEarned} bonus tickets for today's draw!`
      : `Wrong answer — the correct answer was "${q.opts[q.a]}". Try again tomorrow!`;

    res.json({ correct, ticketsEarned, correctAnswer: q.a, message });
  } catch (err) {
    logger.error({ err }, "Error submitting quiz");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Scratch Card endpoints ───────────────────────────────────────────────────

const SCRATCH_CELLS = [
  { symbol: "🎟️", label: "Ticket",  value: 1, weight: 35 },
  { symbol: "⭐",  label: "Star",    value: 2, weight: 25 },
  { symbol: "💎",  label: "Diamond", value: 3, weight: 15 },
  { symbol: "🪙",  label: "Coin",    value: 0, weight: 25 },
];

function pickCell() {
  const total = SCRATCH_CELLS.reduce((s, c) => s + c.weight, 0);
  let rand = Math.random() * total;
  for (const cell of SCRATCH_CELLS) {
    rand -= cell.weight;
    if (rand <= 0) return cell;
  }
  return SCRATCH_CELLS[SCRATCH_CELLS.length - 1];
}

router.get("/games/scratch", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  const playedToday = isSameDay(user.lastScratchAt);
  const nextPlay = new Date();
  nextPlay.setDate(nextPlay.getDate() + 1);
  nextPlay.setHours(0, 0, 0, 0);

  res.json({
    canPlay: !playedToday,
    playedToday,
    lastPlayedAt: user.lastScratchAt?.toISOString() ?? null,
    nextPlayAt: playedToday ? nextPlay.toISOString() : null,
  });
});

router.post("/games/scratch", gameLimiter, async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  if (isSameDay(user.lastScratchAt)) {
    res.status(400).json({ error: "Already scratched today. Come back tomorrow!" });
    return;
  }

  const velocity = await checkGameVelocity(user.id, "scratch");
  if (velocity.blocked) {
    res.status(429).json({ error: "Too many game plays detected. Please try again later.", retryAfter: velocity.retryAfter });
    return;
  }

  try {
    // Pick 4 cells; if any 3 share the same symbol → bonus multiplier
    const cells = [pickCell(), pickCell(), pickCell(), pickCell()];

    // Count matching symbols
    const counts: Record<string, number> = {};
    for (const c of cells) counts[c.symbol] = (counts[c.symbol] ?? 0) + 1;
    const maxMatch = Math.max(...Object.values(counts));

    // Base tickets = sum of non-coin cells; bonus if 3+ match
    let ticketsEarned = cells.reduce((s, c) => s + c.value, 0);
    if (maxMatch >= 4) ticketsEarned += 5;      // jackpot: all 4 same
    else if (maxMatch >= 3) ticketsEarned += 2;  // triple match bonus

    await db.update(usersTable).set({ lastScratchAt: new Date() }).where(eq(usersTable.id, user.id));
    if (ticketsEarned > 0) await addBonusTickets(user.id, ticketsEarned);

    const message =
      ticketsEarned === 0
        ? "No luck today — better fortune tomorrow! 🪙"
        : maxMatch >= 4
        ? `🎉 JACKPOT! All 4 match! +${ticketsEarned} bonus tickets!`
        : maxMatch >= 3
        ? `✨ Triple match! +${ticketsEarned} bonus tickets added!`
        : `You scratched ${ticketsEarned} bonus ticket${ticketsEarned > 1 ? "s" : ""}! Good luck in the draw!`;

    logger.info({ userId: user.id, ticketsEarned, maxMatch }, "scratch: card played");
    res.json({ cells, ticketsEarned, message });
  } catch (err) {
    logger.error({ err }, "Error playing scratch card");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Lucky Number endpoints ───────────────────────────────────────────────────

router.get("/games/guess", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  const guessedToday = isSameDay(user.lastGuessAt);
  const nextPlay = new Date();
  nextPlay.setDate(nextPlay.getDate() + 1);
  nextPlay.setHours(0, 0, 0, 0);

  res.json({
    canGuess: !guessedToday,
    guessedToday,
    lastGuessAt: user.lastGuessAt?.toISOString() ?? null,
    nextGuessAt: guessedToday ? nextPlay.toISOString() : null,
  });
});

router.post("/games/guess", gameLimiter, validateBody(guessBodySchema), async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  if (isSameDay(user.lastGuessAt)) {
    res.status(400).json({ error: "Already guessed today. Come back tomorrow!" });
    return;
  }

  const velocity = await checkGameVelocity(user.id, "guess");
  if (velocity.blocked) {
    res.status(429).json({ error: "Too many game plays detected. Please try again later.", retryAfter: velocity.retryAfter });
    return;
  }

  const { number } = req.body;
  if (typeof number !== "number" || number < 1 || number > 9) {
    res.status(400).json({ error: "Pick a number between 1 and 9." });
    return;
  }

  try {
    const lucky = Math.floor(Math.random() * 9) + 1;
    const correct = number === lucky;
    const ticketsEarned = correct ? 3 : 0;

    await db.update(usersTable).set({ lastGuessAt: new Date() } as any).where(eq(usersTable.id, user.id));

    if (correct) await addBonusTickets(user.id, ticketsEarned);

    const message = correct
      ? `🎉 Lucky! ${number} is today's number! You earned ${ticketsEarned} bonus tickets!`
      : `Today's lucky number was ${lucky}. You picked ${number} — try again tomorrow!`;

    logger.info({ userId: user.id, guess: number, lucky, correct }, "guess: played");
    res.json({ guess: number, luckyNumber: lucky, correct, ticketsEarned, message });
  } catch (err) {
    logger.error({ err }, "Error in lucky number game");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Word Scramble endpoints ──────────────────────────────────────────────────

const WORD_BANK = [
  { word: "MUMBAI",    scrambled: "BIUMAM",   hint: "India's financial capital" },
  { word: "JAIPUR",    scrambled: "RJUPAI",   hint: "The Pink City of Rajasthan" },
  { word: "DIWALI",    scrambled: "WAILDI",   hint: "Festival of Lights" },
  { word: "CRICKET",   scrambled: "RCIKECT",  hint: "India's favourite sport" },
  { word: "KOLKATA",   scrambled: "TOKALLA",  hint: "City of Joy" },
  { word: "RUPEE",     scrambled: "UREPE",    hint: "Indian currency" },
  { word: "BONUS",     scrambled: "SUNBO",    hint: "Extra reward tickets" },
  { word: "JACKPOT",   scrambled: "POTJACK",  hint: "The ultimate prize" },
  { word: "WINNER",    scrambled: "REWNNI",   hint: "What you could be tonight" },
  { word: "FESTIVE",   scrambled: "EVISFTE",  hint: "Celebratory and joyful" },
  { word: "FORTUNE",   scrambled: "TURNOFE",  hint: "Luck and prosperity" },
  { word: "DIAMOND",   scrambled: "DOMINDA",  hint: "A precious gemstone" },
  { word: "LOTTERY",   scrambled: "YORTTEL",  hint: "A game of chance" },
  { word: "GOLDEN",    scrambled: "DOLENG",   hint: "Made of gold" },
  { word: "TICKET",    scrambled: "TCIKET",   hint: "Your entry into the draw" },
  { word: "HARVEST",   scrambled: "HAVREST",  hint: "Gathering crops" },
  { word: "TRIUMPH",   scrambled: "HIUMRPT",  hint: "A great victory" },
  { word: "REWARD",    scrambled: "DARRWE",   hint: "Something earned or won" },
  { word: "PRIZE",     scrambled: "IRPZE",    hint: "What everyone is after" },
  { word: "LUCKY",     scrambled: "YCUKL",    hint: "Blessed by chance" },
  { word: "HOLI",      scrambled: "ILHO",     hint: "Festival of Colours" },
  { word: "GANGES",    scrambled: "GAGENS",   hint: "Sacred river of India" },
  { word: "CURRY",     scrambled: "YRCUR",    hint: "A spicy Indian dish" },
  { word: "INDIA",     scrambled: "AIDNI",    hint: "Our great nation" },
  { word: "TIGER",     scrambled: "RIGTE",    hint: "India's national animal" },
  { word: "MANGO",     scrambled: "GONMA",    hint: "India's favourite fruit" },
  { word: "LOTUS",     scrambled: "TOULS",    hint: "India's national flower" },
  { word: "SPICE",     scrambled: "IPSEC",    hint: "What makes Indian food special" },
  { word: "BRIDGE",    scrambled: "BIRDGE",   hint: "Connects two sides" },
  { word: "PROFIT",    scrambled: "ROFPIT",   hint: "Financial gain" },
];

function getTodayWord() {
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
  return WORD_BANK[dayOfYear % WORD_BANK.length];
}

router.get("/games/word", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  const playedToday = isSameDay(user.lastWordAt);
  const nextPlay = new Date();
  nextPlay.setDate(nextPlay.getDate() + 1);
  nextPlay.setHours(0, 0, 0, 0);

  const todayWord = getTodayWord();
  res.json({
    canPlay: !playedToday,
    playedToday,
    scrambled: todayWord.scrambled,
    hint: todayWord.hint,
    lastWordAt: user.lastWordAt?.toISOString() ?? null,
    nextWordAt: playedToday ? nextPlay.toISOString() : null,
  });
});

router.post("/games/word", gameLimiter, validateBody(wordBodySchema), async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  if (isSameDay(user.lastWordAt)) {
    res.status(400).json({ error: "Already played today's word scramble. Come back tomorrow!" });
    return;
  }

  const velocity = await checkGameVelocity(user.id, "word");
  if (velocity.blocked) {
    res.status(429).json({ error: "Too many game plays detected. Please try again later.", retryAfter: velocity.retryAfter });
    return;
  }

  const { answer } = req.body;
  if (typeof answer !== "string" || !answer.trim()) {
    res.status(400).json({ error: "Answer is required." });
    return;
  }

  try {
    const todayWord = getTodayWord();
    const correct = answer.trim().toUpperCase() === todayWord.word;
    const ticketsEarned = correct ? 2 : 0;

    await db.update(usersTable).set({ lastWordAt: new Date() } as any).where(eq(usersTable.id, user.id));

    if (correct) await addBonusTickets(user.id, ticketsEarned);

    const message = correct
      ? `🎉 Correct! The word was ${todayWord.word}! You earned ${ticketsEarned} bonus tickets!`
      : `Not quite! The answer was ${todayWord.word}. Try again tomorrow!`;

    logger.info({ userId: user.id, correct, word: todayWord.word }, "word: played");
    res.json({ correct, word: todayWord.word, ticketsEarned, message });
  } catch (err) {
    logger.error({ err }, "Error in word scramble game");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Referral endpoints ───────────────────────────────────────────────────────
function generateReferralCode(userId: number): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  const seed = userId * 7919 + Date.now();
  for (let i = 0; i < 8; i++) {
    code += chars[(seed >> (i * 4)) & 31];
  }
  return `OP${code.slice(0, 6)}`;
}

router.get("/referral/my", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  try {
    let code = user.referralCode;
    if (!code) {
      code = generateReferralCode(user.id) + Math.random().toString(36).slice(2, 5).toUpperCase();
      await db.update(usersTable).set({ referralCode: code }).where(eq(usersTable.id, user.id));
    }

    // Direct referrals (L1)
    const [refCount] = await db
      .select({ count: count() })
      .from(referralsTable)
      .where(eq(referralsTable.referrerId, user.id));
    const directCount = Number(refCount.count);

    // Total team size (all levels)
    const teamSize = await getTeamSize(user.id);

    // Commission earned
    const [commissionAgg] = await db
      .select({ total: sql<number>`COALESCE(SUM(${referralCommissionsTable.amountPaise}), 0)::int` })
      .from(referralCommissionsTable)
      .where(eq(referralCommissionsTable.referrerId, user.id));
    const commissionPaise = Number(commissionAgg?.total ?? 0);

    // Per-level counts
    const teamByLevel = await getTeamByLevel(user.id);

    // Total signup tickets earned (sum from referral commissions)
    const signupCommissions = await db
      .select()
      .from(referralCommissionsTable)
      .where(and(
        eq(referralCommissionsTable.referrerId, user.id),
        eq(referralCommissionsTable.type, "signup_tickets")
      ));
    const totalSignupTickets = signupCommissions.reduce((sum, c) => {
      const match = c.note?.match(/(\d+)\s+tickets?/);
      return sum + (match ? parseInt(match[1], 10) : 0);
    }, 0);

    const host = req.headers.host ?? "onepool.in";
    const protocol = req.headers["x-forwarded-proto"] ?? "https";
    const referralUrl = `${protocol}://${host}/sign-up?ref=${code}`;

    res.json({
      code,
      referralUrl,
      referralCount: directCount,
      teamSize,
      commissionPaise,
      commissionRupees: Number((commissionPaise / 100).toFixed(2)),
      ticketsEarned: totalSignupTickets,
      teamByLevel,
    });
  } catch (err) {
    logger.error({ err }, "Error getting referral info");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/referral/history", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  try {
    const rows = await db
      .select({
        id: referralsTable.id,
        refereeId: referralsTable.refereeId,
        rewardGranted: referralsTable.rewardGranted,
        joinedAt: referralsTable.createdAt,
        refereeName: usersTable.name,
        refereeEmail: usersTable.email,
      })
      .from(referralsTable)
      .leftJoin(usersTable, eq(referralsTable.refereeId, usersTable.id))
      .where(eq(referralsTable.referrerId, user.id))
      .orderBy(desc(referralsTable.createdAt));

    const entries = rows.map((r) => {
      const raw = r.refereeName ?? r.refereeEmail ?? "";
      const masked = raw.includes("@")
        ? raw.replace(/(.{2}).*(@.*)/, "$1***$2")
        : raw.length > 2
        ? raw[0] + "***" + raw.slice(-1)
        : "Anonymous";
      return {
        id: r.id,
        maskedName: masked,
        rewardGranted: r.rewardGranted,
        joinedAt: r.joinedAt.toISOString(),
        ticketsEarned: r.rewardGranted ? 5 : 0,
      };
    });

    res.json(entries);
  } catch (err) {
    logger.error({ err }, "Error fetching referral history");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/referral/apply", validateBody(referralApplyBodySchema), async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;

  const { code } = req.body;
  if (!code || typeof code !== "string") {
    res.status(400).json({ success: false, message: "Referral code is required" });
    return;
  }

  try {
    if (user.referredBy) {
      res.json({ success: false, message: "You have already used a referral code." });
      return;
    }

    const [referrer] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.referralCode, code.toUpperCase()));

    if (!referrer) {
      res.json({ success: false, message: "Invalid referral code. Please check and try again." });
      return;
    }

    if (referrer.id === user.id) {
      res.json({ success: false, message: "You cannot use your own referral code!" });
      return;
    }

    // ── Referral ring detection ────────────────────────────────────────────────
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const referrerIsNew = referrer.createdAt >= oneDayAgo;
    const refereeIsNew = user.createdAt >= oneDayAgo;

    if (referrerIsNew && refereeIsNew) {
      // Both registered within 24h — log a medium event and escalate if a chain exists
      void logFraudEvent(user.id, "referral_ring", "medium", { referrerId: referrer.id, bothNewAccounts: true });
      void logFraudEvent(referrer.id, "referral_ring", "medium", { refereeId: user.id, bothNewAccounts: true });

      // Check if referrer was also referred by another new account (chain of 3+)
      if (referrer.referredBy) {
        const [grandReferrer] = await db
          .select({ id: usersTable.id, createdAt: usersTable.createdAt })
          .from(usersTable)
          .where(eq(usersTable.referralCode, referrer.referredBy));
        if (grandReferrer && grandReferrer.createdAt >= oneDayAgo) {
          void logFraudEvent(user.id, "referral_ring", "high", { chain: [grandReferrer.id, referrer.id, user.id] });
          void logFraudEvent(referrer.id, "referral_ring", "high", { chain: [grandReferrer.id, referrer.id, user.id] });
          void logFraudEvent(grandReferrer.id, "referral_ring", "high", { chain: [grandReferrer.id, referrer.id, user.id] });
        }
      }
    }

    await db.update(usersTable).set({ referredBy: code.toUpperCase() }).where(eq(usersTable.id, user.id));

    await db.insert(referralsTable).values({
      referrerId: referrer.id,
      refereeId: user.id,
      rewardGranted: true,
    });

    // Read configurable per-level ticket values
    const settings = await db.select().from(settingsTable);
    const settingsMap = Object.fromEntries(settings.map((r) => [r.key, r.value]));
    const levelKeys = [
      "referral_l1_tickets", "referral_l2_tickets", "referral_l3_tickets",
      "referral_l4_tickets", "referral_l5_tickets", "referral_l6_tickets",
      "referral_l7_tickets", "referral_l8_tickets", "referral_l9_tickets", "referral_l10_tickets",
    ];
    const defaultTickets = [5, 3, 2, 1, 1, 1, 1, 1, 1, 1];
    const levelTickets = levelKeys.map((k, i) => parseInt(settingsMap[k] ?? String(defaultTickets[i]), 10));

    // Distribute signup tickets across all 10 upline levels
    const ancestors = await traceAncestors({ ...user, referredBy: code.toUpperCase() } as typeof usersTable.$inferSelect, MAX_REFERRAL_LEVELS);
    let totalTicketsGiven = 0;
    for (const { user: ancestor, level } of ancestors) {
      const tickets = levelTickets[level - 1] ?? 1;
      if (tickets > 0) {
        await addBonusTickets(ancestor.id, tickets);
        await db.insert(referralCommissionsTable).values({
          referrerId: ancestor.id,
          refereeId: user.id,
          level,
          type: "signup_tickets",
          amountPaise: 0,
          purchaseAmountPaise: 0,
          ratePercent: 0,
          note: `Level-${level} signup bonus: ${tickets} tickets`,
        });
        totalTicketsGiven += tickets;
      }
    }

    // L1 direct referrer also gets their immediate reward (same as before)
    await addBonusTickets(referrer.id, levelTickets[0]);

    // Small fixed welcome bonus for the new user
    const WELCOME_BONUS = 2;
    await addBonusTickets(user.id, WELCOME_BONUS);

    res.json({
      success: true,
      message: `Referral applied! You got ${WELCOME_BONUS} welcome bonus tickets. ${referrer.name ?? "Your friend"} and ${ancestors.length > 1 ? ancestors.length - 1 + " upline" : "their"} earned bonus tickets!`,
    });
  } catch (err) {
    logger.error({ err }, "Error applying referral");
    res.status(500).json({ error: "Internal server error" });
  }
});

/** GET /referral/team — downline tree per level */
router.get("/referral/team", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  try {
    const teamByLevel = await getTeamByLevel(user.id);
    // Get first names per level (up to 20 per level)
    const result: Array<{ level: number; count: number; members: Array<{ id: number; name: string }> }> = [];
    let currentIds = [user.id];
    for (let level = 1; level <= MAX_REFERRAL_LEVELS; level++) {
      if (currentIds.length === 0) break;
      const rows = await db
        .select({ refereeId: referralsTable.refereeId })
        .from(referralsTable)
        .where(inArray(referralsTable.referrerId, currentIds));
      if (rows.length === 0) break;
      const ids = rows.map((r) => r.refereeId);
      const members = await db
        .select({ id: usersTable.id, name: usersTable.name })
        .from(usersTable)
        .where(inArray(usersTable.id, ids.slice(0, 20)));
      result.push({
        level,
        count: ids.length,
        members: members.map((m) => ({ id: m.id, name: m.name ?? "Anonymous" })),
      });
      currentIds = ids;
    }
    res.json(result);
  } catch (err) {
    logger.error({ err }, "Error fetching referral team");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
